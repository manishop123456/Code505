"""Metrics, users, history and ranks, all computed from the database (SQLAlchemy). Seeded rows (is_seed) are excluded
unless INCLUDE_SEED_IN_METRICS is set (dev only), so fake data can never reach /metrics or /stats/global."""
import json, re
from datetime import datetime, timedelta, timezone
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from . import config, rules
from .models import Disposal, Feedback, Scan, User

FACTORS = json.loads(config.FACTORS_PATH.read_text(encoding="utf-8"))
SPECIAL_CAPTION = ("Special-care items (e-waste, batteries, medicines) are counted in NON_RECYCLABLE but are handled via an authorised "
                   "channel, not plain landfill-bound trash. Diversion rate is unchanged by this tag.")
ANON = "anonymous"
_DEVICE_RE = re.compile(r"^[A-Za-z0-9_.:-]{8,64}$")


def valid_device_id(d: str) -> bool: return bool(_DEVICE_RE.match(d)) or d == ANON


def get_user(db, device_id: str | None) -> User:
    device_id = device_id or ANON
    u = db.scalar(select(User).where(User.device_id == device_id))
    if u is None:
        u = User(device_id=device_id)
        db.add(u)
        try: db.commit()
        except IntegrityError:  # concurrent first request from the same device
            db.rollback(); u = db.scalar(select(User).where(User.device_id == device_id))
    return u


def _not_seed(col): return True if config.INCLUDE_SEED else col.is_(False)


def log_disposal(db, user: User, item: str | None, category: str, rule_id: str | None = None, scan_id=None) -> dict:
    category = (category or "").strip().upper().replace("-", "_").replace(" ", "_")
    if category not in config.CLASSES:
        return {"ok": False, "error": f"category must be one of {config.CLASSES}"}
    rule, _ = rules.find_rule(rule_id) if rule_id else rules.find_rule(item or "")
    generic, _ = rules.find_rule(category)
    # Additive tag: NON_RECYCLABLE items in the "special care" stream (e-waste, batteries, medicines...) are handled via an authorised
    # channel. Category counts and the diversion formula are unchanged.
    special = bool(category == "NON_RECYCLABLE" and rule is not None and rule["bin"] == "special care")
    d = Disposal(user_id=user.id, scan_id=scan_id, category=category, item_name=(item or "").strip()[:100] or None,
                 rule_id=rule["id"] if rule else None, bin=(rule or generic)["bin"], special_care=special)
    db.add(d); db.commit()
    return {"ok": True, "item": d.item_name, "category": category, "special_care": special}


def _counts(db, user_id=None) -> dict:
    q = select(Disposal.category, func.count()).where(_not_seed(Disposal.is_seed)).group_by(Disposal.category)
    if user_id is not None: q = q.where(Disposal.user_id == user_id)
    got = dict(db.execute(q).all())
    return {k: got.get(k, 0) for k in config.CLASSES}


def _feedback_count(db) -> int:
    return db.scalar(select(func.count()).select_from(Feedback).where(_not_seed(Feedback.is_seed))) or 0


def get_metrics(db, user_id=None, recent: int = 10) -> dict:
    per = _counts(db, user_id)
    total = sum(per.values())
    div = (per["RECYCLABLE"] + per["ORGANIC"]) / total if total else 0.0
    co2 = sum(per[k] * FACTORS["avg_item_mass_kg"][k] * FACTORS["co2e_avoided_kg_per_kg"][k] for k in per)
    sq = select(func.count()).select_from(Disposal).where(_not_seed(Disposal.is_seed), Disposal.special_care.is_(True))
    if user_id is not None: sq = sq.where(Disposal.user_id == user_id)
    special = db.scalar(sq) or 0
    rq = select(Disposal).where(_not_seed(Disposal.is_seed)).order_by(Disposal.created_at.desc()).limit(recent)
    if user_id is not None: rq = rq.where(Disposal.user_id == user_id)
    return {"totals": per, "total_items": total, "diversion_rate": round(div, 4),
            "co2_saved_kg_estimate": round(co2, 3), "co2_is_estimate": True,
            # contract aliases (docs/api.md): same numbers under the names the frontend brief uses
            "counts": {k.lower(): v for k, v in per.items()}, "total": total, "co2_saved_kg": round(co2, 3),
            "co2_note": FACTORS["_label"],
            "feedback_count": _feedback_count(db),
            "special_care_authorised_channel": special, "plain_non_recyclable": per["NON_RECYCLABLE"] - special,
            "special_care_caption": SPECIAL_CAPTION,
            "recent": [{"ts": _utc(d.created_at).timestamp(), "item": d.item_name, "category": d.category} for d in db.scalars(rq)]}


def global_stats(db) -> dict:
    per = _counts(db)
    total = sum(per.values())
    scans = db.scalar(select(func.count()).select_from(Scan).where(_not_seed(Scan.is_seed))) or 0
    return {"total_scans": scans, "total_disposals": total,
            "diversion_rate": round((per["RECYCLABLE"] + per["ORGANIC"]) / total, 4) if total else 0.0,
            "feedback_count": _feedback_count(db), "counts": {k.lower(): v for k, v in per.items()}}


def _utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def rank_for(n: int) -> str: return "ROOKIE" if n < 5 else "OPERATIVE" if n < 20 else "GUARDIAN"


def streak_days(dates: set, today=None) -> int:
    """Consecutive UTC days with at least one disposal, counted back from today (or from yesterday if nothing was logged yet today)."""
    today = today or datetime.now(timezone.utc).date()
    day = today if today in dates else today - timedelta(days=1)
    n = 0
    while day in dates: n += 1; day -= timedelta(days=1)
    return n


def me(db, user: User) -> dict:
    rows = db.scalars(select(Disposal.created_at).where(Disposal.user_id == user.id, _not_seed(Disposal.is_seed))).all()
    n = len(rows)
    return {"device_id": user.device_id, "items_logged": n, "streak_days": streak_days({_utc(r).date() for r in rows}), "rank": rank_for(n)}


def history(db, user: User, limit: int = 20) -> dict:
    sc = db.scalars(select(Scan).where(Scan.user_id == user.id, _not_seed(Scan.is_seed)).order_by(Scan.created_at.desc()).limit(limit)).all()
    ds = db.scalars(select(Disposal).where(Disposal.user_id == user.id, _not_seed(Disposal.is_seed)).order_by(Disposal.created_at.desc()).limit(limit)).all()
    return {"scans": [{"scan_id": str(s.id), "category": s.category, "confidence": s.confidence, "needs_clarification": s.needs_clarification,
                       "item_name": s.item_name, "resolved_category": s.resolved_category, "created_at": _utc(s.created_at).isoformat()} for s in sc],
            "disposals": [{"id": str(d.id), "scan_id": str(d.scan_id) if d.scan_id else None, "category": d.category, "item_name": d.item_name,
                           "rule_id": d.rule_id, "bin": d.bin, "special_care": d.special_care, "created_at": _utc(d.created_at).isoformat()} for d in ds]}
