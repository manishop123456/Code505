import hashlib, hmac, io, os, shutil, tempfile, time, uuid, zipfile
from fastapi import Depends, FastAPI, File, Header, HTTPException, Query, Request, Response, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from sqlalchemy import func, select
from starlette.exceptions import HTTPException as StarletteHTTPException
from . import agent, clarify, config, db as dbm, metrics, obs, rules, store
from .classifier import Classifier
from .models import ChatMessage, ChatSession, Feedback, Scan, User

if os.getenv("AUTO_MIGRATE", "1") != "0":
    dbm.upgrade_head()          # apply Alembic migrations; set AUTO_MIGRATE=0 to run `alembic upgrade head` yourself

DESCRIPTION = """
**Waste Sorting & Circular Economy Agent** - Team Doctor Doom (TEAM11), problem Code505.

Photo in, disposal advice out, for **Mumbai (BMC)** under the **SWM Rules 2026** four streams: *wet, dry, sanitary, special care*.

* **Classifier**: MobileNetV3 sorts a photo into `ORGANIC`, `RECYCLABLE` or `NON_RECYCLABLE`. When it is unsure it asks instead of guessing (clarification dialogue in `/chat`).
* **Assistant**: answers disposal questions *only* from the rules file `backend/rules/mumbai_rules.json`. If there is no rule it says so. Rules marked `needs_verification` are **not** confirmed official BMC rules.
* **Impact**: diversion rate = (recyclable + organic) / total. CO2 figures are always an **estimate** from placeholder factors.

**Identity**: send `X-Device-Id` (a random id kept by the client). No login, no personal data. Without it you share the `anonymous` user.
**Errors** are JSON `{"detail": "...", "request_id": "..."}`. **Limits**: uploads max 8 MB; `/predict` 30/min and `/chat` 60/min per device.
**Model results** (held-out test set, 2,617 images): macro-F1 0.831, accuracy 0.906; weakest class is NON_RECYCLABLE (see README / docs/eval.md).
"""
TAGS = [{"name": "Scan", "description": "Classify a photo and explain what the model looked at."},
        {"name": "Assistant", "description": "Chat grounded in the Mumbai rules, including the clarification dialogue."},
        {"name": "Impact", "description": "Log disposals and read diversion metrics, history, rank and streak."},
        {"name": "Rules", "description": "The Mumbai knowledge base (SWM Rules 2026, four streams)."},
        {"name": "Feedback", "description": "Corrections from users, and the admin export for retraining."},
        {"name": "System", "description": "Health and status."}]
app = FastAPI(title="Waste Sorting & Circular Economy Agent", version="1.0.0", description=DESCRIPTION, openapi_tags=TAGS,
              contact={"name": "Team Doctor Doom (TEAM11)", "url": "https://github.com/manishop123456/Code505"})


def ex(example, description="OK"):
    return {"description": description, "content": {"application/json": {"example": example}}}


ERR = {"detail": "Message explaining what went wrong", "request_id": "9f2c1a7e4b3d5a60"}
def add_cors(application, origins):
    """CORS from CORS_ORIGINS (comma list). An empty list means "*" and is meant for local development only."""
    application.add_middleware(CORSMiddleware, allow_origins=origins or ["*"], allow_methods=["*"], allow_headers=["*"], expose_headers=["X-Request-ID"])


add_cors(app, config.CORS_ORIGINS)


def _limit_key(request: Request) -> str:
    return request.headers.get("x-device-id") or get_remote_address(request)


limiter = Limiter(key_func=_limit_key, enabled=config.RATE_LIMIT_ENABLED)
app.state.limiter = limiter
clf = Classifier()


def _init_gradcam():
    if not config.EXPLAIN_ENABLED or clf.is_dummy:
        return None
    from . import explain
    return explain.GradCam()


gradcam = _init_gradcam()  # heatmaps only make sense for the real model and when EXPLAIN_ENABLED=true
provider = agent.get_provider()
MODEL_VERSION = "dummy" if clf.is_dummy else f"{clf.name}@{hashlib.sha256(config.MODEL_PATH.read_bytes()).hexdigest()[:8]}"
STARTER_CHIPS = ["Where does a greasy pizza box go?", "How do I dispose of a battery?", "Show my impact stats"]
log = obs.log


def _warn_if_cors_unset():
    if not config.CORS_ORIGINS:
        log.warning(
            "CORS_ORIGINS is not set (defaulting to '*' for local dev) — requests from the deployed frontend will be blocked until CORS_ORIGINS is set."
        )


_warn_if_cors_unset()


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
@app.get("/health", tags=["System"], summary="Service health", responses={200: ex({
    "ok": True, "model": "model.torchscript.pt", "model_version": "model.torchscript.pt@912450f8", "is_dummy_model": False, "llm_provider": "offline",
    "confidence_threshold": 0.6, "nonrec_threshold": 0.85, "gemini_enabled": False, "explain_enabled": True, "db_ok": True})})
