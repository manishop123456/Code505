"""LOCAL TESTING ONLY. Inserts fake scans and disposals flagged is_seed=true. Those rows are excluded from /metrics, /stats/global,
/me and /history unless INCLUDE_SEED_IN_METRICS=true is set, so fake data cannot appear in the real demo. Remove them with --clear.
Usage: backend/.venv/Scripts/python scripts/seed_dev.py [--n 30] [--clear]"""
import _common  # noqa: F401
import argparse, random
from datetime import datetime, timedelta, timezone
from sqlalchemy import delete
from app import config, db as dbm, metrics
from app.models import Disposal, Feedback, Scan


def main(n=30, clear=False, allow_non_sqlite=False):
    if not config.DATABASE_URL.startswith("sqlite") and not allow_non_sqlite:
        raise SystemExit("Refusing to seed a non-SQLite database (it may be the real one). Pass --allow-non-sqlite if you are sure.")
    dbm.upgrade_head()
    with dbm.session() as db:
        if clear:
            for m in (Feedback, Disposal, Scan): db.execute(delete(m).where(m.is_seed.is_(True)))
            db.commit(); print("seed rows removed"); return 0
        user = metrics.get_user(db, "seed-device-0001"); rnd = random.Random(7)
        items = [("plastic bottle", "RECYCLABLE"), ("banana peel", "ORGANIC"), ("chips packet", "NON_RECYCLABLE"), ("newspaper", "RECYCLABLE")]
        for i in range(n):
            item, cat = rnd.choice(items); when = datetime.now(timezone.utc) - timedelta(days=rnd.randint(0, 6))
            sc = Scan(user_id=user.id, category=cat, confidence=0.9, top3=[{"category": cat, "confidence": 0.9}], needs_clarification=False,
                      threshold_applied=False, item_name=item, model_version="seed", is_seed=True, created_at=when)
            db.add(sc); db.flush()
            db.add(Disposal(user_id=user.id, scan_id=sc.id, category=cat, item_name=item, bin="dry", special_care=False, is_seed=True, created_at=when))
        db.commit(); print(f"seeded {n} scans + disposals (is_seed=true; hidden from metrics by default)")
    return n


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--n", type=int, default=30); ap.add_argument("--clear", action="store_true")
    ap.add_argument("--allow-non-sqlite", action="store_true"); a = ap.parse_args()
    main(a.n, a.clear, a.allow_non_sqlite)
