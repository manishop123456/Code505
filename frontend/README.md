# Survival Station · ReChakra AI (Frontend)

**Team Doctor Doom (`TEAM11`) — TRIGON 2.0 Doomsday Data Hackathon 2026**
**Problem Code:** `CODE505` · **Domain:** Environment, Agriculture & Resource Management
**Tagline:** *STAY UNSTOPPABLE.*

A complete, standalone React + TypeScript + Tailwind CSS frontend for **Survival Station** and **ReChakra AI**, designed for direct ZIP handoff and clean integration with the FastAPI ML backend.

---

## Quick Start

### Prerequisites
- Node.js `18+` (recommended `20+`)
- npm `9+`

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env
```
Edit `.env` to point `VITE_API_URL` to your running FastAPI server (defaults to `http://localhost:8000`).

### 3. Run Locally
```bash
npm run dev
```
The development server starts on `http://localhost:3000`.

### 4. Type-Check & Build for Production
```bash
npm run lint
npm run build
```

---

## Application Routes

| Route | View |
| :--- | :--- |
| `/` | Survival Station Cinematic Landing Page + Interactive Circular Showcase |
| `/dashboard` | Overview Command Centre (Environmental Intelligence & Doomsday Clock) |
| `/dashboard/overview` | Overview Command Centre |
| `/dashboard/scan` | Smart Scan Studio (5-stage classification, Grad-CAM, clarification, logging) |
| `/dashboard/assistant` | AI Sustainability Assistant (`EN` / `HI` / `MR`, scan-context aware) |
| `/dashboard/reports` | Environmental Reports & Analytics (Donut, activity bars, CSV & Print) |
| `/dashboard/history` | Scan History & Disposal Timeline |
| `/dashboard/guide` | SWM Rules 2026 Mumbai Sorting Guide (29 rules, 4 streams) |
| `/dashboard/model` | Model Intelligence (`MobileNetV3-Large` benchmark & dataset hygiene audit) |
| `/dashboard/faq` | Expandable Technical & Sustainability FAQs |
| `/dashboard/account` | Anonymous Station Profile (`X-Device-Id`), Rank & Preferences |

Clicking **Start a Chat** on the landing page routes directly to `/dashboard/assistant`. Clicking the **SURVIVAL STATION / RECHAKRA AI** brand header or **Return to Home** in the dashboard returns to `/`.

---

## Project Structure

```text
├── index.html                           # Inter font & SPA mount
├── package.json / package-lock.json     # Dependencies & scripts
├── .env.example                         # Single FastAPI base URL config
├── API_INTEGRATION.md                   # Complete FastAPI handoff guide
└── src/
    ├── App.tsx                          # Client-side router (/ and /dashboard/*)
    ├── index.css                        # Tailwind v4 theme & .liquid-glass styles
    ├── api/
    │   ├── config.ts                    # Single API_BASE_URL + persistent X-Device-Id
    │   ├── types.ts                     # Shared FastAPI request/response TypeScript types
    │   ├── client.ts                    # 11 typed FastAPI integration functions
    │   └── frontendAdapter.ts           # Isolated frontend-only preview data adapter
    ├── assets/images/                   # Local representative waste photographs
    ├── components/                      # Landing page hero, scroll showcase & visualizer
    └── dashboard/
        ├── DashboardApp.tsx             # Dashboard state & API controller
        ├── components/                  # DashboardShell, DoomsdayClock, SafeMarkdown, styles
        ├── data/                        # 29 Mumbai SWM rules, FAQs & report benchmarks
        ├── screens/                     # All 9 dashboard views
        └── utils/                       # Image validation, HEIC-to-JPEG & downscaling
```

---

## Backend Integration Handoff

See [`API_INTEGRATION.md`](./API_INTEGRATION.md) for the full FastAPI contract, endpoint mapping for all 11 client functions, header requirements (`X-Device-Id`), and instructions for toggling strict live-backend mode.
