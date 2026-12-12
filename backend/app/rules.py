import json, re
from . import config

_DATA = json.loads(config.RULES_PATH.read_text(encoding="utf-8"))
RULES = _DATA["rules"]
FRAMEWORK = _DATA["framework"]
GENERIC = {"ORGANIC": "generic_organic", "RECYCLABLE": "generic_recyclable", "NON_RECYCLABLE": "generic_non_recyclable"}


def _norm(s): return re.sub(r"[^a-z0-9 ]+", " ", s.lower()).strip()


def find_rule(item: str):
    """Return (rule, how) for a free-text item or a category name; (None, None) if nothing matches."""
    q = _norm(item)
    if not q: return None, None
    for r in RULES:  # exact rule id or exact display name (also covers the generic per-category rules)
        if item.strip().lower() in (r["id"], r["item"].lower()):
            return r, "exact"
    up = item.strip().upper().replace("-", "_").replace(" ", "_")
    if up in GENERIC:
        return next(r for r in RULES if r["id"] == GENERIC[up]), "category"
    best, best_len = None, 0
    for r in RULES:
        if r["id"].startswith("generic_"): continue
        for name in [r["item"]] + r["aliases"]:
            n = _norm(name)
            if not n: continue
            if re.search(rf"\b{re.escape(n)}s?\b", q) or n == q:
                if len(n) > best_len: best, best_len = r, len(n)
    return (best, "item") if best else (None, None)


def get_disposal_rules(item: str, city: str = "Mumbai") -> dict:
    if _norm(city) not in ("mumbai", "bmc", ""):
        return {"found": False, "message": f"I only have rules for Mumbai (BMC), not {city}."}
    r, how = find_rule(item)
    if not r:
        return {"found": False, "message": f"No rule for '{item}' in the Mumbai knowledge base. I won't guess; please check with BMC."}
    return {"found": True, "match": how, "city": "Mumbai", "item": r["item"], "category": r["category"], "bin": r["bin"],
            "prep_steps": r["prep_steps"], "do": r["do"], "dont": r["dont"], "source": r["source"], "bin_source": r["bin_source"],
            "needs_verification": r["needs_verification"], "verification_notes": r["verification_notes"] if r["needs_verification"] else ""}
