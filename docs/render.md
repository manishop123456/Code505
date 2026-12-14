# Deploying ReChakra AI (Code505) on Render

This guide walks through deploying the **ReChakra AI** frontend (`rechakra-web` static site) and backend (`rechakra-api` Docker web service) on Render using [`render.yaml`](../render.yaml).

> **Before you start:** If you are deploying directly from the `render-deploy` branch before merging to `main`, select `render-deploy` as the branch in Step 2. Once merged, switch or deploy from `main`.

---

## Step 1: Create a PostgreSQL database (Neon or Render Postgres)

You need a `DATABASE_URL` before creating the Blueprint. Do not commit this URL to git.

### Option A: Neon Postgres (recommended — free tier does not expire)
1. Sign in at [neon.tech](https://neon.tech) and click **New Project**.
2. Enter a project name (for example `rechakra`), keep Postgres 16+, select a region near your Render region (e.g. US East / Oregon / Singapore), and click **Create Project**.
3. On the project **Dashboard**, click **Connection string**.
4. Select **Direct** (recommended for Alembic migrations) and copy the `postgresql://...?sslmode=require` string. Save it for Step 2.

### Option B: Render Postgres (note: free Render Postgres expires after 30 days)
1. In the [Render Dashboard](https://dashboard.render.com), click **New +** -> **PostgreSQL**.
2. Name it `rechakra-db`, choose the **same region** you plan to use for `rechakra-api`, select the **Free** plan, and click **Create Database**.
3. Once its status becomes **Available**, open the database page and copy the **Internal Database URL** (or **External Database URL**) for Step 2.

---

## Step 2: Create the Render Blueprint (`New → Blueprint`)

1. Open the [Render Dashboard](https://dashboard.render.com) and click **New +** -> **Blueprint**.
2. Connect your GitHub account if prompted, then find and click **Connect** next to `manishop123456/Code505`.
3. Set:
   - **Blueprint Name**: `rechakra` (or any name you like)
   - **Branch**: `render-deploy` (or `main` after merging)
   Render automatically reads `render.yaml` from the repo root and lists two services: `rechakra-web` (Static Site) and `rechakra-api` (Web Service, Free Docker).
4. **Required manual env vars (`sync: false`):** Render Blueprint does **not** auto-fill `sync: false` environment variables — you must type them in manually per service before the first deploy (and verify them in each service's **Environment** tab). Because final Render URLs are assigned after creation, enter temporary placeholders for the URLs first and replace them in Steps 3 and 4:
   - **`rechakra-api` — Required manual env vars:**
     - [ ] `DATABASE_URL` *(required)* — Neon or Render Postgres `postgresql://...` connection string from Step 1.
     - [ ] `CORS_ORIGINS` *(required before frontend calls work)* — temporarily enter `http://localhost:3000`; update to your `rechakra-web` URL in Step 4. If unset, the API logs a startup warning and requests from the deployed frontend will be blocked.
     - [ ] `GEMINI_API_KEY` *(optional)* — Google Gemini API key (leave empty to use the built-in offline assistant).
     - [ ] `ADMIN_TOKEN` *(optional)* — random secret string protecting `GET /admin/feedback/export` (leave empty to disable that endpoint).
     *(Non-secret defaults `GEMINI_MODEL=gemini-3.5-flash-lite`, `LLM_PROVIDER=gemini`, and `EXPLAIN_ENABLED=false` are already filled by `render.yaml`.)*
   - **`rechakra-web` — Required manual env vars:**
     - [ ] `VITE_API_URL` *(required — production builds fail loudly if unset or empty)* — temporarily enter `http://localhost:8000`; update to your `rechakra-api` URL in Step 4.
     - [ ] `VITE_SITE_URL` *(required for QR/share links)* — temporarily enter `http://localhost:3000`; update to your `rechakra-web` URL in Step 4.
   > **Important for `rechakra-web`:** After adding or changing `VITE_API_URL` or `VITE_SITE_URL` in Render's **Environment** tab, you must trigger a **rebuild** (**Manual Deploy** -> **Clear build cache & deploy**), not just a restart — Vite bakes `VITE_*` values into the static bundle at build time.
5. Click **Apply** to create both services.

---

## Step 3: Deploy the API first and copy its URL

1. In the Render Dashboard, open **`rechakra-api`** and check its **Environment** tab before/during the first deploy to confirm the **Required manual env vars** checklist (`DATABASE_URL`, `CORS_ORIGINS`, `GEMINI_API_KEY`, `ADMIN_TOKEN`) is filled as intended.
2. Watch the **Logs** tab on **`rechakra-api`**:
   - The first Docker build installs CPU-only PyTorch and takes roughly **5–10 minutes**.
   - On startup, the container runs `python -m alembic upgrade head` against your Postgres database, loads `model/exported/model.torchscript.pt`, and starts 1 Uvicorn worker listening on `$PORT`.
3. Wait until the deploy shows **Live** (green) and `/health` passes.
4. Copy the **`rechakra-api`** URL shown near the top-left of the service page (e.g. `https://rechakra-api.onrender.com`) — **no trailing slash**.

---

## Step 4: Wire `VITE_API_URL`, `VITE_SITE_URL`, and `CORS_ORIGINS`

1. In the Render Dashboard, open **`rechakra-web`** and copy its public URL from the top-left (e.g. `https://rechakra-web.onrender.com`) — **no trailing slash**.
2. Go back to **`rechakra-api`** -> **Environment** and confirm the backend checklist:
   - Edit **`CORS_ORIGINS`** and set it to your static site URL:
     ```
     https://rechakra-web.onrender.com
     ```
     *(If you also want local frontend dev to hit the hosted API, use a comma-separated list: `https://rechakra-web.onrender.com,http://localhost:3000`.)*
   - Verify `DATABASE_URL` (and optional `GEMINI_API_KEY`, `ADMIN_TOKEN`) are present.
   - Click **Save Changes** (or **Save, rebuild, and deploy**). Render restarts `rechakra-api` with the updated CORS origin.
3. Open **`rechakra-web`** -> **Environment** and complete its **Required manual env vars** checklist:
   - [ ] **`VITE_API_URL`** — set to your API URL from Step 3 (no trailing slash):
     ```
     https://rechakra-api.onrender.com
     ```
   - [ ] **`VITE_SITE_URL`** — set to your static site URL:
     ```
     https://rechakra-web.onrender.com
     ```
   - Click **Save Changes**.
4. **Rebuild `rechakra-web` (required):** A restart alone does not update a Vite static site — Vite bakes `VITE_*` variables into the static JavaScript bundle at build time, and `npm run build` fails loudly if `VITE_API_URL` is empty. Click **Manual Deploy** -> **Clear build cache & deploy** on `rechakra-web` after saving those variables.

---

## Step 5: Check `/health` and verify the deployment

1. Open `https://<your-rechakra-api>.onrender.com/health` in your browser, or run:
   ```bash
   curl -s https://<your-rechakra-api>.onrender.com/health
   ```
2. Confirm the JSON response shows:
   - `"ok": true`
   - `"is_dummy_model": false` (real MobileNetV3 TorchScript weights loaded)
   - `"db_ok": true` (Postgres connection and Alembic schema are working)
   - `"explain_enabled": false` (Grad-CAM disabled on the 512 MB free tier; the frontend automatically hides the Grad-CAM button)
   - `"gemini_enabled": true` (if you provided `GEMINI_API_KEY`; `false` if running offline assistant)
3. Open `https://<your-rechakra-web>.onrender.com`, navigate to the dashboard, run a sample scan, and verify it returns a classification with no CORS errors in browser DevTools.

---

## Free-plan limits and what they mean

- **Sleeps after 15 minutes of inactivity:** Render's free web service (`rechakra-api`) spins down when it receives no HTTP traffic for 15 minutes. (`rechakra-web` is served from Render's static CDN and stays awake.)
- **~1 minute wake-up (cold start):** The first request to `rechakra-api` after it sleeps wakes the container, runs `alembic upgrade head`, and loads PyTorch + the model. Expect **~30–60 seconds** for that first request to respond.
  - *Demo tip:* Visit `https://<your-rechakra-api>.onrender.com/health` 1–2 minutes before a live demo so the backend is warm.
- **512 MB RAM cap:** Free web services have **512 MB RAM** and **0.1 vCPU**. With Grad-CAM enabled, loading a second MobileNetV3 model pushes peak working set near 450 MB locally (~760 MB private commit) and risks out-of-memory kills on Render. `render.yaml` sets `EXPLAIN_ENABLED=false` and `backend/Dockerfile` runs `--workers 1` with `OMP_NUM_THREADS=1` to keep RAM safely below 512 MB. If you upgrade `rechakra-api` to a paid instance with >= 1 GB RAM and want Grad-CAM heatmaps, change `EXPLAIN_ENABLED` to `true` in `rechakra-api` -> **Environment**.
- **Ephemeral filesystem:** Scan photos (`backend/data/images/`) and feedback photos (`data/feedback/`) live on the container's ephemeral disk and are erased whenever `rechakra-api` sleeps, restarts, or redeploys. Structured database rows (users, scans, disposals, chat history, feedback records) are stored in Postgres and persist across restarts.

