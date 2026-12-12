"""Database-backed behaviour: users, /me, /history, /stats/global, scope=me, seeds, persistence, upload limits, rate limits, admin export,
migrations, legacy migration and the demo scripts. Runs on SQLite; set TEST_POSTGRES_URL to also run the Postgres smoke test."""
import hashlib, io, os, sqlite3, sys, time, zipfile
from datetime import date, timedelta
from pathlib import Path
import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import select, func
from app import config, db as dbm, metrics
from app.main import app
from app.models import ChatMessage, ChatSession, Disposal, Feedback, Scan, User

sys.path.insert(0, str(config.ROOT / "scripts"))
client = TestClient(app)
D1, D2 = "device-aaaaaaaa", "device-bbbbbbbb"


def H(d): return {"X-Device-Id": d}


def jpg(color=(200, 30, 30), exif=False):
    b = io.BytesIO(); im = Image.new("RGB", (64, 64), color)
    if exif:
        ex = Image.Exif(); ex[0x010F] = "SecretCamera"; ex[0x8825] = {1: "N", 2: (19.0, 4.0, 0.0)}  # make + a GPS IFD
        im.save(b, "JPEG", exif=ex)
    else: im.save(b, "JPEG")
    return b.getvalue()


def predict(dev=None, data=None):
    r = client.post("/predict", files={"file": ("a.jpg", data or jpg(), "image/jpeg")}, headers=H(dev) if dev else {})
    assert r.status_code == 200, r.text
    return r.json()


def log(dev, cat="RECYCLABLE", item="plastic bottle"):
    r = client.post("/log", json={"category": cat, "item_name": item}, headers=H(dev)); assert r.status_code == 200, r.text; return r.json()


# ---------- users, /me, /history, /stats ----------
def test_missing_header_uses_shared_anonymous_user_and_bad_header_is_400():
    assert client.get("/me").json()["device_id"] == "anonymous"
    assert client.get("/me", headers=H("short")).status_code == 400
    assert client.get("/me", headers=H("bad id with spaces!")).status_code == 400


def test_me_rank_thresholds_and_streak():
    assert [metrics.rank_for(n) for n in (0, 4, 5, 19, 20, 99)] == ["ROOKIE", "ROOKIE", "OPERATIVE", "OPERATIVE", "GUARDIAN", "GUARDIAN"]
    t = date(2026, 12, 12)
    assert metrics.streak_days({t, t - timedelta(1), t - timedelta(2)}, t) == 3
    assert metrics.streak_days({t - timedelta(1), t - timedelta(2)}, t) == 2     # nothing logged yet today: streak still alive
    assert metrics.streak_days({t - timedelta(2)}, t) == 0                        # a missed day breaks it
    assert metrics.streak_days({t, t - timedelta(2)}, t) == 1
    for _ in range(5): log(D1)
    me = client.get("/me", headers=H(D1)).json()
    assert me == {"device_id": D1, "items_logged": 5, "streak_days": 1, "rank": "OPERATIVE"}
    assert client.get("/me", headers=H(D2)).json()["items_logged"] == 0


def test_metrics_scope_me_vs_global():
    log(D1, "ORGANIC", "banana peel"); log(D1); log(D2, "NON_RECYCLABLE", "chips packet")
    g = client.get("/metrics", headers=H(D1)).json(); me = client.get("/metrics?scope=me", headers=H(D1)).json()
    assert g["total_items"] == 3 and me["total_items"] == 2 and me["diversion_rate"] == 1.0 and g["diversion_rate"] == round(2 / 3, 4)
    assert client.get("/metrics?scope=nope").status_code == 400


def test_history_is_callers_own_and_limited():
    predict(D1); predict(D1); predict(D2); log(D1); log(D2)
    h = client.get("/history?limit=1", headers=H(D1)).json()
    assert len(h["scans"]) == 1 and len(h["disposals"]) == 1 and h["scans"][0]["scan_id"]
    assert len(client.get("/history", headers=H(D1)).json()["scans"]) == 2
    assert len(client.get("/history", headers=H(D2)).json()["scans"]) == 1


