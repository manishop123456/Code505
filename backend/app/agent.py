"""Sustainability assistant. Provider-swappable: GeminiProvider (tool calling) or OfflineProvider (no LLM, keyword routing).
The agent may answer disposal questions ONLY from get_disposal_rules output."""
import json
from . import config, metrics, rules

SYSTEM = """You are a waste-sorting assistant for Mumbai, India (BMC / Solid Waste Management Rules 2026, in force 1 April 2026, which superseded the 2016 rules; four streams: wet, dry, sanitary, special care).
STRICT RULES:
- For ANY disposal question you MUST call get_disposal_rules and answer ONLY from what it returns.
- If it returns found=false, say you don't have a rule for that item and suggest checking with BMC. Never guess or invent rules, bins, colours, collection points or phone numbers.
- If a rule has needs_verification=true, say plainly that this detail is not yet verified as an official BMC rule.
- If the last scan has needs_clarification=true or low confidence, ask the user what the item is before advising.
- When the user says they disposed of / threw away something, call log_disposal. Use get_metrics for questions about stats.
- Be brief and practical. Mention the bin/stream (wet / dry / sanitary / special care) and prep steps."""

TOOL_SPECS = [
    {"name": "classify_image", "description": "Get the classifier result for an uploaded scan.",
     "parameters": {"type": "object", "properties": {"scan_id": {"type": "string"}}, "required": ["scan_id"]}},
    {"name": "get_disposal_rules", "description": "Look up Mumbai disposal rules for an item (or category ORGANIC/RECYCLABLE/NON_RECYCLABLE).",
     "parameters": {"type": "object", "properties": {"item": {"type": "string"}, "city": {"type": "string"}}, "required": ["item"]}},
    {"name": "log_disposal", "description": "Record that the user disposed of an item.",
     "parameters": {"type": "object", "properties": {"item": {"type": "string"}, "category": {"type": "string", "enum": config.CLASSES}}, "required": ["item", "category"]}},
    {"name": "get_metrics", "description": "Get diversion metrics (counts, diversion rate, estimated CO2 saved).",
     "parameters": {"type": "object", "properties": {}}},
]


class Tools:
    """Tool implementations. scans: dict or callable(scan_id)->scan dict|None; db/user: needed for log_disposal and get_metrics."""
    def __init__(self, scans, db=None, user=None):
        self.scans, self.db, self.user = scans, db, user
    def classify_image(self, scan_id: str):
        s = self.scans(scan_id) if callable(self.scans) else self.scans.get(scan_id)
        return s if s else {"error": "unknown scan_id"}
    def get_disposal_rules(self, item: str, city: str = "Mumbai"): return rules.get_disposal_rules(item, city)
    def log_disposal(self, item: str, category: str):
        if self.db is None: return {"ok": False, "error": "logging unavailable"}
        return metrics.log_disposal(self.db, self.user, item, category)
    def get_metrics(self):
        if self.db is None: return {"error": "metrics unavailable"}
        return metrics.get_metrics(self.db)
    def call(self, name, args):
        if name not in {t["name"] for t in TOOL_SPECS}: return {"error": f"unknown tool {name}"}
        try: return getattr(self, name)(**(args or {}))
        except TypeError as e: return {"error": str(e)}


def _ctx(scan):
    if not scan: return "No item has been scanned yet."
    return (f"Last scan: scan_id={scan['scan_id']}, model category={scan['category']}, confidence={scan['confidence']}, "
            f"needs_clarification={scan['needs_clarification']}. The model only knows 3 categories, not the exact item.")


class GeminiProvider:
    name = "gemini"
    def __init__(self):
        from google import genai
        self.genai, self.client = genai, genai.Client(api_key=config.GEMINI_API_KEY)

    def describe(self, image_bytes, category):
        """Name the item and suggest a reuse idea from the photo. The classifier's category is never changed by this."""
        try:
            import io
            from PIL import Image
            from google.genai import types
            mime = Image.MIME.get(Image.open(io.BytesIO(image_bytes)).format, "image/jpeg")
            r = self.client.models.generate_content(model=config.GEMINI_MODEL, contents=[
                types.Part.from_bytes(data=image_bytes, mime_type=mime), DESCRIBE_PROMPT.format(cat=category)])
            return parse_describe(r.text or "")
        except Exception:
            return {"item_name": None, "reuse_idea": None}

    def phrase(self, text, lang="en", resolved=False):
        """Re-word a rule-derived reply in the user's language; facts, bins and steps must not change. Falls back to the template."""
        if lang == "en" and not resolved: return text
        try:
            names = {"en": "English", "hi": "Hindi", "mr": "Marathi"}
            r = self.client.models.generate_content(model=config.GEMINI_MODEL, contents=(
                f"Rewrite the following message in {names.get(lang, 'English')}. Keep every fact, bin name, step and the **bold** markers exactly; "
                f"add nothing. Output only the message.\n\n{text}"))
            return (r.text or "").strip() or text
        except Exception:
            return text

    def run(self, history, message, scan, tools: Tools, max_steps=5, lang="en"):
        from google.genai import types
        decl = [types.FunctionDeclaration(name=t["name"], description=t["description"], parameters=t["parameters"]) for t in TOOL_SPECS]
        langname = {"hi": "Hindi", "mr": "Marathi"}.get(lang)
        lang_rule = f"\nReply in {langname}; keep facts, bin names and steps exactly as the rules give them." if langname else ""
        cfg = types.GenerateContentConfig(system_instruction=SYSTEM + "\n" + _ctx(scan) + lang_rule, tools=[types.Tool(function_declarations=decl)])
        contents = [types.Content(role=h["role"], parts=[types.Part(text=h["text"])]) for h in history]
        contents.append(types.Content(role="user", parts=[types.Part(text=message)]))
        used = []
        for _ in range(max_steps):
            resp = self.client.models.generate_content(model=config.GEMINI_MODEL, contents=contents, config=cfg)
            parts = resp.candidates[0].content.parts or []
            calls = [p.function_call for p in parts if p.function_call]
            if not calls:
                return "".join(p.text or "" for p in parts).strip() or "Sorry, I couldn't produce an answer.", used
            contents.append(resp.candidates[0].content)
            resp_parts = []
            for fc in calls:
                result = tools.call(fc.name, dict(fc.args or {})); used.append(fc.name)
                resp_parts.append(types.Part.from_function_response(name=fc.name, response={"result": result}))
            contents.append(types.Content(role="user", parts=resp_parts))
        return "Sorry, I got stuck. Please rephrase.", used


