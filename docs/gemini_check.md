# Gemini check (live API)

Run on 2026-12-13 against the real server (`/health`: `is_dummy_model` false, `db_ok` true, `gemini_enabled` true, `explain_enabled` true, `llm_provider` gemini).
The API key is in `backend/.env` (git-ignored) and is never printed or committed; all output below is as returned, shortened.

## Problem found and fixed
The first run failed: every Gemini call returned **404 "models/gemini-2.5-flash is no longer available to new users"** (the model named in our config and docs).
The API's own error message recommends `gemini-3.5-flash-lite`, so the default in `backend/app/config.py`, `backend/.env.example` and the local `.env` was changed to that.
**Offline fallback confirmed:** during the failing run `/chat` still answered every question (HTTP 200) from the offline rules provider (`tools_used` ended in `fallback:offline`) and `/predict` still returned its category with `item_name` and `reuse_idea` null. So an unavailable model degrades gracefully instead of breaking the demo.

## Results with `gemini-3.5-flash-lite`
| # | Request | Result | Verdict |
|---|---|---|---|
| 1 | `POST /chat` "How do I dispose of a plastic bottle?" (lang `en`) | 200, provider `gemini`, tools_used `['get_disposal_rules']`, 3.7 s. Reply: "Note: This detail is not yet verified as an official BMC rule.  Dispose of the plastic bottle in the **dry** stream.   **Prep steps:** - Empty it - Rinse - Remove cap and label if easy - Crush or flatten to save space - Put in dry ..." | **PASS**: answered from the rules (dry stream, prep steps) and kept the "not yet verified as an official BMC rule" note |
| 2 | Same question, `lang: "hi"` | 200, provider `gemini`, tools_used `['get_disposal_rules']`, 3.4 s. Reply (Hindi): "प्लास्टिक की बोतल (Plastic bottle) को **dry (सूखा)** कचरे के बिन में डालें।  **तैयारी के चरण:** * इसे खाली करें * धो लें * ढक्कन और लेबल आसानी से निकलें तो हटा  ..." | **PASS**: Hindi, same bin and steps, "not verified" note kept |
| 3 | Same question, `lang: "mr"` | 200, provider `gemini`, tools_used `['get_disposal_rules']`, 3.7 s. Reply (Marathi): "प्लास्टिक बाटली (PET) **ड्राय (dry)** कचऱ्याच्या डब्यात टाकावी.   * **तयारीच्या पायऱ्या (Prep steps):**   - बाटली रिकामी करा.   - धुऊन घ्या.   - शक्य असल्यास झा ..." | **PASS**: Marathi, same bin and steps (the note appears at the end of the full reply) |
| 4 | `POST /predict` on test photo `DATASET/TEST/O/O_12568.jpg` | 200, classifier category **ORGANIC** (0.968), `item_name` = "carrots", `reuse_idea` = "Regrow carrot tops in water to produce fresh green shoots.", 4.6 s | **PASS**: the classifier's category is unchanged by Gemini; the suggestion is a reduce/reuse idea |

## Notes and limits
- Four calls only; this is a smoke check, not an evaluation. Quality of Hindi/Marathi wording was not reviewed by a native speaker.
- Replies in Hindi/Marathi are produced by Gemini from the English rule text; the rule facts and bins matched in these samples, but the model could in principle paraphrase imperfectly.
- Model names change: if Gemini returns 404 again, set `GEMINI_MODEL` in `backend/.env`. The fallback keeps the app working meanwhile.
