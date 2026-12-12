# API reference (backend, FastAPI)

Base URL = `NEXT_PUBLIC_API_URL` (default `http://localhost:8000`). CORS is open. All JSON unless noted.
This file is the source of truth: where it differs from the shared brief, follow this file.
Features that need Gemini or Grad-CAM are **absent / null / flag-false** when unavailable; clients should hide them.

## GET /health
```json
{ "ok": true, "model": "model.torchscript.pt", "is_dummy_model": false, "llm_provider": "offline|gemini",
  "confidence_threshold": 0.6, "nonrec_threshold": 0.85, "gemini_enabled": false, "explain_enabled": false }
```

## POST /predict  (multipart, field `file` = image)
```json
{ "scan_id": "a1b2c3d4e5f6", "category": "ORGANIC|RECYCLABLE|NON_RECYCLABLE", "fine_class": null,
  "confidence": 0.93, "top3": [{"category": "...", "confidence": 0.93}],
  "needs_clarification": false, "model": "model.torchscript.pt", "is_dummy_model": false,
  "item_name": null, "reuse_idea": null, "rules": { "...rule lookup result, see /rules?item=..." } }
```
- `needs_clarification` is true if confidence < `confidence_threshold`, or the prediction is NON_RECYCLABLE with probability < `nonrec_threshold`. Then `rules` is null; open the clarification dialogue via /chat.
- `item_name` / `reuse_idea` are strings only when Gemini is enabled and answered (otherwise null; also null if the Gemini call fails). The classifier's `category` is always final: Gemini only names the item and offers one short reduce/reuse **suggestion** (label it as a suggestion in the UI; null for batteries, medicines, chemicals, electronics, sanitary and sharp items). The Gemini call was unit-tested with fakes only; it has **not** been run against the live API (no key in this environment).
- 400 `{detail}` if the file is not a readable image. Scans are kept in memory (last 200; images last 50).

## POST /chat
Request: `{ "message": str, "scan_id": str|null, "session_id": str|null, "lang": "en"|"hi"|"mr" }`
```json
{ "reply": "...", "session_id": "…", "chips": ["tap reply", "…"], "resolved": false,
  "final_category": null, "rule": null, "tools_used": ["get_disposal_rules"], "provider": "offline|gemini" }
```
- `session_id` is generated if omitted; send it back on later turns.
- **Clarification flow:** if `scan_id` refers to a scan with `needs_clarification: true`, the first messages run a deterministic dialogue (at most 2 questions, plus one retry on unrecognised input).
  Each reply carries `chips` (suggested answers; send the chip text as `message`). Typing a known item name ("it's a battery") also resolves it.
  When done: `resolved: true`, `final_category` and `rule` (same object as in /rules lookups) are set, `chips` is `[]`. If the answers did not identify the item the reply says it is falling back to the model's best guess.
  After `resolved`, further messages go to the normal agent. Log the result with /log (`category = final_category`, `rule_id = rule.item`).
- Outside clarification, `chips` is the 3 starter suggestions on the first message of a session, else `[]`.
- `lang`: honoured only by the Gemini provider (replies re-worded in Hindi/Marathi; bins/steps unchanged). The offline provider always answers in English.
- The agent answers only from the rules JSON; with no matching rule it says so.

## POST /log
Request (all optional except that a category must be known): `{ "category": "ORGANIC|RECYCLABLE|NON_RECYCLABLE"|null, "scan_id": str|null, "item_name": str|null, "rule_id": str|null, "item": str|null }`
- `category` defaults to the scan's resolved category (after clarification) or predicted category. `item_name` (or legacy `item`) defaults to the rule's display name when `rule_id` is given (rule id or display name both work), else the category.
- Response: `{ "ok": true, "item": "...", "category": "...", "special_care": false, "metrics": { ...same as GET /metrics } }`. 400 if no category can be determined or it is invalid.
- `special_care` is true when the category is NON_RECYCLABLE and the item matches a rule in the "special care" stream.

## POST /feedback
Request: `{ "scan_id": str, "correct_category": "ORGANIC|RECYCLABLE|NON_RECYCLABLE" }` (case-insensitive)
Response: `{ "ok": true, "feedback_count": 7 }`. The original image (re-encoded as JPEG, EXIF dropped) is saved to `data/feedback/<CATEGORY>/<scan_id>.jpg` (git-ignored) and a row is added to the SQLite `feedback` table.
400 for a bad category; 404 if the scan expired from the in-memory cache (only the last 50 images are kept). These images are **not used for training automatically**.

## GET /explain/{scan_id}   (Grad-CAM heatmap)
Returns `image/png` (448x448): the photo's centre crop (the part the model sees) with a Grad-CAM heatmap (red = regions that most raised the predicted class's score) blended over it. Computed on demand for the predicted class, last conv block of MobileNetV3.
Errors are JSON `{ "detail": "..." }`: 503 when `/health.explain_enabled` is false (dummy model or Grad-CAM could not load), 404 unknown/expired `scan_id`, 500 if the heatmap fails. Clients should hide the feature when `explain_enabled` is false.
Weights: `model/exported/best.pt` if present, otherwise the state dict inside the served TorchScript file (identical weights).

## GET /metrics
```json
{ "totals": {"ORGANIC": 0, "RECYCLABLE": 0, "NON_RECYCLABLE": 0}, "total_items": 0,
  "counts": {"organic": 0, "recyclable": 0, "non_recyclable": 0}, "total": 0,
  "diversion_rate": 0.0, "co2_saved_kg_estimate": 0.0, "co2_saved_kg": 0.0, "co2_is_estimate": true, "co2_note": "...",
  "feedback_count": 0, "special_care_authorised_channel": 0, "plain_non_recyclable": 0, "special_care_caption": "...",
  "recent": [{"ts": 0, "item": "...", "category": "..."}] }
```
`totals`/`total_items`/`co2_saved_kg_estimate` and `counts`/`total`/`co2_saved_kg` are the same numbers under two names. `diversion_rate = (recyclable + organic) / total` (0 when empty).
**CO2 is always an estimate** (placeholder, unverified factors in `backend/config/emission_factors.json`). The special-care tag does not change `diversion_rate`.

## GET /rules
- `GET /rules` → `{ "city": "Mumbai", "framework": "...", "count": 29, "rules": [Rule, ...] }`
- `GET /rules?item=battery[&city=Mumbai]` → a lookup result:
```json
{ "found": true, "match": "exact|category|item", "city": "Mumbai", "item": "Batteries (cells)", "category": "NON_RECYCLABLE",
  "bin": "special care", "prep_steps": ["..."], "do": ["..."], "dont": ["..."], "source": "...", "bin_source": "...",
  "needs_verification": true, "verification_notes": "..." }
```
  or `{ "found": false, "message": "..." }` (also for a city other than Mumbai/BMC).
- **Rule object** (list form): `{ id, item, category, bin, aliases[], prep_steps[], do[], dont[], source, bin_source, needs_verification, verification_notes }`.
- `bin` ∈ `wet | dry | sanitary | special care` (SWM Rules 2026 four streams; 2016 rules were superseded 1 April 2026). Rules with `needs_verification: true` are not confirmed official BMC rules and must be shown as "unverified".