def test_stats_global_counts_and_empty_state():
    s = client.get("/stats/global").json()
    assert s["total_scans"] == 0 and s["total_disposals"] == 0 and s["diversion_rate"] == 0.0 and s["counts"] == {"organic": 0, "recyclable": 0, "non_recyclable": 0}
    predict(D1); log(D1, "ORGANIC", "peel"); log(D2, "NON_RECYCLABLE", "wrapper")
    s = client.get("/stats/global").json()
    assert s["total_scans"] == 1 and s["total_disposals"] == 2 and s["diversion_rate"] == 0.5 and s["counts"]["organic"] == 1 and s["feedback_count"] == 0


# ---------- seeds never reach metrics ----------
def test_seed_rows_are_excluded_unless_dev_flag(monkeypatch):
    import seed_dev
    seed_dev.main(10)
    assert client.get("/metrics").json()["total_items"] == 0 and client.get("/stats/global").json()["total_scans"] == 0
    assert client.get("/me", headers=H("seed-device-0001")).json()["items_logged"] == 0
    monkeypatch.setattr(config, "INCLUDE_SEED", True)
    assert client.get("/metrics").json()["total_items"] == 10
    monkeypatch.setattr(config, "INCLUDE_SEED", False)
    seed_dev.main(clear=True)
    with dbm.session() as db: assert db.scalar(select(func.count()).select_from(Disposal)) == 0


def test_seed_script_refuses_non_sqlite(monkeypatch):
    import seed_dev
    monkeypatch.setattr(config, "DATABASE_URL", "postgresql+psycopg://u:p@host/db")
    with pytest.raises(SystemExit): seed_dev.main(1)


# ---------- persistence ----------
def test_chat_state_and_scan_survive_a_fresh_client():
    with dbm.session() as db:
        sc = Scan(user_id=metrics.get_user(db, None).id, category="RECYCLABLE", confidence=0.5, top3=[{"category": "RECYCLABLE", "confidence": .4}, {"category": "NON_RECYCLABLE", "confidence": .4}],
                  needs_clarification=True, threshold_applied=False, model_version="t"); db.add(sc); db.commit(); sid = str(sc.id)
    r1 = client.post("/chat", json={"message": "what is this?", "scan_id": sid}).json()
    assert r1["chips"] and not r1["resolved"]
    fresh = TestClient(app)   # nothing is held in process memory: sessions, messages and clarification state live in the DB
    r2 = fresh.post("/chat", json={"message": "Paper / cardboard", "scan_id": sid, "session_id": r1["session_id"]}).json()
    assert r2["session_id"] == r1["session_id"] and "Greasy / food-stained" in r2["chips"]
    with dbm.session() as db:
        assert db.scalar(select(func.count()).select_from(ChatMessage)) == 4
        assert db.scalar(select(ChatSession)).state["asked"] == 2


def test_other_devices_session_id_is_not_reused():
    r1 = client.post("/chat", json={"message": "hello"}, headers=H(D1)).json()
    r2 = client.post("/chat", json={"message": "hello", "session_id": r1["session_id"]}, headers=H(D2)).json()
    assert r2["session_id"] != r1["session_id"]


def test_explain_and_feedback_work_from_db_after_restart(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "FEEDBACK_DIR", tmp_path)
    p = predict(D1)
    assert client.post("/feedback", json={"scan_id": p["scan_id"], "correct_category": "organic"}, headers=H(D1)).json() == {"ok": True, "feedback_count": 1}
    # changing the label moves the saved copy rather than duplicating it
    assert client.post("/feedback", json={"scan_id": p["scan_id"], "correct_category": "recyclable"}, headers=H(D1)).json()["feedback_count"] == 1
    assert not (tmp_path / "ORGANIC" / f"{p['scan_id']}.jpg").exists() and (tmp_path / "RECYCLABLE" / f"{p['scan_id']}.jpg").exists()
    with dbm.session() as db:
        fb = db.scalar(select(Feedback)); assert fb.correct_category == "RECYCLABLE" and fb.predicted_category == p["category"]
    from app import main
    if main.gradcam and main.gradcam.enabled:
        assert TestClient(app).get(f"/explain/{p['scan_id']}").status_code == 200


