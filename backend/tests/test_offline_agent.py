"""Offline (no LLM, no API key) provider + Tools tests. Everything here runs without network."""
import os
import pytest
from fastapi.testclient import TestClient
from app import agent, metrics
from app import db as dbm
from app.main import app

client = TestClient(app)
SCAN_OK = {"scan_id": "s1", "category": "RECYCLABLE", "confidence": 0.93, "needs_clarification": False}
SCAN_LOW = {"scan_id": "s2", "category": "ORGANIC", "confidence": 0.41, "needs_clarification": True}


def _anon():
    with dbm.session() as db: return metrics.get_user(db, None)


def _m(user_id=None):
    with dbm.session() as db: return metrics.get_metrics(db, user_id=user_id)


def _log(item, cat):
    with dbm.session() as db: return metrics.log_disposal(db, metrics.get_user(db, None), item, cat)


def run(msg, scan=None):
    with dbm.session() as db:
        tools = agent.Tools({s["scan_id"]: s for s in (SCAN_OK, SCAN_LOW)}, db, metrics.get_user(db, None))
        return agent.OfflineProvider().run([], msg, scan, tools)


def test_get_provider_without_key_is_offline(monkeypatch):
    monkeypatch.setattr(agent.config, "GEMINI_API_KEY", "")
    assert agent.get_provider().name == "offline"


def test_get_provider_with_key_is_gemini(monkeypatch):
    monkeypatch.setattr(agent.config, "GEMINI_API_KEY", "dummy-key-not-used")
    monkeypatch.setattr(agent.config, "LLM_PROVIDER", "gemini")
    assert agent.get_provider().name == "gemini"


@pytest.mark.parametrize("msg,bin_", [
    ("how do I dispose a glass bottle?", "dry"),
    ("where does a banana peel go", "wet"),
    ("what about old batteries", "special care"),
    ("my old phone charger", "special care"),
    ("sanitary pad disposal", "sanitary"),
])
def test_item_lookup_returns_expected_bin(msg, bin_):
    reply, used = run(msg)
    assert f"**{bin_}**" in reply and used == ["get_disposal_rules"]


def test_unknown_item_refuses_instead_of_guessing():
    reply, used = run("how do I dispose a hoverboard?")
    assert "won't guess" in reply and used == []


def test_unverified_rule_is_disclosed():
    reply, _ = run("how do I dispose a plastic bottle?")
    assert "not yet verified" in reply


def test_verified_rule_has_no_unverified_note():
    reply, _ = run("what do I do with food waste?")
    assert "not yet verified" not in reply


def test_low_confidence_scan_asks_user_what_it_is():
    reply, used = run("how do I dispose of this?", scan=SCAN_LOW)
    assert "What is it" in reply and used == []


def test_confident_scan_uses_category_rule_for_this():
    reply, used = run("how do I dispose of this?", scan=SCAN_OK)
    assert "**dry**" in reply and used == ["get_disposal_rules"]


def test_specific_item_beats_scan_category():
    reply, _ = run("is this a battery?", scan=SCAN_OK)
    assert "special care" in reply


def test_metrics_question_calls_get_metrics():
    reply, used = run("how are you doing on recycling today? show my stats")
    assert used == ["get_metrics"] and "Diversion rate" in reply and "estimate" in reply


def test_disposed_phrase_logs_item():
    before = _m()["total_items"]
    reply, used = run("I threw the glass bottle away")
    assert "log_disposal" in used and "Logged" in reply
    assert _m()["total_items"] == before + 1


def test_tools_reject_unknown_tool_and_bad_args():
    t = agent.Tools({})
    assert "error" in t.call("drop_database", {})
    assert "error" in t.call("get_disposal_rules", {"wrong_arg": 1})
    assert t.call("classify_image", {"scan_id": "nope"}) == {"error": "unknown scan_id"}
    assert t.call("log_disposal", {"item": "x", "category": "BOGUS"})["ok"] is False


