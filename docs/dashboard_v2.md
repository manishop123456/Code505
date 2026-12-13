# Dashboard v2 (branch `dashboard-v2`)

Same features and the same real API wiring (`docs/api.md`) as the main dashboard, with a more interactive layer on top. Nothing here is mocked: every number and every cube comes from the backend.

| Area | What it does | Data source |
|---|---|---|
| Sorting chamber (Home) | Three glowing 3D bins. Each confirmed scan falls into its bin; analysed-but-unconfirmed scans hover above as outlines. Drag to rotate. Special-care items are not drawn in a bin (they go to an authorised channel). | `GET /history` |
| Scan | Camera view has an animated scan line. The orb morphs into the category colour. The Grad-CAM heatmap fades in with a sweep. | `POST /predict`, `GET /explain/{id}` |
| Impact | Rotatable 3D Doomsday Clock (still labelled a visual metaphor), count-ups, streak flame, rank-up celebration (ROOKIE → OPERATIVE → GUARDIAN), redesigned share card (uses the phone share sheet when available). | `GET /me`, `/metrics` |
| Daily challenge, weekly summary, badges | "Sort 3 items today", a 7-day bar chart, and badges derived from `/me` (items, streak, rank) and history. No separate storage. | `GET /me`, `/history` |
| Interaction | `Ctrl/Cmd+K` command palette, drop a photo anywhere to scan, swipe between the four main tabs on phones, haptics on supported phones, magnetic buttons, card tilt and glow on desktop. | n/a |

Quality: 3D is lazy-loaded, drops resolution when slow (`PerformanceMonitor`), and falls back to flat cards with no WebGL, `?no3d`, or reduced motion.

Honest limits: the weekly chart and daily challenge use the latest 50 scans (the history call limit) and count a disposal on the day the item was scanned. The rank-up overlay compares `/me` with the last rank seen on this device, so the first visit only records the rank.

## Run it (port 3001)

The backend CORS list only allows port 3000, so v2 uses a same-origin dev proxy instead of changing the backend:

```
cd frontend
# .env: VITE_API_URL=/api   VITE_SITE_URL=http://localhost:3001
npm run dev -- --port 3001
```

`vite.config.ts` proxies `/api` to `http://localhost:8000` (override with `API_TARGET`).
