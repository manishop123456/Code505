import json, sqlite3, time
from . import config, rules

def _con():
    c = sqlite3.connect(config.DB_PATH)
    c.execute("CREATE TABLE IF NOT EXISTS logs(id INTEGER PRIMARY KEY, ts REAL, item TEXT, category TEXT)")
    if "special_care" not in [r[1] for r in c.execute("PRAGMA table_info(logs)")]:  # additive migration for older DBs
        c.execute("ALTER TABLE logs ADD COLUMN special_care INTEGER NOT NULL DEFAULT 0")
    c.execute("CREATE TABLE IF NOT EXISTS feedback(id INTEGER PRIMARY KEY, ts REAL, scan_id TEXT, predicted TEXT, correct TEXT, path TEXT)")
    return c

FACTORS = json.loads(config.FACTORS_PATH.read_text(encoding="utf-8"))

SPECIAL_CAPTION = ("Special-care items (e-waste, batteries, medicines) are counted in NON_RECYCLABLE but are handled via an authorised "
                   "channel, not plain landfill-bound trash. Diversion rate is unchanged by this tag.")

def log_disposal(item: str, category: str) -> dict:
    category = category.strip().upper().replace("-", "_").replace(" ", "_")
    if category not in config.CLASSES:
        return {"ok": False, "error": f"category must be one of {config.CLASSES}"}
    # Additive tag: a NON_RECYCLABLE item whose rule is in the "special care" stream (e-waste, batteries, medicines...)
    # is counted as handled via an authorised channel. Category counts and the diversion formula are unchanged.
    rule, _ = rules.find_rule(item)
    special = int(category == "NON_RECYCLABLE" and rule is not None and rule["bin"] == "special care")
    with _con() as c:
        c.execute("INSERT INTO logs(ts,item,category,special_care) VALUES(?,?,?,?)", (time.time(), item.strip()[:100], category, special))
    return {"ok": True, "item": item, "category": category, "special_care": bool(special)}

def add_feedback(scan_id: str, predicted: str, correct: str, path: str) -> int:
    with _con() as c:
        c.execute("INSERT INTO feedback(ts,scan_id,predicted,correct,path) VALUES(?,?,?,?,?)", (time.time(), scan_id, predicted, correct, path))
        return c.execute("SELECT COUNT(*) FROM feedback").fetchone()[0]

def get_metrics(recent: int = 10) -> dict:
    with _con() as c:
        counts = dict(c.execute("SELECT category, COUNT(*) FROM logs GROUP BY category").fetchall())
        fb = c.execute("SELECT COUNT(*) FROM feedback").fetchone()[0]
        special = c.execute("SELECT COUNT(*) FROM logs WHERE special_care=1").fetchone()[0]
        rows = c.execute("SELECT ts,item,category FROM logs ORDER BY id DESC LIMIT ?", (recent,)).fetchall()
    per = {k: counts.get(k, 0) for k in config.CLASSES}
    total = sum(per.values())
    div = (per["RECYCLABLE"] + per["ORGANIC"]) / total if total else 0.0
    co2 = sum(per[k] * FACTORS["avg_item_mass_kg"][k] * FACTORS["co2e_avoided_kg_per_kg"][k] for k in per)
    return {"totals": per, "total_items": total, "diversion_rate": round(div, 4),
            "co2_saved_kg_estimate": round(co2, 3), "co2_is_estimate": True,
            # contract aliases (docs/api.md): same numbers under the names the frontend brief uses
            "counts": {k.lower(): v for k, v in per.items()}, "total": total, "co2_saved_kg": round(co2, 3),
            "co2_note": FACTORS["_label"],
            "feedback_count": fb,
            "special_care_authorised_channel": special,
            "plain_non_recyclable": per["NON_RECYCLABLE"] - special,
            "special_care_caption": SPECIAL_CAPTION, "recent": [{"ts": t, "item": i, "category": k} for t, i, k in rows]}