def test_tool_specs_cover_required_tools():
    assert {t["name"] for t in agent.TOOL_SPECS} == {"classify_image", "get_disposal_rules", "log_disposal", "get_metrics"}


def test_chat_endpoint_keeps_history_and_reports_provider():
    r = client.post("/chat", json={"message": "how do I dispose a metal can?"}).json()
    assert r["provider"] == "offline" and "dry" in r["reply"]
    r2 = client.post("/chat", json={"message": "and a newspaper?", "session_id": r["session_id"]}).json()
    assert "dry" in r2["reply"] and r2["session_id"] == r["session_id"] and r2["chips"] == []


def test_chat_falls_back_when_primary_provider_raises(monkeypatch):
    class Boom:
        name = "gemini"
        def run(self, *a, **k): raise RuntimeError("API down")
    import app.main as m
    monkeypatch.setattr(m, "provider", Boom())
    r = client.post("/chat", json={"message": "where does a banana peel go", "session_id": "t2"}).json()
    assert "wet" in r["reply"] and "fallback:offline" in r["tools_used"]


def test_chat_validates_input():
    assert client.post("/chat", json={}).status_code == 422


def test_special_care_tagged_separately_but_diversion_unchanged():
    before = _m()
    assert _log("Batteries (cells)", "NON_RECYCLABLE")["special_care"] is True
    assert _log("chips packet", "NON_RECYCLABLE")["special_care"] is False
    assert _log("Batteries (cells)", "RECYCLABLE")["special_care"] is False  # only NON_RECYCLABLE is tagged
    m = _m()
    assert m["special_care_authorised_channel"] == before["special_care_authorised_channel"] + 1
    assert m["plain_non_recyclable"] == m["totals"]["NON_RECYCLABLE"] - m["special_care_authorised_channel"]
    assert m["totals"]["NON_RECYCLABLE"] == before["totals"]["NON_RECYCLABLE"] + 2
    assert "authorised channel" in m["special_care_caption"]


def test_typed_chat_disposal_of_ewaste_is_tagged():
    n = _m()["special_care_authorised_channel"]
    reply, used = run("I threw my old phone charger at the e-waste point")
    assert "log_disposal" in used
    assert _m()["special_care_authorised_channel"] == n + 1


# ---- B2: clarification dialogue over /chat (offline provider, no network) ----
def _unsure_scan(top=("RECYCLABLE", "NON_RECYCLABLE")):
    from app.models import Scan
    with dbm.session() as db:
        sc = Scan(user_id=metrics.get_user(db, None).id, category=top[0], confidence=0.5, top3=[{"category": c, "confidence": 0.4} for c in top],
                  needs_clarification=True, threshold_applied=False, model_version="test")
        db.add(sc); db.commit()
        return str(sc.id)


_SESSIONS = {}


def _chat(sid, scan, msg):
    r = client.post("/chat", json={"message": msg, "session_id": _SESSIONS.get(sid), "scan_id": scan})
    assert r.status_code == 200
    _SESSIONS[sid] = r.json()["session_id"]
    return r.json()


def test_clarify_asks_with_chips_then_resolves_in_two_questions():
    scan = _unsure_scan(); sid = "s-" + scan
    r1 = _chat(sid, scan, "what is this?")
    assert r1["resolved"] is False and "Paper / cardboard" in r1["chips"] and r1["session_id"]
    r2 = _chat(sid, scan, "Paper / cardboard")
    assert r2["resolved"] is False and "Greasy / food-stained" in r2["chips"]
    r3 = _chat(sid, scan, "Greasy / food-stained")
    assert r3["resolved"] is True and r3["final_category"] == "NON_RECYCLABLE" and r3["rule"]["bin"] == "dry" and r3["chips"] == []


def test_clarify_one_question_chip_resolves_directly():
    scan = _unsure_scan(("ORGANIC", "NON_RECYCLABLE")); sid = "s-" + scan
    _chat(sid, scan, "help")
    r = _chat(sid, scan, "Food or plant waste")
    assert r["resolved"] and r["final_category"] == "ORGANIC" and r["rule"]["bin"] == "wet"


