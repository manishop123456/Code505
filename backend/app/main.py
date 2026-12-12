import uuid
from collections import OrderedDict
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from . import agent, clarify, config, metrics, rules
from .classifier import Classifier

app = FastAPI(title="Waste Sorting & Circular Economy Agent")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
clf = Classifier()
provider = agent.get_provider()
SCANS: "OrderedDict[str, dict]" = OrderedDict()   # scan_id -> prediction (prototype in-memory store)
SESSIONS: dict[str, list] = {}
CLARIFY: dict[tuple, dict] = {}  # (session_id, scan_id) -> dialogue state
STARTER_CHIPS = ["Where does a greasy pizza box go?", "How do I dispose of a battery?", "Show my impact stats"]


@app.get("/health")
def health():
    return {"ok": True, "model": clf.name, "is_dummy_model": clf.is_dummy, "llm_provider": provider.name,
            "confidence_threshold": config.CONF_THRESHOLD}


@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    data = await file.read()
    try:
        res = clf.predict(data)
    except Exception:
        raise HTTPException(400, "Could not read that image.")
    res["scan_id"] = uuid.uuid4().hex[:12]
    SCANS[res["scan_id"]] = res
    while len(SCANS) > 200: SCANS.popitem(last=False)
    res["rules"] = rules.get_disposal_rules(res["category"]) if not res["needs_clarification"] else None
    return res


class ChatIn(BaseModel):
    message: str
    session_id: str | None = None
    scan_id: str | None = None
    lang: str = "en"   # en | hi | mr (reply language; honoured by the Gemini provider only)


@app.post("/chat")
def chat(body: ChatIn):
    sid = body.session_id or uuid.uuid4().hex[:12]
    hist = SESSIONS.setdefault(sid, [])
    scan = SCANS.get(body.scan_id) if body.scan_id else None
    out = {"session_id": sid, "chips": [], "resolved": False, "final_category": None, "rule": None}
    st = CLARIFY.setdefault((sid, body.scan_id), clarify.new_state()) if scan and scan["needs_clarification"] else None
    if st is not None and not st["resolved"]:
        c = clarify.step(st, scan, body.message)
        reply, used = provider.phrase(c["text"], body.lang, c["resolved"]), ["clarify"]
        out.update(chips=c["chips"], resolved=c["resolved"], final_category=c["final_category"], rule=c["rule"])
        if c["resolved"] and c["rule"] is not None: scan["resolved_category"] = c["final_category"]
    else:
        try:
            reply, used = provider.run(hist[-12:], body.message, scan, agent.Tools(SCANS), lang=body.lang)
        except Exception as e:  # LLM outage / bad key: degrade to offline provider instead of failing the demo
            reply, used = agent.OfflineProvider().run(hist[-12:], body.message, scan, agent.Tools(SCANS))
            used.append("fallback:offline")
        if not hist: out["chips"] = STARTER_CHIPS
    hist += [{"role": "user", "text": body.message}, {"role": "model", "text": reply}]
    return {**out, "reply": reply, "tools_used": used, "provider": provider.name}


class LogIn(BaseModel):
    category: str | None = None   # defaults to the scan's resolved/predicted category
    scan_id: str | None = None
    item_name: str | None = None
    rule_id: str | None = None
    item: str | None = None       # legacy alias of item_name


@app.post("/log")
def log(body: LogIn):
    scan = SCANS.get(body.scan_id) if body.scan_id else None
    category = body.category or (scan and (scan.get("resolved_category") or scan["category"]))
    rule = None
    if body.rule_id:
        rule, _ = rules.find_rule(body.rule_id)
    name = body.item_name or body.item or (rule["item"] if rule else None) or (scan and scan.get("item_name")) or category
    if not category: raise HTTPException(400, "category or a known scan_id is required")
    r = metrics.log_disposal(name, category)
    if not r["ok"]: raise HTTPException(400, r["error"])
    return {**r, "metrics": metrics.get_metrics()}


@app.get("/rules")
def get_rules(item: str, city: str = "Mumbai"):
    return rules.get_disposal_rules(item, city)


@app.get("/metrics")
def get_metrics():
    return metrics.get_metrics()
