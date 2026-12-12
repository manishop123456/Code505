# Handoff to the frontend branch (written by the backend track; nothing here touches `frontend/`)

The API is documented exactly in [api.md](api.md). Where it differs from the shared brief, follow api.md. Differences worth knowing:
- `GET /rules` without `?item=` returns `{city, framework, count, rules: [...]}` (an object, not a bare list). With `?item=` it is a single lookup.
- `GET /metrics` keeps its original names (`totals`, `total_items`, `co2_saved_kg_estimate`) and also returns the brief's names (`counts`, `total`, `co2_saved_kg`), plus `feedback_count`.
- `/chat` returns `session_id`, `chips`, `resolved`, `final_category`, `rule`; the clarification flow is deterministic (max 2 questions) and works with no Gemini key. Reply language (`lang`) only works with Gemini; the offline provider is English only.
- `/predict`: `item_name` and `reuse_idea` are null unless Gemini is enabled. Gemini was smoke-tested live (4 calls, see `docs/gemini_check.md`); item names are the model's guess and the reuse idea is a suggestion, so label them as such.
- `/explain/{scan_id}` works with the real model (`/health.explain_enabled`). `/feedback` needs the scan to still be in the in-memory cache (last 50 images).

## What changed for the frontend (database release)
- **Send `X-Device-Id`** on every request: a random UUID created once and kept in localStorage. Without it everyone shares one `anonymous` user.
- **`GET /me`** gives `rank`, `streak_days` and `items_logged` from the server; use it instead of the localStorage rank/streak.
- **`GET /stats/global`** gives live numbers for the landing page (`total_scans`, `total_disposals`, `diversion_rate`, `feedback_count`, `counts`).
- **`GET /history?limit=20`** lists the caller's recent scans and disposals.
- **`GET /metrics?scope=me`** is the caller's own impact; the default is global.
- `/chat` and `/explain` and `/feedback` now survive a backend restart. `session_id` and `scan_id` are UUID strings; send back the `session_id` you were given (an unknown or another device's id starts a new session).
- Errors are `{detail, request_id}`; 413 (image too big, 8 MB), 415 (not an image; HEIC from iPhones is not decodable, ask for JPEG or convert client-side), 429 (rate limit) need friendly messages.
- Details: [api.md](api.md).

## Model card data (real numbers)
- File: [model_card_data.json](model_card_data.json) (generated from `docs/eval.md` and `data/splits/report.json`). Copy it to `frontend/content/model-card.json`, or import the numbers from it.
- It contains per-class precision/recall/F1/support, macro-F1 0.831, accuracy 0.906 on the 2,617-image test split, a second block "with clarification thresholds" (auto-classified items only, so not directly comparable), split counts, and the honest caveats (NON_RECYCLABLE smallest set and lowest precision; validation-vs-test gap not investigated; own-photo evaluation not run).
- Do not show any other accuracy figure.

## Confusion matrix image
- Source: [confusion_matrix.png](confusion_matrix.png). Copy to `frontend/public/eval/confusion_matrix.png`.
- Note it is the matrix for the plain model (no clarification threshold); the thresholded matrix is in `docs/eval.md` as a table.

## Running the real backend
`cd backend && .venv/Scripts/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000` (after `pip install -r requirements.txt` plus torch/torchvision CPU). `model/exported/model.torchscript.pt` is committed, so `/health.is_dummy_model` is false. Set `GEMINI_API_KEY` in `backend/.env` to enable Gemini features.

## Still on the frontend side from earlier
See `docs/branch_notes.md` (AppShell still says "SWM Rules 2016"; `bin` values are now wet / dry / sanitary / special care).