def test_clarify_typed_item_resolves_immediately():
    scan = _unsure_scan(); sid = "s-" + scan
    r = _chat(sid, scan, "it's a battery")
    assert r["resolved"] and r["rule"]["bin"] == "special care"


def test_clarify_gibberish_falls_back_within_budget_and_says_so():
    scan = _unsure_scan(); sid = "s-" + scan
    replies = [_chat(sid, scan, "zzz qqq") for _ in range(4)]
    assert any(r["resolved"] for r in replies)
    last = next(r for r in replies if r["resolved"])
    assert "best guess" in last["reply"] and last["final_category"] == "RECYCLABLE"


def test_after_resolution_chat_goes_back_to_normal_agent():
    scan = _unsure_scan(); sid = "s-" + scan
    _chat(sid, scan, "Food or plant waste")
    r = _chat(sid, scan, "how many items so far? show stats")
    assert "clarify" not in r["tools_used"] and "get_metrics" in r["tools_used"]


def test_starter_chips_on_first_plain_message_and_session_id_generated():
    r = client.post("/chat", json={"message": "hello"}).json()
    assert len(r["chips"]) == 3 and r["session_id"] and r["resolved"] is False


def test_log_with_scan_id_and_rule_id_returns_metrics():
    scan = _unsure_scan(); sid = "s-" + scan
    r = _chat(sid, scan, "it's a battery")
    before = _m()
    out = client.post("/log", json={"scan_id": scan, "category": r["final_category"], "rule_id": r["rule"]["item"]}).json()
    assert out["ok"] and out["special_care"] is True and out["metrics"]["total_items"] == before["total_items"] + 1


def test_log_legacy_body_still_works_and_requires_category():
    assert client.post("/log", json={"item": "tea bag", "category": "ORGANIC"}).json()["ok"]
    assert client.post("/log", json={"item": "x"}).status_code == 400


# ---- B3: /feedback ----
def _png():
    import io
    from PIL import Image
    b = io.BytesIO(); Image.new("RGB", (32, 32), (10, 200, 30)).save(b, "PNG"); return b.getvalue()


def test_feedback_saves_image_and_counts(tmp_path, monkeypatch):
    from app import config
    monkeypatch.setattr(config, "FEEDBACK_DIR", tmp_path)
    p = client.post("/predict", files={"file": ("a.png", _png(), "image/png")}).json()
    n0 = _m()["feedback_count"]
    r = client.post("/feedback", json={"scan_id": p["scan_id"], "correct_category": "recyclable"})
    assert r.status_code == 200 and r.json() == {"ok": True, "feedback_count": n0 + 1}
    assert (tmp_path / "RECYCLABLE" / f"{p['scan_id']}.jpg").exists()
    assert _m()["feedback_count"] == n0 + 1


def test_feedback_rejects_bad_category_and_unknown_scan(tmp_path, monkeypatch):
    from app import config
    monkeypatch.setattr(config, "FEEDBACK_DIR", tmp_path)
    p = client.post("/predict", files={"file": ("a.png", _png(), "image/png")}).json()
    assert client.post("/feedback", json={"scan_id": p["scan_id"], "correct_category": "metal"}).status_code == 400
    assert client.post("/feedback", json={"scan_id": "nope", "correct_category": "ORGANIC"}).status_code == 404
    assert not any(tmp_path.iterdir())


def test_rules_list_without_item_and_lookup_with_item():
    lst = client.get("/rules").json()
    assert lst["count"] == len(lst["rules"]) == 29 and {r["bin"] for r in lst["rules"]} == {"wet", "dry", "sanitary", "special care"}
    assert client.get("/rules", params={"item": "battery"}).json()["bin"] == "special care"


def test_health_flags_and_metrics_contract_aliases():
    h = client.get("/health").json()
    assert h["gemini_enabled"] is False and h["explain_enabled"] in (True, False)
    m = client.get("/metrics").json()
    assert set(m["counts"]) == {"organic", "recyclable", "non_recyclable"} and m["total"] == m["total_items"] and "co2_saved_kg" in m


