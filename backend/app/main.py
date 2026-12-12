import hashlib, hmac, io, os, shutil, tempfile, time, uuid, zipfile
from fastapi import Depends, FastAPI, File, Header, HTTPException, Request, Response, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from sqlalchemy import func, select
from starlette.exceptions import HTTPException as StarletteHTTPException
from . import agent, clarify, config, db as dbm, explain, metrics, obs, rules, store
from .classifier import Classifier
from .models import ChatMessage, ChatSession, Feedback, Scan, User

if os.getenv("AUTO_MIGRATE", "1") != "0":
    dbm.upgrade_head()          # apply Alembic migrations; set AUTO_MIGRATE=0 to run `alembic upgrade head` yourself

app = FastAPI(title="Waste Sorting & Circular Economy Agent")
app.add_middleware(CORSMiddleware, allow_origins=config.CORS_ORIGINS or ["*"], allow_methods=["*"], allow_headers=["*"],
                   expose_headers=["X-Request-ID"])


def _limit_key(request: Request) -> str:
    return request.headers.get("x-device-id") or get_remote_address(request)


limiter = Limiter(key_func=_limit_key, enabled=config.RATE_LIMIT_ENABLED)
app.state.limiter = limiter
clf = Classifier()
gradcam = explain.GradCam() if not clf.is_dummy else None  # heatmaps only make sense for the real model
provider = agent.get_provider()
MODEL_VERSION = "dummy" if clf.is_dummy else f"{clf.name}@{hashlib.sha256(config.MODEL_PATH.read_bytes()).hexdigest()[:8]}"
STARTER_CHIPS = ["Where does a greasy pizza box go?", "How do I dispose of a battery?", "Show my impact stats"]
log = obs.log


# ---------- request id, logging, clean errors ----------
@app.middleware("http")
async def request_context(request: Request, call_next):
    rid = obs.new_request_id(request.headers.get("x-request-id")); obs.request_id.set(rid); t0 = time.time()
    try:
        resp = await call_next(request)
    except Exception:
        log.exception("unhandled error", extra={"extra_fields": {"path": request.url.path}})
        resp = JSONResponse({"detail": "Internal server error", "request_id": rid}, status_code=500)
    resp.headers["X-Request-ID"] = rid
    log.info("request", extra={"extra_fields": {"method": request.method, "path": request.url.path, "status": resp.status_code,
                                                "ms": round((time.time() - t0) * 1000, 1)}})
    return resp


@app.exception_handler(StarletteHTTPException)
async def http_exc(request, exc):
    return JSONResponse({"detail": exc.detail, "request_id": obs.request_id.get()}, status_code=exc.status_code, headers=getattr(exc, "headers", None))


@app.exception_handler(RequestValidationError)
async def validation_exc(request, exc):
    return JSONResponse({"detail": "Invalid request.", "errors": [{"loc": e["loc"], "msg": e["msg"]} for e in exc.errors()],
                         "request_id": obs.request_id.get()}, status_code=422)


@app.exception_handler(RateLimitExceeded)
async def rate_exc(request, exc):
    return JSONResponse({"detail": "Too many requests. Please slow down and try again shortly.", "request_id": obs.request_id.get()},
                        status_code=429, headers={"Retry-After": "60"})


@app.exception_handler(Exception)
async def any_exc(request, exc):
    log.exception("unhandled error")
    return JSONResponse({"detail": "Internal server error", "request_id": obs.request_id.get()}, status_code=500)


# ---------- helpers ----------
def current_user(x_device_id: str | None = Header(default=None), db=Depends(dbm.get_db)) -> User:
    if x_device_id is not None and not metrics.valid_device_id(x_device_id):
        raise HTTPException(400, "X-Device-Id must be 8-64 characters: letters, digits, '-', '_', '.', ':'.")
    return metrics.get_user(db, x_device_id)


def _uuid(s):
    try: return uuid.UUID(str(s))
    except (ValueError, AttributeError, TypeError): return None


def scan_dict(s: Scan) -> dict:
    return {"scan_id": str(s.id), "category": s.category, "confidence": s.confidence, "top3": s.top3, "needs_clarification": s.needs_clarification,
            "item_name": s.item_name, "model": s.model_version, "is_dummy_model": s.model_version == "dummy", "resolved_category": s.resolved_category}


def _get_scan(db, scan_id) -> Scan | None:
    u = _uuid(scan_id)
    return db.get(Scan, u) if u else None


# ---------- endpoints ----------
@app.get("/health")
def health():
    return {"ok": True, "model": clf.name, "model_version": MODEL_VERSION, "is_dummy_model": clf.is_dummy, "llm_provider": provider.name,
            "confidence_threshold": config.CONF_THRESHOLD, "nonrec_threshold": config.NONREC_THRESHOLD,
            "gemini_enabled": provider.name == "gemini", "explain_enabled": bool(gradcam and gradcam.enabled), "db_ok": dbm.ping()}


