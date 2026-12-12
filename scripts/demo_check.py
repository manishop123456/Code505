"""Pre-demo smoke test: hits every endpoint of the RUNNING backend and prints PASS / FAIL / SKIP per check.
Usage:  python scripts/demo_check.py [--base http://localhost:8000] [--image photo.jpg] [--keep]
Needs only the Python standard library (any Python 3.9+).

It creates a few real rows (a scan, a disposal, a feedback item, a chat) under a throw-away device id "demo-check-xxxx".
When run on the SAME machine as the backend with the backend venv's python, it deletes exactly those rows (and their image files) afterwards,
so the demo metrics stay clean. Otherwise it tells you to run scripts/reset_demo.py before presenting. --keep leaves the rows in place.
Exit code 0 = no FAIL, 1 = at least one FAIL."""
import argparse, json, os, random, secrets, struct, sys, time, urllib.error, urllib.request, uuid, zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RES = []  # (status, name, detail)
# Test photos that the shipped model (val-tuned thresholds 0.6 / 0.85) is unsure about. Only paths are stored; the images are in the git-ignored DATASET/ folder.
CLARIFY_CANDIDATES = ["DATASET/TEST/R/R_10405.jpg", "DATASET/TEST/R/R_10391.jpg", "DATASET/TEST/R/R_10854.jpg", "DATASET/TEST/R/R_10698.jpg"]