def test_predict_has_gemini_only_fields_as_null():
    p = client.post("/predict", files={"file": ("a.png", _png(), "image/png")}).json()
    assert p["item_name"] is None and p["reuse_idea"] is None


# ---- B4: /explain (Grad-CAM) ----
def test_explain_png_for_real_model_or_clean_error():
    from app import main
    p = client.post("/predict", files={"file": ("a.png", _png(), "image/png")}).json()
    r = client.get(f"/explain/{p['scan_id']}")
    if main.gradcam is not None and main.gradcam.enabled:
        assert client.get("/health").json()["explain_enabled"] is True
        assert r.status_code == 200 and r.headers["content-type"] == "image/png" and r.content[:8] == b"\x89PNG\r\n\x1a\n"
        from PIL import Image; import io
        assert Image.open(io.BytesIO(r.content)).size == (448, 448)
        assert client.get("/explain/doesnotexist").status_code == 404
    else:
        assert client.get("/health").json()["explain_enabled"] is False and r.status_code == 503 and "detail" in r.json()


def test_explain_disabled_path_returns_json_error(monkeypatch):
    from app import main
    monkeypatch.setattr(main, "gradcam", None)
    r = client.get("/explain/anything")
    assert r.status_code == 503 and "detail" in r.json() and client.get("/health").json()["explain_enabled"] is False


def test_explain_enabled_flag_disables_gradcam_init(monkeypatch):
    from app import config, main
    assert config.Settings(explain_enabled=False).explain_enabled is False
    monkeypatch.setattr(config, "EXPLAIN_ENABLED", False)
    assert main._init_gradcam() is None


def test_cors_unset_logs_startup_warning(monkeypatch):
    from app import config, main
    seen = []
    monkeypatch.setattr(config, "CORS_ORIGINS", [])
    monkeypatch.setattr(main.log, "warning", lambda msg, *a, **k: seen.append(msg))
    main._warn_if_cors_unset()
    assert len(seen) == 1 and "CORS_ORIGINS" in seen[0] and "blocked" in seen[0]


# ---- B5: Gemini extras (no network: fake provider) ----
def test_parse_describe_tolerates_fences_and_junk():
    assert agent.parse_describe('```json\n{"item_name": "pet bottle", "reuse_idea": "Reuse as a planter."}\n```') == {"item_name": "pet bottle", "reuse_idea": "Reuse as a planter."}
    assert agent.parse_describe("not json") == {"item_name": None, "reuse_idea": None}
    assert len(agent.parse_describe('{"item_name": "' + "x" * 200 + '"}')["item_name"]) == 60


def test_predict_includes_gemini_extras_without_changing_category(monkeypatch):
    from app import main
    base = client.post("/predict", files={"file": ("a.png", _png(), "image/png")}).json()
    monkeypatch.setattr(main.provider, "describe", lambda b, c: {"item_name": "banana peel", "reuse_idea": "Compost it."}, raising=False)
    p = client.post("/predict", files={"file": ("a.png", _png(), "image/png")}).json()
    assert p["item_name"] == "banana peel" and p["reuse_idea"] == "Compost it." and p["category"] == base["category"]


def test_gemini_describe_failure_is_swallowed():
    g = agent.GeminiProvider.__new__(agent.GeminiProvider)
    g.client = type("C", (), {"models": type("M", (), {"generate_content": staticmethod(lambda **k: (_ for _ in ()).throw(RuntimeError("boom")))})()})()
    assert g.describe(b"x", "ORGANIC") == {"item_name": None, "reuse_idea": None}


def test_phrase_falls_back_to_template_on_error():
    g = agent.GeminiProvider.__new__(agent.GeminiProvider)
    g.client = type("C", (), {"models": type("M", (), {"generate_content": staticmethod(lambda **k: (_ for _ in ()).throw(RuntimeError("boom")))})()})()
    assert g.phrase("hello", "hi") == "hello" and g.phrase("hello", "en", False) == "hello"
