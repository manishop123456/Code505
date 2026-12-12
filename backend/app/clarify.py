"""Short clarification dialogue (max 2 questions) for scans the model is unsure about.
The flow, chips and final decision are deterministic and rule-based, so it behaves the same with or without an LLM;
a provider may only re-phrase the question text (see agent.GeminiProvider.phrase). The final answer always comes from rules JSON."""
from . import rules

MAX_Q = 2
CHIPS_FIRST = {
    "ORGANIC|RECYCLABLE": ["Food or plant waste", "Paper / cardboard", "Plastic bottle / container", "Glass or metal", "Something else"],
    "RECYCLABLE|NON_RECYCLABLE": ["Paper / cardboard", "Plastic bottle / container", "Chips packet / wrapper", "Plastic bag / film", "Battery or electronic"],
    "ORGANIC|NON_RECYCLABLE": ["Food or plant waste", "Chips packet / wrapper", "Used tissue / napkin", "Sanitary pad / diaper", "Battery or electronic"],
}
# chip -> ("rule", rule_id) final | ("ask", key) follow-up question
FIRST = {
    "food or plant waste": ("rule", "food_waste"), "plastic bottle / container": ("rule", "plastic_bottle"),
    "chips packet / wrapper": ("rule", "multilayer_packaging"), "plastic bag / film": ("rule", "plastic_bag"),
    "used tissue / napkin": ("rule", "tissue_napkin"), "sanitary pad / diaper": ("rule", "sanitary_diaper"),
    "paper / cardboard": ("ask", "paper"), "glass or metal": ("ask", "glass_metal"),
    "battery or electronic": ("ask", "battery_or_ewaste"), "something else": ("ask", "free"),
}
FOLLOW = {
    "paper": ("Is it clean and dry, or greasy / food-stained?", ["Clean & dry", "Greasy / food-stained"],
              {"clean & dry": "paper", "greasy / food-stained": "generic_non_recyclable"}),
    "glass_metal": ("Which one is it?", ["Glass bottle / jar", "Metal can / tin", "Broken glass"],
                    {"glass bottle / jar": "glass_bottle", "metal can / tin": "metal_can", "broken glass": "broken_glass"}),
    "battery_or_ewaste": ("Is it a loose battery, or an electronic item?", ["Battery", "Phone / charger / electronics"],
                          {"battery": "battery", "phone / charger / electronics": "ewaste"}),
    "free": ("Tell me what it is in a few words (e.g. 'tea bag', 'cigarette butt').", [], {}),
}
QUESTION1 = "I'm not sure what this is from the photo. What best describes it?"
GREASY_NOTE = " (Food-stained paper is treated as a reject here because it can't be recycled; this is general practice, not a quoted BMC rule.)"


def pair_key(scan):
    cats = [t["category"] for t in scan.get("top3", [])[:2]] or [scan["category"]]
    for k in CHIPS_FIRST:
        if set(k.split("|")) == set(cats): return k
    return "RECYCLABLE|NON_RECYCLABLE" if "NON_RECYCLABLE" in cats else "ORGANIC|RECYCLABLE"


def new_state(): return {"asked": 0, "stage": "first", "resolved": False}


def _final(rule_id, scan, note=""):
    r = rules.get_disposal_rules(rule_id)
    if not r.get("found"): return None
    return {"resolved": True, "final_category": r["category"], "rule": r, "note": note}


def step(state, scan, message):
    """Advance the dialogue. Returns dict(text, chips, resolved, final_category, rule). Mutates state."""
    m = message.strip().lower()
    key = pair_key(scan)
    # 1) typed free text that names a known item resolves immediately (also answers "Something else")
    is_chip = m in FIRST or any(m in f[2] for f in FOLLOW.values())
    rule, _ = (None, None) if is_chip else rules.find_rule(message)
    if rule is not None and not rule["id"].startswith("generic_"):
        return _done(state, _final(rule["id"], scan))
    # 2) answering a follow-up question
    if state["stage"] in FOLLOW:
        mapping = FOLLOW[state["stage"]][2]
        if m in mapping:
            f = _final(mapping[m], scan, GREASY_NOTE if mapping[m] == "generic_non_recyclable" else "")
            return _done(state, f)
    # 3) answering the first question with a chip
    elif state["stage"] == "first" and m in FIRST:
        kind, val = FIRST[m]
        if kind == "rule": return _done(state, _final(val, scan))
        return _ask(state, val)
    # 4) nothing understood
    if state["asked"] >= MAX_Q:  # question budget used: fall back to the model's own category, say so
        f = _final(scan["category"], scan); f["fallback"] = True
        return _done(state, f)
    if state["asked"] == 0: return _ask(state, "first")
    state["asked"] += 1  # a retry uses up budget, so gibberish can't loop forever
    return {"text": "Sorry, I didn't catch that. " + _q_text(state), "chips": _q_chips(state, key, scan), "resolved": False, "final_category": None, "rule": None}


def _ask(state, stage):
    state["stage"] = stage; state["asked"] += 1
    return {"text": _q_text(state), "chips": _q_chips(state, None, None), "resolved": False, "final_category": None, "rule": None}


def _q_text(state): return QUESTION1 if state["stage"] == "first" else FOLLOW[state["stage"]][0]


def _q_chips(state, key, scan):
    if state["stage"] == "first": return CHIPS_FIRST[key or "RECYCLABLE|NON_RECYCLABLE"]
    return FOLLOW[state["stage"]][1]


def _done(state, f):
    state["resolved"] = True
    if f is None:
        return {"text": "I don't have a rule for that, so I won't guess. Please check with BMC.", "chips": [], "resolved": True, "final_category": None, "rule": None}
    r = f["rule"]
    txt = (f"Got it: {r['item']} goes in the **{r['bin']}** stream ({f['final_category']}). Steps: " + "; ".join(r["prep_steps"]) + ".")
    if f.get("fallback"): txt = "I couldn't pin down the exact item, so I'm going with the model's best guess. " + txt
    txt += f.get("note", "")
    if r["needs_verification"]: txt += " (Note: these details are not yet verified as official BMC rules.)"
    return {"text": txt, "chips": [], "resolved": True, "final_category": f["final_category"], "rule": r}
