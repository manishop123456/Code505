import io, os, tempfile
os.environ["DB_PATH"] = os.path.join(tempfile.mkdtemp(), "t.db")
os.environ["LLM_PROVIDER"] = "offline"
from fastapi.testclient import TestClient
from PIL import Image
from app.main import app
from app import rules, metrics

c = TestClient(app)

def img(color=(200, 30, 30)):
    b = io.BytesIO(); Image.new("RGB", (64, 64), color).save(b, "JPEG"); return b.getvalue()

def test_predict_shape():
    r = c.post("/predict", files={"file": ("a.jpg", img(), "image/jpeg")}).json()
    assert r["category"] in ("ORGANIC", "RECYCLABLE", "NON_RECYCLABLE")
    assert len(r["top3"]) == 3 and "needs_clarification" in r and r["scan_id"]

def test_low_confidence_flag(monkeypatch):
    from app import config
    monkeypatch.setattr(config, "CONF_THRESHOLD", 1.01)
    r = c.post("/predict", files={"file": ("a.jpg", img(), "image/jpeg")}).json()
    assert r["needs_clarification"] is True and r["rules"] is None

def test_bad_image():
    assert c.post("/predict", files={"file": ("a.jpg", b"nope", "image/jpeg")}).status_code == 400

def test_rules_found_and_unknown():
    assert rules.get_disposal_rules("plastic bottle")["bin"] == "dry"
    assert rules.get_disposal_rules("old batteries")["bin"] == "special care"
    u = rules.get_disposal_rules("quantum toaster")
    assert u["found"] is False
    assert rules.get_disposal_rules("plastic bottle", "Delhi")["found"] is False

def test_metrics_math():
    for cat in ["ORGANIC", "RECYCLABLE", "RECYCLABLE", "NON_RECYCLABLE"]:
        assert c.post("/log", json={"item": "x", "category": cat}).status_code == 200
    m = c.get("/metrics").json()
    assert m["total_items"] == 4 and m["diversion_rate"] == 0.75 and m["co2_is_estimate"] is True
    assert c.post("/log", json={"item": "x", "category": "BOGUS"}).status_code == 400

def test_chat_only_from_rules():
    r = c.post("/chat", json={"message": "how do I dispose a plastic bottle?"}).json()
    assert "dry" in r["reply"] and "get_disposal_rules" in r["tools_used"]
    r = c.post("/chat", json={"message": "what about a quantum toaster?"}).json()
    assert "won't guess" in r["reply"]

def test_rules_exact_id_and_generic_display_name():
    assert rules.get_disposal_rules("generic_recyclable")["found"] is True
    assert rules.get_disposal_rules("Recyclable dry waste (general)")["bin"] == "dry"