def png(w=96, h=96, seed=0):
    """Tiny RGB PNG built with the stdlib only. seed 0 = smooth gradient, otherwise random noise (often low-confidence for the model)."""
    rnd = random.Random(seed); raw = bytearray()
    for y in range(h):
        raw.append(0)
        for x in range(w):
            raw += bytes((rnd.randrange(256), rnd.randrange(256), rnd.randrange(256))) if seed else bytes((x * 255 // w, y * 255 // h, 128))
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(bytes(raw))) + chunk(b"IEND", b"")


class Client:
    def __init__(self, base, device):
        self.base, self.device = base.rstrip("/"), device

    def call(self, method, path, body=None, files=None, headers=None, timeout=60):
        h = {"X-Device-Id": self.device, **(headers or {})}; data = None
        if files:
            b = "----demo" + secrets.token_hex(8); h["Content-Type"] = f"multipart/form-data; boundary={b}"
            name, content, ctype = files
            data = (f"--{b}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{name}\"\r\nContent-Type: {ctype}\r\n\r\n").encode() + content + f"\r\n--{b}--\r\n".encode()
        elif body is not None:
            data = json.dumps(body).encode(); h["Content-Type"] = "application/json"
        req = urllib.request.Request(self.base + path, data=data, headers=h, method=method)
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r: return r.status, r.read(), dict(r.headers)
        except urllib.error.HTTPError as e: return e.code, e.read(), dict(e.headers)

    def json(self, method, path, **kw):
        s, b, h = self.call(method, path, **kw)
        try: return s, json.loads(b.decode() or "null"), h
        except ValueError: return s, None, h


def check(name):
    def deco(fn):
        t0 = time.time()
        try:
            r = fn()
            st, detail = ("SKIP", r[1]) if isinstance(r, tuple) and r[0] == "SKIP" else ("PASS", r if isinstance(r, str) else "")
        except AssertionError as e: st, detail = "FAIL", str(e) or "assertion failed"
        except Exception as e: st, detail = "FAIL", f"{type(e).__name__}: {e}"
        RES.append((st, name, detail)); print(f"[{st}] {name}" + (f"  - {detail}" if detail else "") + f"  ({(time.time() - t0) * 1000:.0f} ms)", flush=True)
        return fn
    return deco


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--base", default=os.getenv("API_URL", "http://localhost:8000"))
    ap.add_argument("--image", help="use this photo for /predict instead of a generated one"); ap.add_argument("--keep", action="store_true")
    a = ap.parse_args()
    device = "demo-check-" + secrets.token_hex(4); c = Client(a.base, device); S = {}
    print(f"Demo check against {a.base}  (throw-away device id: {device})\n")

    @check("server reachable + /health ok")
    def _():
        s, h, hd = c.json("GET", "/health"); assert s == 200 and h["ok"], f"status {s}"
        S["health"] = h; assert h["db_ok"] is True, "database not reachable (db_ok false)"
        return f"model={h['model_version']} llm={h['llm_provider']} gemini={h['gemini_enabled']} explain={h['explain_enabled']}"

    @check("real model loaded (not the dummy classifier)")
    def _():
        assert S["health"]["is_dummy_model"] is False, "is_dummy_model is true: model/exported/model.torchscript.pt missing or torch not installed"

    @check("every response carries an X-Request-ID")
    def _():
        _, _, hd = c.json("GET", "/health"); assert any(k.lower() == "x-request-id" for k in hd), "header missing"

    @check("GET /docs and /openapi.json (judges' API page)")
    def _():
        s, b, _ = c.call("GET", "/docs"); assert s == 200 and b"swagger" in b.lower(), f"/docs status {s}"
        s, o, _ = c.json("GET", "/openapi.json"); assert s == 200 and len(o["paths"]) >= 12, "openapi paths missing"

    @check("GET /rules lists 4-stream rules and looks an item up")
    def _():
        s, lst, _ = c.json("GET", "/rules"); assert s == 200 and lst["count"] >= 20 and {r["bin"] for r in lst["rules"]} <= {"wet", "dry", "sanitary", "special care"}, "bad rules list"
        s, r, _ = c.json("GET", "/rules?item=battery"); assert r["found"] and r["bin"] == "special care", f"unexpected: {r}"

    img = (Path(a.image).read_bytes(), Path(a.image).name, "image/jpeg") if a.image else None

    def predict(content, name="demo.png", ctype="image/png", timeout=60):
        return c.json("POST", "/predict", files=(name, content, ctype), timeout=timeout)

    @check("POST /predict returns a category, top3 and a scan_id")
    def _():
        s, p, _ = predict(img[0], img[1], img[2]) if img else predict(png(seed=0)); assert s == 200, f"status {s}: {p}"
        assert p["category"] in ("ORGANIC", "RECYCLABLE", "NON_RECYCLABLE") and len(p["top3"]) == 3 and p["scan_id"], f"bad shape: {p}"
        S["scan"] = p; return f"{p['category']} {p['confidence']:.2f} needs_clarification={p['needs_clarification']}"

    @check("POST /predict rejects a non-image with 415")
    def _():
        s, _, _ = predict(b"this is not an image", "x.jpg", "image/jpeg"); assert s == 415, f"got {s}"

    @check("POST /chat answers a disposal question from the rules")
    def _():
        s, r, _ = c.json("POST", "/chat", body={"message": "how do I dispose of a plastic bottle?"}); assert s == 200, f"status {s}"
        assert "dry" in r["reply"].lower() and r["session_id"], f"unexpected reply: {r['reply'][:120]}"
        return f"provider={r['provider']}"

    @check("POST /chat refuses to invent a rule for an unknown item")
    def _():
        s, r, _ = c.json("POST", "/chat", body={"message": "how do I dispose of a quantum toaster?"}); assert s == 200, f"status {s}"
        t = r["reply"].lower()   # wording differs between the offline provider and Gemini, so look for a refusal, not one exact phrase
        refuses = any(k in t for k in ("won't guess", "will not guess", "don't have", "do not have", "no rule", "not have a")) and any(k in t for k in ("bmc", "check", "municipal"))
        assert refuses, f"did not clearly refuse; reply: {r['reply'][:140]}"
        assert not any(k in t for k in ("put it in the wet", "put it in the dry", "**wet**", "**dry**")), "invented a bin for an unknown item"

    @check("POST /chat clarification dialogue runs to a resolved answer")
    def _():
        scan, tries = None, 0
        for rel in CLARIFY_CANDIDATES:   # real photos the current model is unsure about (local dataset copies; found by running the model over test images)
            f = ROOT / rel
            if f.exists():
                s, p, _ = predict(f.read_bytes(), f.name, "image/jpeg"); tries += 1
                if s == 200 and p["needs_clarification"]: scan = p; break
        if scan is None and S.get("scan") and S["scan"]["needs_clarification"] and not img: scan = S["scan"]
        for seed in range(1, 7) if scan is None else ():   # last resort: random noise images
            s, p, _ = predict(png(seed=seed)); tries += 1
            if s == 200 and p["needs_clarification"]: scan = p; break
        if scan is None: return ("SKIP", f"no test image needed clarification after {tries} tries (DATASET/ photos missing? the model may have changed); retry with --image of an ambiguous item")
        sid, msg, steps = None, "what is this?", 0
        for _ in range(5):
            s, r, _ = c.json("POST", "/chat", body={"message": msg, "scan_id": scan["scan_id"], "session_id": sid}); assert s == 200, f"status {s}: {r}"
            sid = r["session_id"]; steps += 1
            if r["resolved"]:
                assert r["final_category"] and r["rule"] and r["rule"]["bin"], "resolved without a category/rule"
                S["resolved"] = (scan, r); return f"resolved in {steps} turns -> {r['final_category']} / {r['rule']['bin']}"
            assert r["chips"], "question without tap-reply chips"; msg = r["chips"][0]
        raise AssertionError("not resolved after 5 turns")

    @check("POST /log records a disposal and returns metrics")
    def _():
        scan, r = S["resolved"] if "resolved" in S else (S["scan"], None)
        body = {"scan_id": scan["scan_id"], "category": r["final_category"] if r else None, "rule_id": r["rule"]["item"] if r else None}
        s, o, _ = c.json("POST", "/log", body=body); assert s == 200 and o["ok"], f"status {s}: {o}"
        assert o["metrics"]["total_items"] >= 1; return f"logged {o['category']}"

    @check("POST /feedback stores a correction")
    def _():
        s, o, _ = c.json("POST", "/feedback", body={"scan_id": S["scan"]["scan_id"], "correct_category": "RECYCLABLE"}); assert s == 200 and o["ok"] and o["feedback_count"] >= 1, f"status {s}: {o}"
        return f"feedback_count={o['feedback_count']}"

    @check("GET /explain/{scan_id} returns a Grad-CAM PNG")
    def _():
        if not S["health"]["explain_enabled"]: return ("SKIP", "explain_enabled is false")
        s, b, hd = c.call("GET", f"/explain/{S['scan']['scan_id']}", timeout=120); assert s == 200 and b[:8] == b"\x89PNG\r\n\x1a\n", f"status {s}"
        return f"{len(b) // 1024} KB"

    @check("GET /metrics is consistent (diversion math, CO2 labelled estimate)")
    def _():
        s, m, _ = c.json("GET", "/metrics"); assert s == 200
        t = m["totals"]; tot = sum(t.values()); assert m["total_items"] == tot
        exp = round((t["RECYCLABLE"] + t["ORGANIC"]) / tot, 4) if tot else 0.0
        assert m["diversion_rate"] == exp, f"diversion {m['diversion_rate']} != {exp}"
        assert m["co2_is_estimate"] is True and m["special_care_caption"], "CO2 estimate label / special-care caption missing"
        return f"{tot} items, diversion {m['diversion_rate']:.0%}"

    @check("GET /metrics?scope=me counts only this device")
    def _():
        s, m, _ = c.json("GET", "/metrics?scope=me"); assert s == 200 and m["total_items"] == 1, f"expected 1 item for this device, got {m['total_items']}"

    @check("GET /me returns rank and streak")
    def _():
        s, m, _ = c.json("GET", "/me"); assert s == 200 and m["device_id"] == device and m["items_logged"] == 1 and m["rank"] == "ROOKIE" and m["streak_days"] == 1, f"{m}"

    @check("GET /history lists this device's scans and disposals")
    def _():
        s, h, _ = c.json("GET", "/history?limit=5"); assert s == 200 and h["scans"] and h["disposals"], f"{h}"

    @check("GET /stats/global has the landing-page numbers")
    def _():
        s, g, _ = c.json("GET", "/stats/global"); assert s == 200 and {"total_scans", "total_disposals", "diversion_rate", "feedback_count", "counts"} <= set(g), f"{g}"
        return f"{g['total_scans']} scans, {g['total_disposals']} disposals"

    @check("Gemini extras (info only)")
    def _():
        if not S["health"]["gemini_enabled"]: return ("SKIP", "no GEMINI_API_KEY: offline assistant in use (this is fine)")
        f = ROOT / "DATASET/TEST/O/O_12568.jpg"   # a real photo (the generated test image is not a recognisable item)
        if not f.exists(): return ("SKIP", "gemini is on but no local sample photo (DATASET/ missing) to test naming on")
        s, p, _ = predict(f.read_bytes(), f.name, "image/jpeg", timeout=90); assert s == 200, f"status {s}"
        assert p.get("item_name"), "Gemini is enabled but returned no item_name (quota, bad key or model name? the app still works via the offline path)"
        return f"item_name={p['item_name']!r} reuse_idea={'yes' if p.get('reuse_idea') else 'none'} category={p['category']}"

    cleanup(a, device, c)
    npass = sum(1 for r in RES if r[0] == "PASS"); nfail = sum(1 for r in RES if r[0] == "FAIL"); nskip = sum(1 for r in RES if r[0] == "SKIP")
    print(f"\n{npass} PASS, {nfail} FAIL, {nskip} SKIP")
    if nfail: print("FAILED: " + "; ".join(n for s, n, _ in RES if s == "FAIL"))
    print("READY TO PRESENT" if not nfail else "NOT READY: fix the FAIL lines above")
    return 1 if nfail else 0


def cleanup(a, device, c):
    """Remove exactly the rows this run created (throw-away device) so demo metrics stay clean."""
    if a.keep: print("\n--keep: test rows left in the database; run scripts/reset_demo.py before presenting."); return
    try:
        sys.path.insert(0, str(ROOT / "backend"))
        from sqlalchemy import delete, select
        from app import db as dbm, store
        from app.models import ChatMessage, ChatSession, Disposal, Feedback, Scan, User
        with dbm.session() as db:
            u = db.scalar(select(User).where(User.device_id == device))
            if u is None: print("\ncleanup: no rows found for the test device (is the script pointed at a different database than the server?)"); return
            for f in db.scalars(select(Feedback).where(Feedback.user_id == u.id)):
                p = store.resolve(f.image_path); p and p.exists() and p.unlink()
            for s in db.scalars(select(Scan).where(Scan.user_id == u.id)):
                p = store.resolve(s.image_path); p and p.exists() and p.unlink()
            sess = [x for x in db.scalars(select(ChatSession.id).where(ChatSession.user_id == u.id))]
            if sess: db.execute(delete(ChatMessage).where(ChatMessage.session_id.in_(sess)))
            for m in (ChatSession, Feedback, Disposal, Scan): db.execute(delete(m).where(m.user_id == u.id))
            db.delete(u); db.commit()
        print("\ncleanup: removed the test rows and image files (device " + device + ").")
    except Exception as e:
        print(f"\ncleanup skipped ({type(e).__name__}: {e}). Test rows remain: run scripts/reset_demo.py before presenting.")


if __name__ == "__main__":
    sys.exit(main())