# ---------- image store + upload limits ----------
def test_stored_image_is_reencoded_without_exif():
    p = predict(D1, jpg(exif=True))
    with dbm.session() as db: path = config.ROOT / db.get(Scan, __import__("uuid").UUID(p["scan_id"])).image_path
    im = Image.open(path); assert im.format == "JPEG" and len(im.getexif()) == 0 and b"SecretCamera" not in path.read_bytes()


def test_old_images_are_pruned(monkeypatch):
    monkeypatch.setattr(config, "MAX_IMAGES", 2)
    ids = [predict(D1)["scan_id"] for _ in range(4)]
    with dbm.session() as db:
        kept = [s for s in db.scalars(select(Scan).order_by(Scan.created_at)) if s.image_path]
        assert len(kept) == 2 and db.scalar(select(func.count()).select_from(Scan)) == 4      # rows stay, only the oldest files go
    assert not (config.IMAGE_DIR / f"{ids[0]}.jpg").exists() and (config.IMAGE_DIR / f"{ids[3]}.jpg").exists()
    assert client.post("/feedback", json={"scan_id": ids[0], "correct_category": "ORGANIC"}).status_code == 404


def test_upload_validation_413_and_415(monkeypatch):
    assert client.post("/predict", files={"file": ("x.jpg", b"%PDF-1.4 not an image", "image/jpeg")}).status_code == 415
    assert client.post("/predict", files={"file": ("x.txt", b"hello", "text/plain")}).status_code == 415
    monkeypatch.setattr(config, "MAX_UPLOAD_BYTES", 1000)
    big = io.BytesIO(); Image.effect_noise((200, 200), 80).convert("RGB").save(big, "JPEG", quality=95)
    assert len(big.getvalue()) > 1000
    r = client.post("/predict", files={"file": ("big.jpg", big.getvalue(), "image/jpeg")})
    assert r.status_code == 413 and "request_id" in r.json()


def test_png_with_wrong_extension_is_accepted_because_we_decode():
    b = io.BytesIO(); Image.new("RGBA", (32, 32), (0, 255, 0, 128)).save(b, "PNG")
    assert client.post("/predict", files={"file": ("x.jpg", b.getvalue(), "image/jpeg")}).status_code == 200


# ---------- hardening ----------
def test_rate_limit_per_device(monkeypatch):
    monkeypatch.setattr(config, "RATE_PREDICT", "2/minute")
    dev = "ratelimit-" + os.urandom(4).hex()
    codes = [client.post("/predict", files={"file": ("a.jpg", jpg(), "image/jpeg")}, headers=H(dev)).status_code for _ in range(3)]
    assert codes == [200, 200, 429]
    other = client.post("/predict", files={"file": ("a.jpg", jpg(), "image/jpeg")}, headers=H("ratelimit-" + os.urandom(4).hex()))
    assert other.status_code == 200          # another device is unaffected
    r = client.post("/predict", files={"file": ("a.jpg", jpg(), "image/jpeg")}, headers=H(dev))
    assert r.status_code == 429 and r.json()["detail"] and "request_id" in r.json() and r.headers["Retry-After"]


def test_request_id_header_echoed_and_generated():
    assert client.get("/health", headers={"X-Request-ID": "abc-123"}).headers["X-Request-ID"] == "abc-123"
    assert len(client.get("/health").headers["X-Request-ID"]) >= 8


def test_unhandled_error_is_clean_json(monkeypatch):
    from app import main
    monkeypatch.setattr(main.clf, "predict", lambda d: 1 / 0)
    r = TestClient(app, raise_server_exceptions=False).post("/predict", files={"file": ("a.jpg", jpg(), "image/jpeg")})
    assert r.status_code == 500 and r.json()["detail"] == "Internal server error" and r.json()["request_id"]


def test_validation_error_is_clean_json():
    r = client.post("/log", json={"category": 5})
    assert r.status_code == 422 and r.json()["detail"] == "Invalid request." and r.json()["request_id"]


def test_health_has_db_ok_and_model_version():
    h = client.get("/health").json()
    assert h["db_ok"] is True and h["model_version"] and ("@" in h["model_version"] or h["model_version"] == "dummy")


