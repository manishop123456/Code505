"""One-off: copy the old SQLite metrics file (backend/metrics.db: tables logs, feedback) into the new database tables.
The old file is NOT modified or deleted; a timestamped backup copy is made next to it. Safe to re-run (rows already copied are skipped).
Usage: backend/.venv/Scripts/python scripts/migrate_legacy.py [--legacy backend/metrics.db]"""
import _common  # noqa: F401
import argparse, shutil, sqlite3, time
from datetime import datetime, timezone
from pathlib import Path
from sqlalchemy import select
from app import config, db as dbm, metrics, rules
from app.models import Disposal, Feedback


def main(legacy: Path) -> dict:
    if not legacy.exists():
        print(f"No legacy database at {legacy}; nothing to migrate."); return {"disposals": 0, "feedback": 0, "skipped": 0}
    backup = legacy.with_name(legacy.name + ".bak-" + time.strftime("%Y%m%d-%H%M%S"))
    shutil.copy2(legacy, backup); print("backup:", backup)
    dbm.upgrade_head()
    src = sqlite3.connect(f"file:{legacy.as_posix()}?mode=ro", uri=True)
    tables = {r[0] for r in src.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    n_d = n_f = skipped = 0
    with dbm.session() as db:
        user = metrics.get_user(db, None)  # legacy data had no users -> the shared anonymous user
        if "logs" in tables:
            cols = [r[1] for r in src.execute("PRAGMA table_info(logs)")]
            sel = "ts, item, category" + (", special_care" if "special_care" in cols else "")
            for row in src.execute(f"SELECT {sel} FROM logs ORDER BY id"):
                ts, item, cat = row[:3]
                when = datetime.fromtimestamp(ts, timezone.utc)
                if db.scalar(select(Disposal.id).where(Disposal.user_id == user.id, Disposal.item_name == item, Disposal.category == cat,
                                                       Disposal.created_at == when)) is not None:
                    skipped += 1; continue
                rule, _ = rules.find_rule(item or ""); generic, _ = rules.find_rule(cat)
                sc = bool(row[3]) if len(row) > 3 else bool(cat == "NON_RECYCLABLE" and rule and rule["bin"] == "special care")
                db.add(Disposal(user_id=user.id, category=cat, item_name=item, rule_id=rule["id"] if rule else None,
                                bin=(rule or generic)["bin"], special_care=sc, created_at=when)); n_d += 1
        if "feedback" in tables:
            for ts, pred, correct, path in src.execute("SELECT ts, predicted, correct, path FROM feedback ORDER BY id"):
                when = datetime.fromtimestamp(ts, timezone.utc)
                if db.scalar(select(Feedback.id).where(Feedback.user_id == user.id, Feedback.image_path == path, Feedback.created_at == when)) is not None:
                    skipped += 1; continue
                db.add(Feedback(scan_id=None, user_id=user.id, predicted_category=pred, correct_category=correct, image_path=path, created_at=when)); n_f += 1
        db.commit()
    print(f"migrated {n_d} disposals and {n_f} feedback rows ({skipped} already present, skipped). Legacy file left untouched: {legacy}")
    return {"disposals": n_d, "feedback": n_f, "skipped": skipped}


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--legacy", default=str(config.BACKEND / "metrics.db"))
    main(Path(ap.parse_args().legacy))