@app.post("/predict")
@limiter.limit(lambda: config.RATE_PREDICT)
async def predict(request: Request, file: UploadFile = File(...), db=Depends(dbm.get_db), user: User = Depends(current_user)):
    data = await store.read_upload(file)
    res = await run_in_threadpool(clf.predict, data)
    res.update(await run_in_threadpool(provider.describe, data, res["category"]))  # item_name / reuse_idea: Gemini only, else null; never changes the category
    sid = uuid.uuid4()
    conf, cat = res["confidence"], res["category"]
    scan = Scan(id=sid, user_id=user.id, category=cat, confidence=conf, top3=res["top3"], needs_clarification=res["needs_clarification"],
                threshold_applied=bool(cat == "NON_RECYCLABLE" and conf >= config.CONF_THRESHOLD and conf < config.NONREC_THRESHOLD),
                item_name=(res.get("item_name") or None), model_version=MODEL_VERSION)
    scan.image_path = store.save_image(db, sid, data)
    db.add(scan); db.commit()
    store.prune(db)
    res["scan_id"] = str(sid)
    res["rules"] = rules.get_disposal_rules(cat) if not res["needs_clarification"] else None
    return res


class ChatIn(BaseModel):
    message: str
    session_id: str | None = None
    scan_id: str | None = None
    lang: str = "en"   # en | hi | mr (reply language; honoured by the Gemini provider only)


@app.post("/chat")
@limiter.limit(lambda: config.RATE_CHAT)
def chat(request: Request, body: ChatIn, db=Depends(dbm.get_db), user: User = Depends(current_user)):
    scan = _get_scan(db, body.scan_id) if body.scan_id else None
    sess = db.get(ChatSession, _uuid(body.session_id)) if _uuid(body.session_id) else None
    is_new = sess is None or sess.user_id != user.id
    if is_new:
        sess = ChatSession(user_id=user.id, scan_id=scan.id if scan else None, state={}); db.add(sess); db.commit()
    elif (scan.id if scan else None) != sess.scan_id:   # a different scan starts a fresh clarification dialogue
        sess.scan_id, sess.state = (scan.id if scan else None), {}
    hist = [{"role": "user" if m.role == "user" else "model", "text": m.text} for m in
            reversed(db.scalars(select(ChatMessage).where(ChatMessage.session_id == sess.id).order_by(ChatMessage.created_at.desc()).limit(12)).all())]
    sd = scan_dict(scan) if scan else None
    out = {"session_id": str(sess.id), "chips": [], "resolved": False, "final_category": None, "rule": None}
    tools = agent.Tools(lambda i: (lambda s: scan_dict(s) if s else None)(_get_scan(db, i)), db, user)
    if sd and sd["needs_clarification"] and not (sess.state or {}).get("resolved"):
        st = dict(sess.state or clarify.new_state())
        c = clarify.step(st, sd, body.message)
        sess.state = st
        reply, used = provider.phrase(c["text"], body.lang, c["resolved"]), ["clarify"]
        out.update(chips=c["chips"], resolved=c["resolved"], final_category=c["final_category"], rule=c["rule"])
        if c["resolved"] and c["rule"] is not None: scan.resolved_category = c["final_category"]
    else:
        try:
            reply, used = provider.run(hist, body.message, sd, tools, lang=body.lang)
        except Exception:  # LLM outage / bad key: degrade to offline provider instead of failing the demo
            log.warning("provider failed, falling back to offline", exc_info=True)
            reply, used = agent.OfflineProvider().run(hist, body.message, sd, tools)
            used.append("fallback:offline")
        if not hist: out["chips"] = STARTER_CHIPS
    db.add_all([ChatMessage(session_id=sess.id, role="user", text=body.message, chips=[], provider=None),
                ChatMessage(session_id=sess.id, role="assistant", text=reply, chips=out["chips"], provider=provider.name)])
    db.commit()
    return {**out, "reply": reply, "tools_used": used, "provider": provider.name}


class LogIn(BaseModel):
    category: str | None = None   # defaults to the scan's resolved/predicted category
    scan_id: str | None = None
    item_name: str | None = None
    rule_id: str | None = None
    item: str | None = None       # legacy alias of item_name


@app.post("/log")
def log_disposal(body: LogIn, db=Depends(dbm.get_db), user: User = Depends(current_user)):
    scan = _get_scan(db, body.scan_id) if body.scan_id else None
    category = body.category or (scan and (scan.resolved_category or scan.category))
    if not category: raise HTTPException(400, "category or a known scan_id is required")
    rule = rules.find_rule(body.rule_id)[0] if body.rule_id else None
    name = body.item_name or body.item or (rule["item"] if rule else None) or (scan and scan.item_name) or category
    r = metrics.log_disposal(db, user, name, category, rule_id=body.rule_id, scan_id=scan.id if scan else None)
    if not r["ok"]: raise HTTPException(400, r["error"])
    return {**r, "metrics": metrics.get_metrics(db)}


