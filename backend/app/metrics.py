import json, sqlite3, time
from . import config

def _con():
    c = sqlite3.connect(config.DB_PATH)
    c.execute("CREATE TABLE IF NOT EXISTS logs(id INTEGER PRIMARY KEY, ts REAL, item TEXT, category TEXT)")
    return c

FACTORS = json.loads(config.FACTORS_PATH.read_text(encoding="utf-8"))

def log_disposal(item: str, category: str) -> dict:
    category = category.strip().upper().replace("-", "_").replace(" ", "_")
    if category not in config.CLASSES:
        return {"ok": False, "error": f"category must be one of {config.CLASSES}"}
    with _con() as c:
        c.execute("INSERT INTO logs(ts,item,category) VALUES(?,?,?)", (time.time(), item.strip()[:100], category))
    return {"ok": True, "item": item, "category": category}

def get_metrics(recent: int = 10) -> dict:
    with _con() as c:
        counts = dict(c.execute("SELECT category, COUNT(*) FROM logs GROUP BY category").fetchall())
        rows = c.execute("SELECT ts,item,category FROM logs ORDER BY id DESC LIMIT ?", (recent,)).fetchall()
    per = {k: counts.get(k, 0) for k in config.CLASSES}
    total = sum(per.values())
    div = (per["RECYCLABLE"] + per["ORGANIC"]) / total if total else 0.0
    co2 = sum(per[k] * FACTORS["avg_item_mass_kg"][k] * FACTORS["co2e_avoided_kg_per_kg"][k] for k in per)
    return {"totals": per, "total_items": total, "diversion_rate": round(div, 4),
            "co2_saved_kg_estimate": round(co2, 3), "co2_is_estimate": True,
            "co2_note": FACTORS["_label"], "recent": [{"ts": t, "item": i, "category": k} for t, i, k in rows]}
