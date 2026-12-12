"""Wipe disposals, scans, chat sessions/messages and feedback so the live demo starts from zero (users are kept).
Asks you to type RESET first (or pass --yes). Always makes a backup first: a timestamped copy of the SQLite file, or a JSON dump of every
table for other databases. Stored images are MOVED into the backup folder, not deleted.
Usage: backend/.venv/Scripts/python scripts/reset_demo.py [--yes]"""
import _common  # noqa: F401
import argparse, json, shutil, sys, time
from datetime import datetime
from pathlib import Path
from sqlalchemy import delete, select
from app import config, db as dbm, store
from app.models import Base, ChatMessage, ChatSession, Disposal, Feedback, Scan


def _jsonable(v):
    return v.isoformat() if isinstance(v, datetime) else str(v) if hasattr(v, "hex") else v


def main(yes: bool = False) -> Path | None:
    dbm.upgrade_head()
    print("Database:", config.DATABASE_URL.split("@")[-1])
    if not yes and input("This wipes disposals, scans, chats and feedback. Type RESET to continue: ").strip() != "RESET":
        print("Cancelled; nothing changed."); return None
    stamp = time.strftime("%Y%m%d-%H%M%S"); bdir = config.BACKEND / "data" / "backups" / stamp; bdir.mkdir(parents=True, exist_ok=True)
    if config.DATABASE_URL.startswith("sqlite:///"):
        src = Path(config.DATABASE_URL[len("sqlite:///"):]); shutil.copy2(src, bdir / src.name)
    else:  # no file to copy: dump every table as JSON
        with dbm.engine.connect() as c:
            dump = {t.name: [{k: _jsonable(v) for k, v in r._mapping.items()} for r in c.execute(select(t))] for t in Base.metadata.sorted_tables}
        (bdir / "dump.json").write_text(json.dumps(dump, default=str))
    with dbm.session() as db:
        moved = 0
        for s in db.scalars(select(Scan).where(Scan.image_path.is_not(None))):   # move stored images into the backup instead of deleting
            f = store.resolve(s.image_path)
            if f and f.exists(): (bdir / "images").mkdir(exist_ok=True); shutil.move(str(f), bdir / "images" / f.name); moved += 1
        for fb in db.scalars(select(Feedback).where(Feedback.image_path.is_not(None))):
            f = store.resolve(fb.image_path)
            if f and f.exists(): (bdir / "feedback").mkdir(exist_ok=True); shutil.move(str(f), bdir / "feedback" / f"{fb.correct_category}_{f.name}"); moved += 1
        for m in (ChatMessage, ChatSession, Disposal, Feedback, Scan):  # children before parents
            db.execute(delete(m))
        db.commit()
    print(f"Reset done. Backup (DB + {moved} images): {bdir}")
    return bdir


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--yes", action="store_true", help="skip the confirmation prompt")
    main(ap.parse_args().yes)
