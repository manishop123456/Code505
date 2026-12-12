import uuid
from collections import OrderedDict
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from . import agent, config, metrics, rules
from .classifier import Classifier

app = FastAPI(title="Waste Sorting & Circular Economy Agent")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
clf = Classifier()
provider = agent.get_provider()
SCANS: "OrderedDict[str, dict]" = OrderedDict()   # scan_id -> prediction (prototype in-memory store)
SESSIONS: dict[str, list] = {}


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
    session_id: str = "default"
    scan_id: str | None = None


@app.post("/chat")
def chat(body: ChatIn):
    hist = SESSIONS.setdefault(body.session_id, [])
    scan = SCANS.get(body.scan_id) if body.scan_id else None
    try:
        reply, used = provider.run(hist[-12:], body.message, scan, agent.Tools(SCANS))
    except Exception as e:  # LLM outage / bad key: degrade to offline provider instead of failing the demo
        reply, used = agent.OfflineProvider().run(hist[-12:], body.message, scan, agent.Tools(SCANS))
        used.append("fallback:offline")
    hist += [{"role": "user", "text": body.message}, {"role": "model", "text": reply}]
    return {"reply": reply, "tools_used": used, "provider": provider.name}


class LogIn(BaseModel):
    item: str
    category: str


@app.post("/log")
def log(body: LogIn):
    r = metrics.log_disposal(body.item, body.category)
    if not r["ok"]: raise HTTPException(400, r["error"])
    return r


@app.get("/rules")
def get_rules(item: str, city: str = "Mumbai"):
    return rules.get_disposal_rules(item, city)


@app.get("/metrics")
def get_metrics():
    return metrics.get_metrics()