DESCRIBE_PROMPT = ("Look at this waste item photo. The category {cat} was decided by a separate classifier and is FINAL; do not change or question it. "
    "Reply with ONLY compact JSON: {{\"item_name\": <2-5 word common name of the item, lowercase, or null if unclear>, "
    "\"reuse_idea\": <one short sentence suggesting a way to reduce or reuse this item, or null>}}. "
    "Use null for reuse_idea if the item is a battery, medicine, chemical, electronic, sanitary or sharp item. Do not invent facts about rules or bins.")


def parse_describe(text):
    """Tolerant parse of the model's JSON reply -> {"item_name", "reuse_idea"} with safe lengths (or Nones)."""
    try:
        s = text.strip()
        if s.startswith("```"): s = s.strip("`").removeprefix("json").strip()
        d = json.loads(s[s.index("{"): s.rindex("}") + 1])
    except Exception:
        return {"item_name": None, "reuse_idea": None}
    clean = lambda v, n: (v.strip()[:n] or None) if isinstance(v, str) else None
    return {"item_name": clean(d.get("item_name"), 60), "reuse_idea": clean(d.get("reuse_idea"), 200)}


class OfflineProvider:
    """No-LLM fallback so the demo works without an API key. Keyword routing over the same tools."""
    name = "offline"
    def phrase(self, text, lang="en", resolved=False):
        return text  # offline replies are English only

    def describe(self, image_bytes, category):
        return {"item_name": None, "reuse_idea": None}  # needs Gemini

    def run(self, history, message, scan, tools: Tools, max_steps=5, lang="en"):
        m, used = message.lower(), []
        if any(w in m for w in ("how much", "diversion", "co2", "impact", "stats", "metrics", "how many")):
            r = tools.get_metrics(); used.append("get_metrics")
            return (f"So far: {r['total_items']} items logged. Organic {r['totals']['ORGANIC']}, recyclable {r['totals']['RECYCLABLE']}, "
                    f"non-recyclable {r['totals']['NON_RECYCLABLE']}"
                    f"{' (of which ' + str(r['special_care_authorised_channel']) + ' special-care items handled via an authorised channel)' if r['special_care_authorised_channel'] else ''}. Diversion rate {r['diversion_rate']*100:.0f}%. "
                    f"Estimated CO2 saved ~{r['co2_saved_kg_estimate']} kg (estimate, unverified factors)."), used
        rule, _ = rules.find_rule(message)
        if rule is None and scan and not scan["needs_clarification"] and any(w in m for w in ("this", "it", "that", "scanned", "dispose", "bin")):
            rule, _ = rules.find_rule(scan["category"])
        if rule is None:
            if scan and scan["needs_clarification"]:
                return (f"I'm not sure what that item is (confidence {scan['confidence']:.0%}). What is it - e.g. plastic bottle, "
                        "food waste, chips packet? Then I can look up the Mumbai rule."), used
            return "I don't have a rule for that in my Mumbai knowledge base, so I won't guess. Please check with BMC.", used
        r = tools.get_disposal_rules(rule["id"]); used.append("get_disposal_rules")
        if not r.get("found"):
            return "I don't have a rule for that in my Mumbai knowledge base, so I won't guess. Please check with BMC.", used
        txt = f"{r['item']}: put in the **{r['bin']}** bin. Steps: " + "; ".join(r["prep_steps"]) + "."
        if r["dont"]: txt += " Don't: " + "; ".join(r["dont"]) + "."
        if r["needs_verification"]: txt += " (Note: these details are not yet verified as official BMC rules.)"
        if any(w in m for w in ("threw", "disposed", "dumped", "put it in", "binned")):
            tools.log_disposal(r["item"], r["category"]); used.append("log_disposal"); txt += " Logged."
        return txt, used


def get_provider():
    if config.LLM_PROVIDER == "gemini" and config.GEMINI_API_KEY:
        return GeminiProvider()
    return OfflineProvider()
