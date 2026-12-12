# Live demo script (about 4 minutes)

**Before going on stage**
- Backend running with `--host 0.0.0.0`; `GET /health` shows `is_dummy_model: false` (if true, STOP: the weights are not loaded).
- Phone and laptop on the same Wi-Fi; `NEXT_PUBLIC_API_URL` set to the laptop LAN IP. Open the app on the phone once and scan a test photo.
- Gemini: send one real `/chat` message. If it fails the app falls back to the offline agent (check `provider` in the response) and you should say so.
- Optionally delete `backend/metrics.db` so the dashboard starts clean.

## The 5 test images
Pick them AFTER training, from the held-out TEST split or our own phone photos, and confirm each behaves as described by running it once.
Do not choose images only because they work: keep a note of any that fail. Fill in the filenames:

| # | Purpose | Image file | Expected | Checked? |
|---|---|---|---|---|
| 1 | ORGANIC (e.g. fruit/vegetable scraps) | _TODO_ | ORGANIC, confident | |
| 2 | RECYCLABLE (e.g. plastic bottle or cardboard) | _TODO_ | RECYCLABLE, confident | |
| 3 | NON_RECYCLABLE (e.g. chips packet) | _TODO_ | NON_RECYCLABLE | |
| 4 | Ambiguous item (e.g. a greasy pizza box or a mixed-material item) | _TODO_ | low confidence -> "Not sure yet" | |
| 5 | Out-of-scope hazardous item (e.g. a battery) | _TODO_ | model may be wrong; the assistant answers from the rules (special-care stream) | |

## Talk track
1. **Problem (20s).** Contaminated waste cannot be recycled; Mumbai requires source segregation (wet/dry/sanitary/special care under the SWM Rules 2026, which replaced the 2016 rules) but people are unsure.
2. **Scan 1-3.** Photograph each. Point out the category colour, the confidence, the disposal checklist, and the "unverified" tag on rules we haven't confirmed.
   Tap "Confirm & log" on each.
3. **Ambiguous (image 4).** The app refuses to guess below 60% confidence and hands over to the assistant. Tell it what the item is and show it answers from the rules.
4. **Honesty beat (image 5).** Ask "Is this battery recyclable?". The model only knows 3 categories, but the assistant looks up the special-care rule. Then ask
   about something not in the knowledge base (e.g. "how do I dispose of a quantum toaster?") and show it says it has no rule instead of guessing.
5. **Impact.** Open Impact: diversion rate, per-category counts, and CO2 saved with its "(estimate)" label. State that the emission factors are placeholders.
6. **Limits (say it before they ask).** Classifier reports metrics from the held-out test set only (see README / `docs/eval.md`); the model predicts 3 categories, not exact item types;
   the NON_RECYCLABLE class comes from a smaller external dataset; most rules are flagged `needs_verification`.

## If something breaks
- Backend unreachable -> toast says so; check IP/Wi-Fi and the firewall.
- Gemini error -> app silently uses the offline agent; typed items like "plastic bottle" still work.
- Camera won't open on the phone over http -> "Take photo" uses the native camera; or use "upload from your gallery".
