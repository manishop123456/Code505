# Running and deploying the backend

Legend: **[tested]** I ran it on the dev machine (Windows, Python 3.14, SQLite). **[untested]** written from documentation, never run.

## (a) Local / LAN demo  [tested]
```
cd backend
python -m venv .venv --system-site-packages        # or any venv with torch + torchvision (CPU)
.venv/Scripts/pip install -r requirements.txt
.venv/Scripts/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```
- The SQLite database is created at `backend/data/code505.db` and migrated automatically on start (Alembic). Stored scan images go to `backend/data/images/`. Both are git-ignored.
- Phones on the same Wi-Fi reach it at `http://<your-LAN-IP>:8000`. Point the frontend's `NEXT_PUBLIC_API_URL` at that address and allow the frontend origin in `CORS_ORIGINS` (unset = `*`, fine for a LAN demo).
- Copy `backend/.env.example` to `backend/.env` to change settings. Without `GEMINI_API_KEY` the offline assistant is used.
- Tests: `backend/.venv/Scripts/python -m pytest backend/tests`.

## (b) Docker  [untested: Docker is not installed on the dev machine]
```
docker compose up --build        # API on http://localhost:8000, Postgres 16, named volumes for data
```
- `backend/Dockerfile` (build context = repo root) installs CPU-only torch from the official PyTorch CPU index, copies the committed `model/exported/model.torchscript.pt`, runs as a non-root user, and has a `/health` healthcheck.
- `docker-compose.yml` runs `api` + `postgres` with volumes for the Postgres data, stored images and feedback images. Set `POSTGRES_PASSWORD`, `GEMINI_API_KEY`, `CORS_ORIGINS`, `ADMIN_TOKEN` in a `.env` file next to the compose file or in your shell.
- Grad-CAM (`/explain`) works in the container because it falls back to the weights inside the TorchScript file (`best.pt` is not in the repo).
- Run one API worker (the default) or set `AUTO_MIGRATE=0` and run `alembic upgrade head` once yourself, to avoid concurrent migrations.
- If the first build fails, the likeliest causes are the torch CPU wheel index for your Python version or the image build context; check the error and adjust the `FROM`/pip lines.

## (c) Free hosting  [untested]
**Render (Docker web service) + Neon Postgres**
1. Create a free Neon project; copy its connection string (`postgresql://...?sslmode=require`).
2. On Render: New Web Service from the GitHub repo, runtime Docker, Dockerfile path `backend/Dockerfile`, build context = repo root.
3. Environment: `DATABASE_URL` = the Neon string, optionally `GEMINI_API_KEY`, `CORS_ORIGINS` = your frontend URL, `ADMIN_TOKEN`.
4. The free tier sleeps when idle and has little RAM; torch + the model need roughly 1 GB. If it runs out of memory, use a larger instance. Stored images are on ephemeral disk there, so scan images and feedback images are lost on redeploy (the database is not).

**Hugging Face Spaces (Docker)**: create a Docker Space, copy the repo (or add this repo as the Space source), and add `app_port: 8000` to the Space README front matter. Set `DATABASE_URL` as a secret (a Neon URL; the Space disk is ephemeral too). The Space needs `backend/Dockerfile` at the build root, so you may have to move it to a top-level `Dockerfile` and adjust the COPY paths.

## (d) Tunnel as a demo-day fallback  [untested here]
With the API running locally on port 8000:
- `cloudflared tunnel --url http://localhost:8000` prints a public `https://*.trycloudflare.com` URL, or
- `ngrok http 8000`.
Set the frontend's `NEXT_PUBLIC_API_URL` to that URL and add the frontend origin to `CORS_ORIGINS`. Browsers on https pages need an https API URL, which these tunnels provide.

## Before the live demo
- `backend/.venv/Scripts/python scripts/reset_demo.py` wipes disposals, scans, chats and feedback so the demo starts from zero. It asks you to type `RESET`, copies the database to `backend/data/backups/<timestamp>/` first (JSON dump for Postgres) and moves stored images there instead of deleting them.
- `scripts/seed_dev.py` inserts fake rows for local testing only. They are flagged `is_seed=true` and hidden from `/metrics`, `/stats/global`, `/me` and `/history` unless `INCLUDE_SEED_IN_METRICS=true`. Remove them with `--clear`. It refuses to run against a non-SQLite database unless forced.
- `scripts/migrate_legacy.py` copies an old `backend/metrics.db` into the new tables (backs it up, never deletes it, safe to re-run). No legacy database existed on the dev machine, so it was only tested on a synthetic one.
- Export corrected labels for retraining: `GET /admin/feedback/export` with header `X-Admin-Token: $ADMIN_TOKEN`.