class FeedbackIn(BaseModel):
    scan_id: str
    correct_category: str


@app.post("/feedback")
def feedback(body: FeedbackIn, db=Depends(dbm.get_db), user: User = Depends(current_user)):
    cat = body.correct_category.strip().upper().replace("-", "_").replace(" ", "_")
    if cat not in config.CLASSES: raise HTTPException(400, f"correct_category must be one of {config.CLASSES}")
    scan = _get_scan(db, body.scan_id)
    src = store.resolve(scan.image_path) if scan else None
    if scan is None or src is None or not src.exists(): raise HTTPException(404, "Unknown scan_id or its image is no longer stored; scan the item again.")
    d = config.FEEDBACK_DIR / cat; d.mkdir(parents=True, exist_ok=True)
    dest = d / f"{scan.id}.jpg"
    fb = db.scalar(select(Feedback).where(Feedback.scan_id == scan.id, Feedback.user_id == user.id))
    if fb is None:
        fb = Feedback(scan_id=scan.id, user_id=user.id, predicted_category=scan.category, correct_category=cat); db.add(fb)
    elif fb.image_path and store.resolve(fb.image_path) != dest:   # the label changed: move the saved copy to the new folder
        old = store.resolve(fb.image_path)
        if old and old.exists(): old.unlink()
    shutil.copyfile(src, dest)
    fb.correct_category, fb.image_path = cat, store._rel(dest)
    db.commit()
    return {"ok": True, "feedback_count": metrics._feedback_count(db)}


@app.get("/explain/{scan_id}")
def explain_scan(scan_id: str, db=Depends(dbm.get_db)):
    if gradcam is None or not gradcam.enabled:
        raise HTTPException(503, "Explanations are unavailable (dummy model or Grad-CAM could not load).")
    scan = _get_scan(db, scan_id)
    data = store.load(scan) if scan else None
    if data is None: raise HTTPException(404, "Unknown scan_id or its image is no longer stored; scan the item again.")
    try:
        return Response(content=gradcam.overlay_png(data), media_type="image/png")
    except Exception:
        log.exception("grad-cam failed")
        raise HTTPException(500, "Could not build the heatmap for this image.")


@app.get("/rules")
def get_rules(item: str | None = None, city: str = "Mumbai"):
    """With ?item=... : look one item/category up. Without it: list every rule (full objects)."""
    if item is None:
        return {"city": "Mumbai", "framework": rules.FRAMEWORK, "count": len(rules.RULES), "rules": rules.RULES}
    return rules.get_disposal_rules(item, city)


@app.get("/metrics")
def get_metrics(scope: str = "global", db=Depends(dbm.get_db), user: User = Depends(current_user)):
    if scope not in ("global", "me"): raise HTTPException(400, "scope must be 'global' or 'me'")
    return metrics.get_metrics(db, user_id=user.id if scope == "me" else None)


@app.get("/history")
def history(limit: int = 20, db=Depends(dbm.get_db), user: User = Depends(current_user)):
    return metrics.history(db, user, max(1, min(limit, 100)))


@app.get("/me")
def me(db=Depends(dbm.get_db), user: User = Depends(current_user)):
    return metrics.me(db, user)


@app.get("/stats/global")
def stats_global(db=Depends(dbm.get_db)):
    return metrics.global_stats(db)


@app.get("/admin/feedback/export")
def export_feedback(x_admin_token: str | None = Header(default=None), db=Depends(dbm.get_db)):
    """Zip of feedback images in <CATEGORY>/ folders (plus labels.csv), ready for retraining. Needs ADMIN_TOKEN configured."""
    if not config.ADMIN_TOKEN: raise HTTPException(404, "Not found.")
    if not x_admin_token or not hmac.compare_digest(x_admin_token, config.ADMIN_TOKEN): raise HTTPException(401, "Invalid admin token.")
    rows = db.scalars(select(Feedback).where(metrics._not_seed(Feedback.is_seed)).order_by(Feedback.created_at)).all()
    tmp = tempfile.NamedTemporaryFile(suffix=".zip", delete=False)
    manifest = ["file,correct_category,predicted_category,scan_id"]
    with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as z:
        for r in rows:
            f = store.resolve(r.image_path)
            if f and f.exists():
                arc = f"{r.correct_category}/{f.name}"; z.write(f, arc)
                manifest.append(f"{arc},{r.correct_category},{r.predicted_category or ''},{r.scan_id or ''}")
        z.writestr("labels.csv", "\n".join(manifest) + "\n")
    tmp.close()
    from starlette.background import BackgroundTask
    return FileResponse(tmp.name, media_type="application/zip", filename="feedback_export.zip", background=BackgroundTask(os.unlink, tmp.name))