def test_cors_defaults_to_star_when_unset():
    assert client.get("/health", headers={"Origin": "http://x.test"}).headers["access-control-allow-origin"] == "*"


def test_cors_with_configured_origins_allows_only_those():
    from fastapi import FastAPI
    from app.main import add_cors
    a = FastAPI(); add_cors(a, ["http://localhost:3000", "http://192.168.0.110:3000"])
    a.get("/x")(lambda: {"ok": 1}); c = TestClient(a)
    assert c.get("/x", headers={"Origin": "http://192.168.0.110:3000"}).headers["access-control-allow-origin"] == "http://192.168.0.110:3000"
    assert "access-control-allow-origin" not in c.get("/x", headers={"Origin": "http://evil.example"}).headers
    assert "*" not in c.get("/x", headers={"Origin": "http://localhost:3000"}).headers["access-control-allow-origin"]


def test_dev_env_file_does_not_allow_wildcard_cors():
    """The shipped demo config (backend/.env, if present) must not contain a wildcard origin."""
    env = config.BACKEND / ".env"
    if env.exists():
        import re
        m = re.search(r"^CORS_ORIGINS=(.*)$", env.read_text(encoding="utf-8"), re.M)
        assert m and "*" not in m[1] and m[1].strip(), "backend/.env must set explicit CORS_ORIGINS for the demo"


def test_normalize_db_url():
    n = config.normalize_db_url
    assert n("postgres://u:p@h/db") == "postgresql+psycopg://u:p@h/db" and n("postgresql://u:p@h/db") == "postgresql+psycopg://u:p@h/db"
    assert n("sqlite:///backend/data/x.db") == "sqlite:///" + (config.ROOT / "backend/data/x.db").as_posix()
    assert n("sqlite:////abs/x.db") == "sqlite:////abs/x.db"


# ---------- admin export ----------
def test_admin_export_requires_token_and_returns_labelled_zip(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "FEEDBACK_DIR", tmp_path)
    p = predict(D1); client.post("/feedback", json={"scan_id": p["scan_id"], "correct_category": "NON_RECYCLABLE"}, headers=H(D1))
    assert client.get("/admin/feedback/export").status_code == 401
    assert client.get("/admin/feedback/export", headers={"X-Admin-Token": "wrong"}).status_code == 401
    r = client.get("/admin/feedback/export", headers={"X-Admin-Token": "test-admin-token"})
    assert r.status_code == 200 and r.headers["content-type"] == "application/zip"
    z = zipfile.ZipFile(io.BytesIO(r.content)); names = z.namelist()
    assert f"NON_RECYCLABLE/{p['scan_id']}.jpg" in names and "labels.csv" in names and p["scan_id"] in z.read("labels.csv").decode()


def test_admin_export_disabled_without_configured_token(monkeypatch):
    monkeypatch.setattr(config, "ADMIN_TOKEN", "")
    assert client.get("/admin/feedback/export", headers={"X-Admin-Token": "x"}).status_code == 404


# ---------- migrations + scripts ----------
def test_alembic_upgrade_builds_all_tables_on_fresh_sqlite(tmp_path):
    url = "sqlite:///" + (tmp_path / "fresh.db").as_posix(); dbm.upgrade_head(url)
    names = {r[0] for r in sqlite3.connect(tmp_path / "fresh.db").execute("SELECT name FROM sqlite_master WHERE type='table'")}
    assert {"users", "scans", "disposals", "chat_sessions", "chat_messages", "feedback", "alembic_version"} <= names
    dbm.upgrade_head(url)   # idempotent


def _legacy_db(path):
    c = sqlite3.connect(path)
    c.execute("CREATE TABLE logs(id INTEGER PRIMARY KEY, ts REAL, item TEXT, category TEXT, special_care INTEGER NOT NULL DEFAULT 0)")
    c.execute("CREATE TABLE feedback(id INTEGER PRIMARY KEY, ts REAL, scan_id TEXT, predicted TEXT, correct TEXT, path TEXT)")
    now = time.time()
    c.executemany("INSERT INTO logs(ts,item,category,special_care) VALUES(?,?,?,?)",
                  [(now - 30, "plastic bottle", "RECYCLABLE", 0), (now - 20, "Batteries (cells)", "NON_RECYCLABLE", 1), (now - 10, "banana peel", "ORGANIC", 0)])
    c.execute("INSERT INTO feedback(ts,scan_id,predicted,correct,path) VALUES(?,?,?,?,?)", (now, "old1", "ORGANIC", "RECYCLABLE", "data/feedback/RECYCLABLE/old1.jpg"))
    c.commit(); c.close()


