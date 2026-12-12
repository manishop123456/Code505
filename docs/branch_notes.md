# Branch notes: `data-model-track` vs `main`

Branched from `main` at `31459bf`. **Nothing under `frontend/` was touched** (0 files), so this branch should merge without conflicts with a frontend branch.
Possible conflict: `README.md` (edited here: dataset section only) and `.gitignore` (added `*.zip`).

## What is on this branch
| Area | Change |
|---|---|
| `data/splits/` | Real 3-class split CSVs + `report.json` (train 19,390 / val 3,440 / test 2,617; seed 42; dedup'd; 0 leakage verified). |
| `model/train.py` | AMP + pinned memory on CUDA; per-class val recall logged each epoch (checkpoint still chosen by val macro-F1). |
| `model/package_data.py` | Builds `code505_data.zip` (only the images the CSVs reference) for Drive upload. The zip is git-ignored. |
| `model/train_colab.ipynb` | Zero-edit notebook: clones this branch, unpacks the Drive zip, verifies CSV paths, trains, evaluates on TEST, bundles `artifacts.zip`. |
| `docs/colab_instructions.md` | Click-by-click Colab guide. |
| `backend/tests/test_offline_agent.py` | 21 new tests for the offline provider, tools and chat fallback (suite: 27 passing). |
| `backend/app/rules.py`, `agent.py` | Bug fix: the offline agent crashed (KeyError) on "how do I dispose of this?" after a confident scan, because generic rules weren't found by display name. Lookup now accepts exact rule id / display name; agent handles a miss. |
| `docs/rules_review.md` | Review of the rules JSON against public sources. **Flags only; no rule changed.** |
| `README.md` | Real split counts; dataset sources; licences marked "not confirmed" with the Kaggle URLs. |

## Not on this branch / still pending
- **Real weights and metrics exist** (local CPU run, test macro-F1 0.831; see README "Model results" and `docs/eval.md`). `model/exported/model.torchscript.pt` is committed, so the backend uses it instead of the dummy classifier. `docs/own_photos/` is still empty, so own-photo evaluation has not been run.
- `code505_data.zip` (225 MB) exists locally at the repo root but is not committed.
- Dataset licences are unconfirmed (see README).

## Merge notes
1. After Colab: commit `artifacts.zip` contents (weights, `classes.json`, `train_history.json`, `docs/eval.md`, `docs/confusion_matrix.png`), then fill the README results from `docs/eval.md`.
2. Merge into `main` only after that, or merge now and add artifacts later; the app works either way (dummy model badge shows until weights exist).
3. Notebook clones branch `data-model-track`; if this branch is merged and deleted, change that one string in cell 1 of the notebook to `main`.

## Things the frontend branch / teammate should know (NOT done here)
- `/predict` and `/chat` contracts are unchanged, so no frontend change is needed to use real weights.
- Once `/health` shows `is_dummy_model: false`, set `NEXT_PUBLIC_HIDE_DEMO_BADGE=true` for the real demo.
- **Frontend TODO (not done here, `frontend/` untouched):** `components/AppShell.tsx` line ~52 still says "Mumbai · SWM Rules 2016"; change to "SWM Rules 2026" (or "2026, superseding 2016").
- **Frontend TODO:** the rules API now returns `bin` values `wet` / `dry` / `sanitary` / `special care` (previously `hazardous` / `e-waste` for special items). Any UI checklist label, colour map or switch keyed on the old values needs updating.
- **Frontend TODO (optional):** `/metrics` has new additive fields `special_care_authorised_channel`, `plain_non_recyclable`, `special_care_caption`. Show the caption under the Impact non-recyclable count if wanted. Existing fields are unchanged.
- Rules and agent prompt now use the SWM 2026 four-stream scheme (decision applied; see `docs/rules_review.md` Resolution). `/metrics` tags special-care NON_RECYCLABLE items separately; diversion formula untouched.