def health():
    """Is the API up, is the database reachable, and which optional features are on (`gemini_enabled`, `explain_enabled`). `is_dummy_model: true` means the real weights are missing."""
    return {"ok": True, "model": clf.name, "model_version": MODEL_VERSION, "is_dummy_model": clf.is_dummy, "llm_provider": provider.name,
            "confidence_threshold": config.CONF_THRESHOLD, "nonrec_threshold": config.NONREC_THRESHOLD,
            "gemini_enabled": provider.name == "gemini", "explain_enabled": bool(gradcam and gradcam.enabled), "db_ok": dbm.ping()}


@app.post("/predict", tags=["Scan"], summary="Classify a photo", responses={
    200: ex({"scan_id": "3f1c0d8e-5a52-4c3e-9a57-0d6c1f6f2b11", "category": "RECYCLABLE", "fine_class": None, "confidence": 0.93,
             "top3": [{"category": "RECYCLABLE", "confidence": 0.93}, {"category": "NON_RECYCLABLE", "confidence": 0.05}, {"category": "ORGANIC", "confidence": 0.02}],
             "needs_clarification": False, "model": "model.torchscript.pt", "is_dummy_model": False, "item_name": None, "reuse_idea": None,
             "rules": {"found": True, "item": "Recyclable dry waste (general)", "category": "RECYCLABLE", "bin": "dry", "needs_verification": True}}, "Classification"),
    413: ex(ERR, "Image larger than 8 MB"), 415: ex(ERR, "Not a decodable JPEG/PNG/WebP/BMP/GIF"), 429: ex(ERR, "Rate limit (30/min per device)")})
@limiter.limit(lambda: config.RATE_PREDICT)
async def predict(request: Request, file: UploadFile = File(..., description="Photo of one waste item (JPEG, PNG, WebP, BMP or GIF; max 8 MB)"),
                  db=Depends(dbm.get_db), user: User = Depends(current_user)):
    """Upload a photo as multipart field `file`. Returns the category, confidence and top-3.
    If `needs_clarification` is true (confidence below 0.6, or a NON_RECYCLABLE guess below 0.85) the model is not sure: open `/chat` with this `scan_id` to resolve it, and `rules` is null.
    `item_name` and `reuse_idea` are filled only when Gemini is enabled. The image is stored (EXIF/GPS removed) so `/explain` and `/feedback` work later."""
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
    message: str = Field(examples=["How do I dispose of a greasy pizza box?"])
    session_id: str | None = Field(None, description="Send back the session_id from the previous reply to continue a conversation.")
    scan_id: str | None = Field(None, description="The scan being discussed; if it needs clarification the dialogue runs first.")
    lang: str = Field("en", description="en | hi | mr. Reply language; honoured by the Gemini provider only (offline replies are English).")


@app.post("/chat", tags=["Assistant"], summary="Ask the assistant (answers only from the Mumbai rules)", responses={
    200: ex({"session_id": "b7d4...", "reply": "Plastic bottle: put in the **dry** bin. Steps: Empty it; rinse it; ...", "chips": [], "resolved": False,
             "final_category": None, "rule": None, "tools_used": ["get_disposal_rules"], "provider": "offline"}, "Reply (clarification replies carry tap-to-answer `chips`)"),
    429: ex(ERR, "Rate limit (60/min per device)")})
@limiter.limit(lambda: config.RATE_CHAT)
def chat(request: Request, body: ChatIn, db=Depends(dbm.get_db), user: User = Depends(current_user)):
    """Disposal questions are answered **only** from the rules JSON; with no matching rule the assistant says it won't guess.
    If `scan_id` points to a scan that `needs_clarification`, a short dialogue (at most 2 questions) runs first: each reply has `chips` to tap, and the last one has `resolved: true` with `final_category` and `rule`."""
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
    category: str | None = Field(None, description="ORGANIC | RECYCLABLE | NON_RECYCLABLE. Defaults to the scan's resolved/predicted category.", examples=["RECYCLABLE"])
    scan_id: str | None = None
    item_name: str | None = Field(None, examples=["plastic bottle"])
    rule_id: str | None = Field(None, description="Rule id or display name from /rules; lets the server tag special-care items.")
    item: str | None = Field(None, description="Legacy alias of item_name.")


@app.post("/log", tags=["Impact"], summary="Log that an item was disposed of", responses={
    200: ex({"ok": True, "item": "plastic bottle", "category": "RECYCLABLE", "special_care": False, "metrics": {"total_items": 1, "diversion_rate": 1.0}}, "Logged, with the updated global metrics (abridged)"),
    400: ex(ERR, "Unknown category, or neither category nor a known scan_id given")})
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
    scan_id: str = Field(examples=["3f1c0d8e-5a52-4c3e-9a57-0d6c1f6f2b11"])
    correct_category: str = Field(examples=["ORGANIC"], description="ORGANIC | RECYCLABLE | NON_RECYCLABLE")


@app.post("/feedback", tags=["Feedback"], summary="Correct a wrong classification", responses={
    200: ex({"ok": True, "feedback_count": 7}), 400: ex(ERR, "Bad category"), 404: ex(ERR, "Unknown scan or its image was pruned")})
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


