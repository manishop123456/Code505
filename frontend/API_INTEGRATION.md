# ReChakra AI — FastAPI Backend Integration Guide

This document describes how to connect the standalone Survival Station / ReChakra AI frontend to the FastAPI ML backend, MobileNetV3-Large model, and database.

---

## 1. Single Base URL Configuration

All backend networking is configured in **one file**: `src/api/config.ts`.

```env
# .env
VITE_API_URL="http://localhost:8000"
VITE_STRICT_BACKEND="true"
```

- `VITE_API_URL` sets the FastAPI host (defaults to `http://localhost:8000`).
- `VITE_STRICT_BACKEND="false"` (default) allows the UI to fall back gracefully to the isolated frontend adapter (`src/api/frontendAdapter.ts`) when the FastAPI server is not running.
- Set `VITE_STRICT_BACKEND="true"` during live backend integration to disable frontend fallback adapters completely.

---

## 2. Anonymous Device Identification (`X-Device-Id`)

Every request sent through `src/api/client.ts` automatically attaches:

```http
X-Device-Id: <persistent-uuid-v4>
```

- Generated once via `getDeviceId()` in `src/api/config.ts` and persisted in `localStorage` (`rechakra_device_uuid_v1`).
- Never regenerated per request.
- Make sure FastAPI CORS allows `X-Device-Id` in `allow_headers` (e.g., `allow_headers=["*"]` or `["Content-Type", "X-Device-Id"]`).

---

## 3. Typed API Integration Functions (`src/api/client.ts`)

All 11 integration functions are exported from `src/api/client.ts` with TypeScript types in `src/api/types.ts`:

| # | Function Signature | HTTP Method & Path | Purpose |
| :--- | :--- | :--- | :--- |
| 1 | `getHealth()` | `GET /health` | Checks backend health, `is_dummy_model`, `gemini_enabled`, `explain_enabled`, `db_ok`, `model_version`, thresholds |
| 2 | `predictImage(file, previewUrl?)` | `POST /predict` (`multipart/form-data`, field `file`) | Sends browser-downscaled JPEG (≤ 8 MB) for 3-class prediction (`ORGANIC`, `RECYCLABLE`, `NON-RECYCLABLE`) & `needs_clarification` |
| 3 | `sendChatMessage(message, scanId, sessionId, language)` | `POST /chat` | Sends `{ message, scan_id, session_id, lang }` (`en` \| `hi` \| `mr`); receives `{ reply, session_id, chips, resolved, final_category, rule, provider }` |
| 4 | `logDisposal(data)` | `POST /log` | Confirms and logs disposal for `{ scan_id, category, material_name }` with duplicate prevention |
| 5 | `submitFeedback(data)` | `POST /feedback` | Submits user category correction `{ scan_id, predicted_category, correct_category, note? }` |
| 6 | `getExplainability(scanId)` | `GET /explain/{scan_id}` | Fetches 448×448 Grad-CAM heatmap (supports raw `image/*` binary response OR JSON `{ heatmap_base64 \| heatmap_url, explanation }`) |
| 7 | `getMetrics()` | `GET /metrics` | Retrieves MobileNetV3-Large evaluation metrics, dataset splits, and data-hygiene audit |
| 8 | `getUserProfile()` | `GET /me` | Returns anonymous station profile (`device_id`, `items_logged`, `streak_days`, `rank`, stream counts, `diversion_rate`) |
| 9 | `getScanHistory(limit = 20)` | `GET /history?limit=20` | Retrieves chronological scan & confirmed disposal history |
| 10 | `getDisposalRules()` | `GET /rules` | Retrieves the 29 Mumbai SWM Rules 2026 disposal rules (`WET`, `DRY`, `SANITARY`, `SPECIAL CARE`) with `needs_verification` flags |
| 11 | `getGlobalStatistics()` | `GET /stats/global` | Retrieves aggregate sustainability counts, diversion rate, and estimated CO₂ savings |

---

## 4. Image Upload Preprocessing & Error Handling

Before `predictImage(file)` is called, `src/dashboard/utils/imageProcessor.ts` automatically:
1. Validates image format (`JPEG`, `PNG`, `WebP`, `HEIC`/`HEIF`).
2. Converts iPhone HEIC images to JPEG where browser decode is supported.
3. Downscales images to a max edge of `1280px` and enforces the **8 MB** upload ceiling.

HTTP error codes handled explicitly in `src/api/client.ts`:
- `413` — Image exceeds 8 MB upload limit.
- `415` — Invalid image format.
- `429` — Rate limit reached.

---

## 5. Separation of Frontend Adapters

- **Live FastAPI client:** `src/api/client.ts`
- **Isolated frontend data adapter:** `src/api/frontendAdapter.ts`

No backend code, database drivers, model weights, or secret API keys are bundled in this frontend repository.
