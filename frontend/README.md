# Code505 frontend (ReChakra AI)

Vite + React 19 + TypeScript + Tailwind 4 single-page app. It talks only to our FastAPI backend (contract: `../docs/api.md`); the browser never calls Gemini or any other AI provider.

```bash
cp .env.example .env     # optional: set VITE_API_URL
npm install
npm run dev              # http://localhost:3000
npm run build            # production build in dist/
npm run lint             # tsc --noEmit
```

- `VITE_API_URL` is the single API base URL (default `http://localhost:8000`).
- Every request carries `X-Device-Id` (anonymous UUID in localStorage).
- Model-card numbers come from `../docs/model_card_data.json`; `npm run dev/build` copies it (and `confusion_matrix.png`) into the app via `scripts/sync-model-card.mjs`.
- The backend must allow this origin in `CORS_ORIGINS` (`backend/.env`).
- `/health` flags hide Gemini-only features (Hindi/Marathi, reuse suggestions) and the Grad-CAM heatmap when the backend reports them off.
