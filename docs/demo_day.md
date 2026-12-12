# Demo day runbook

## Start (two terminals, from the repo root)
```
# 1. backend (checks venv, model, .env, port; prints the phone URL; adds the LAN IP to CORS)
powershell -ExecutionPolicy Bypass -File scripts\start_backend.ps1

# 2. frontend
cd frontend
copy .env.example .env        # once. Defaults are fine on one laptop
npm install                   # once
npm run dev                   # http://localhost:3000
```
For a phone on the same Wi-Fi, use the LAN IP the backend script prints (example `192.168.0.110`) and put this in `frontend/.env`, then restart `npm run dev`:
```
VITE_API_URL=http://192.168.0.110:8000
VITE_SITE_URL=http://192.168.0.110:3000     # what the QR code on the landing page points to
```
Production build instead of dev: `npm run build && npm run preview -- --host --port 3000`.

## Pre-demo checklist (10 minutes before)
- [ ] `backend\.venv\Scripts\python scripts\demo_check.py` shows all PASS.
- [ ] `backend\.venv\Scripts\python scripts\reset_demo.py` (type RESET). It backs up first and moves images, so nothing is lost. The landing then says "No items sorted yet — be the first".
- [ ] `http://localhost:8000/health`: `is_dummy_model` is `false`, `db_ok` is `true`; `gemini_enabled` true only if the key is set (the demo works without it).
- [ ] Open the landing page once on the demo laptop (boot screen, globe, clock). If the laptop is slow use `/?no3d`.
- [ ] Phone: scan the QR on the landing page; confirm it opens and a sample scan works. Allow Python/Node through the Windows firewall (Private) if it does not.
- [ ] Account page: switch **Presenter mode** on for the projector (larger text; honesty labels stay).
- [ ] Browser zoom 100%, notifications off, battery plugged in.

## 3-minute demo path
1. **0:00 Landing.** "The world isn't ending in fire. It's ending in landfill." Point at the clock ("a visual metaphor") and the QR code. Scroll once: the waste ring sorts itself into three streams; tap an item to show its bin.
2. **0:45 INITIATE PROTOCOL.** On Scan press **Sample 1** (organic). Show the class, confidence, "Expected" vs model, the Mumbai bin and the unverified tag. Press *What the AI sees* (Grad-CAM). Press **Confirm & Log**: `[STATUS: CONTAINED]`, and the clock pulses.
3. **1:30 Unsure item.** Press **Sample 6**. The orb goes grey ("NOT SURE YET"), the assistant asks at most two tap questions; answer with the chips, get the final bin, log it. Say plainly: the model asks instead of guessing.
4. **2:15 Impact.** Open *Impact*: personal vs everyone, CO2 labelled estimate. Press *Download my impact* for the shareable card.
5. **2:40 Proof.** Open *About & Model*: test accuracy 0.906, macro-F1 0.831, and the weak spot (non-recyclable precision 0.539) shown openly, plus the clarification effect.
6. **2:55 Close.** Landing CTA: "Turn back the clock."

## If something breaks
- Backend offline banner in the app: restart `start_backend.ps1`; the app recovers on reload.
- No heatmap button: `explain_enabled` is false (dummy model); skip that step.
- Hindi/Marathi missing: Gemini is off; that is expected and honest.
- 3D laggy: add `?no3d` to the landing URL.