@app.get("/explain/{scan_id}", tags=["Scan"], summary="Grad-CAM heatmap: what the model looked at", response_class=Response, responses={
    200: {"description": "PNG (448x448): the photo with a heatmap (red = regions that most raised the predicted class score)", "content": {"image/png": {}}},
    404: ex(ERR, "Unknown scan or image pruned"), 503: ex(ERR, "Explanations unavailable (see /health explain_enabled)")})
def explain_scan(scan_id: str, db=Depends(dbm.get_db)):
    if gradcam is None or not gradcam.enabled:
        raise HTTPException(503, "Explanations are unavailable (disabled, dummy model, or Grad-CAM could not load).")
    scan = _get_scan(db, scan_id)
    data = store.load(scan) if scan else None
    if data is None: raise HTTPException(404, "Unknown scan_id or its image is no longer stored; scan the item again.")
    try:
        return Response(content=gradcam.overlay_png(data), media_type="image/png")
    except Exception:
        log.exception("grad-cam failed")
        raise HTTPException(500, "Could not build the heatmap for this image.")


@app.get("/rules", tags=["Rules"], summary="Look up a disposal rule, or list them all", responses={
    200: ex({"found": True, "match": "item", "city": "Mumbai", "item": "Batteries (cells)", "category": "NON_RECYCLABLE", "bin": "special care",
             "prep_steps": ["Don't mix with other waste", "Hand to a battery/e-waste collection point"], "do": [], "dont": ["Don't burn"],
             "source": "...", "bin_source": "...", "needs_verification": True, "verification_notes": "..."},
            "With ?item=: a lookup. Without it: {city, framework, count, rules: [...]}. Unknown item: {found: false, message}")})
def get_rules(item: str | None = None, city: str = "Mumbai"):
    """With ?item=... : look one item/category up. Without it: list every rule (full objects)."""
    if item is None:
        return {"city": "Mumbai", "framework": rules.FRAMEWORK, "count": len(rules.RULES), "rules": rules.RULES}
    return rules.get_disposal_rules(item, city)


@app.get("/metrics", tags=["Impact"], summary="Diversion metrics", responses={200: ex({
    "totals": {"ORGANIC": 4, "RECYCLABLE": 5, "NON_RECYCLABLE": 1}, "total_items": 10, "diversion_rate": 0.9,
    "counts": {"organic": 4, "recyclable": 5, "non_recyclable": 1}, "total": 10, "co2_saved_kg_estimate": 0.0, "co2_saved_kg": 0.0, "co2_is_estimate": True,
    "co2_note": "ESTIMATE: placeholder factors", "feedback_count": 2, "special_care_authorised_channel": 1, "plain_non_recyclable": 0,
    "special_care_caption": "Special-care items ... handled via an authorised channel...", "recent": []})})
def get_metrics(scope: str = Query("global", description="`global` (everyone) or `me` (this X-Device-Id only)"), db=Depends(dbm.get_db), user: User = Depends(current_user)):
    if scope not in ("global", "me"): raise HTTPException(400, "scope must be 'global' or 'me'")
    return metrics.get_metrics(db, user_id=user.id if scope == "me" else None)


@app.get("/history", tags=["Impact"], summary="My recent scans and disposals", responses={200: ex({
    "scans": [{"scan_id": "3f1c...", "category": "RECYCLABLE", "confidence": 0.93, "needs_clarification": False, "item_name": None, "resolved_category": None, "created_at": "2026-12-13T09:00:00+00:00"}],
    "disposals": [{"id": "a1...", "scan_id": None, "category": "ORGANIC", "item_name": "banana peel", "rule_id": "fruit_veg_peels", "bin": "wet", "special_care": False, "created_at": "2026-12-13T09:01:00+00:00"}]})})
def history(limit: int = 20, db=Depends(dbm.get_db), user: User = Depends(current_user)):
    return metrics.history(db, user, max(1, min(limit, 100)))


@app.get("/me", tags=["Impact"], summary="My rank and streak", responses={200: ex(
    {"device_id": "7c2e5f1a-...", "items_logged": 7, "streak_days": 2, "rank": "OPERATIVE"}, "rank: ROOKIE (<5 items), OPERATIVE (<20), GUARDIAN (20+). Streak = consecutive UTC days with a logged disposal.")})
def me(db=Depends(dbm.get_db), user: User = Depends(current_user)):
    return metrics.me(db, user)


@app.get("/stats/global", tags=["Impact"], summary="Live numbers for the landing page", responses={200: ex(
    {"total_scans": 120, "total_disposals": 80, "diversion_rate": 0.81, "feedback_count": 6, "counts": {"organic": 30, "recyclable": 35, "non_recyclable": 15}})})
def stats_global(db=Depends(dbm.get_db)):
    return metrics.global_stats(db)


@app.get("/admin/feedback/export", tags=["Feedback"], summary="Admin: zip of feedback images for retraining", response_class=FileResponse, responses={
    200: {"description": "Zip with <CATEGORY>/ folders of images and labels.csv", "content": {"application/zip": {}}},
    401: ex(ERR, "Missing or wrong X-Admin-Token"), 404: ex(ERR, "ADMIN_TOKEN not configured on the server")})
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