def test_legacy_migration_copies_rows_keeps_original_and_is_idempotent(tmp_path):
    import migrate_legacy
    leg = tmp_path / "metrics.db"; _legacy_db(leg); before = hashlib.md5(leg.read_bytes()).hexdigest()
    r = migrate_legacy.main(leg)
    assert r == {"disposals": 3, "feedback": 1, "skipped": 0}
    assert hashlib.md5(leg.read_bytes()).hexdigest() == before                       # original untouched
    assert list(tmp_path.glob("metrics.db.bak-*"))                                    # backup made
    m = client.get("/metrics").json()
    assert m["total_items"] == 3 and m["special_care_authorised_channel"] == 1 and m["feedback_count"] == 1
    assert migrate_legacy.main(leg)["disposals"] == 0                                 # re-run adds nothing


def test_legacy_migration_with_no_file_is_a_noop(tmp_path):
    import migrate_legacy
    assert migrate_legacy.main(tmp_path / "missing.db") == {"disposals": 0, "feedback": 0, "skipped": 0}


def test_reset_demo_wipes_data_keeps_users_and_backs_up(monkeypatch):
    import reset_demo, shutil
    p = predict(D1); log(D1); client.post("/chat", json={"message": "hi"}, headers=H(D1))
    bdir = reset_demo.main(yes=True)
    try:
        with dbm.session() as db:
            for m in (Scan, Disposal, ChatSession, ChatMessage, Feedback): assert db.scalar(select(func.count()).select_from(m)) == 0
            assert db.scalar(select(func.count()).select_from(User)) >= 1
        assert (bdir / "test.db").exists() and list((bdir / "images").glob("*.jpg"))   # DB copy + images moved, not deleted
        assert client.get("/metrics").json()["total_items"] == 0
    finally:
        shutil.rmtree(bdir, ignore_errors=True)


def test_reset_demo_cancelled_changes_nothing(monkeypatch):
    import reset_demo
    log(D1); monkeypatch.setattr("builtins.input", lambda *_: "no")
    assert reset_demo.main() is None and client.get("/metrics").json()["total_items"] == 1


@pytest.mark.skipif(not os.getenv("TEST_POSTGRES_URL"), reason="set TEST_POSTGRES_URL to run against a real Postgres")
def test_postgres_migration_and_insert():
    url = config.normalize_db_url(os.environ["TEST_POSTGRES_URL"]); dbm.upgrade_head(url)
    from sqlalchemy import create_engine
    e = create_engine(url)
    from sqlalchemy.orm import Session
    with Session(e) as s:
        u = User(device_id="pg-test-" + os.urandom(4).hex()); s.add(u); s.commit(); assert s.get(User, u.id)


# ---------- API docs page + demo_check helpers ----------
def test_openapi_is_documented_for_judges():
    o = client.get("/openapi.json").json()
    assert o["info"]["title"] and "Mumbai" in o["info"]["description"] and o["info"]["version"]
    assert {t["name"] for t in o["tags"]} >= {"Scan", "Assistant", "Impact", "Rules", "Feedback", "System"}
    for path, ops in o["paths"].items():
        for m, d in ops.items():
            assert d.get("summary") and d.get("tags") and d["responses"].get("200"), f"{m} {path} lacks summary/tags/200"
    assert "example" in o["paths"]["/predict"]["post"]["responses"]["200"]["content"]["application/json"]
    assert client.get("/docs").status_code == 200


def test_demo_check_png_helper_makes_valid_images():
    import demo_check
    for seed in (0, 3):
        im = Image.open(io.BytesIO(demo_check.png(seed=seed))); im.load(); assert im.size == (96, 96)
    assert client.post("/predict", files={"file": ("a.png", demo_check.png(seed=2), "image/png")}).status_code == 200
