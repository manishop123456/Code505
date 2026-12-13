# ReChakra AI · Waste Sorting & Circular Economy Agent

**Code505 · Doomsday Protocol · Team Doctor Doom (TEAM11)** · Environment, Agriculture and Resource Management

![Landing hero](docs/screenshots/landing-01-hero-1440.png)

| Landing: protocol | Scan | Assistant asks | Impact clock |
|---|---|---|---|
| ![](docs/screenshots/landing-03-protocol-1440.png) | ![](docs/screenshots/app-scan-sample-1440.png) | ![](docs/screenshots/app-assistant-chips-1440.png) | ![](docs/screenshots/app-impact-1440.png) |

More (every landing section and app screen, 1440 px and 390 px): [docs/screenshots/](docs/screenshots/). Demo-day runbook: [docs/demo_day.md](docs/demo_day.md).

## In one paragraph
Mumbai households are asked to segregate waste at source, but most people don't know which bin a greasy pizza box or a chips packet belongs in, and mixed waste contaminates recyclables.
Point your phone at an item: a MobileNetV3 classifier says **organic, recyclable or non-recyclable**; if it isn't sure it **asks you** instead of guessing; an assistant then tells you
the right bin under the **SWM Rules 2026 four streams** (wet, dry, sanitary, special care), answering **only from a rules file** and saying so when it has no rule. Every logged item feeds a live
**diversion rate** and impact metrics; corrections you submit are saved as future training data. Works offline-first: no API key is needed for the demo.

## Run it in 3 commands (Windows)
```
cd backend && py -m venv --system-site-packages .venv && .venv\Scripts\pip install -r requirements.txt && copy .env.example .env   # once (needs CPU torch + torchvision; add GEMINI_API_KEY to .env if you have one)
powershell -ExecutionPolicy Bypass -File scripts\start_backend.ps1                                        # starts the API, prints the phone URL
backend\.venv\Scripts\python scripts\demo_check.py                                                      # 5-minute pre-demo check: PASS/FAIL per endpoint
```
Then the frontend (second terminal): `cd frontend && npm install && npm run dev` and open http://localhost:3000. API docs for judges: `http://localhost:8000/docs`. Docker and hosting options: see "How to run" below and [docs/deploy.md](docs/deploy.md).

## Problem
Contamination in municipal waste lowers recycling efficiency. Mumbai households must segregate waste at source under the
Solid Waste Management Rules, 2016 (wet / dry / domestic hazardous), but people often don't know where an item goes.

> **Note on the rules:** the 2016 rules were superseded by the **Solid Waste Management Rules, 2026 (in force 1 April 2026)**, which mandate four-stream
> segregation: **wet, dry, sanitary and special care**. The brief cites 2016, so we mention it, but our knowledge base and bin labels use the 2026 four-stream scheme.
> Sources (secondary summaries and PIB press release; official Gazette text not read in full) are listed in [docs/rules_review.md](docs/rules_review.md).
We built a prototype that (1) classifies a photo of an item as ORGANIC, RECYCLABLE or NON_RECYCLABLE, (2) tells the user how to
dispose of it using a Mumbai rules knowledge base, answering follow-up questions through an agent that is restricted to that
knowledge base, and (3) tracks diversion metrics.

## Architecture
```mermaid
flowchart LR
  U[Phone / laptop browser] --> F[Vite + React frontend<br/>Landing · Scan · Assistant · Impact]
  F -->|X-Device-Id header| B[FastAPI backend<br/>rate limits · upload checks · JSON logs]
  F -->|POST /predict · /chat · /log · /feedback<br/>GET /metrics · /me · /history · /explain| B
  B --> C[Classifier<br/>TorchScript MobileNetV3 + Grad-CAM]
  B --> A[Agent + clarification dialogue<br/>Gemini tool calling · offline fallback]
  A -->|get_disposal_rules| R[(mumbai_rules.json<br/>source + needs_verification)]
  A -->|classify_image| C
  A -->|log_disposal · get_metrics| D
  B <--> D[(Database<br/>SQLite locally · Postgres in the cloud<br/>users · scans · disposals · chats · feedback)]
  B --> I[(Image store<br/>EXIF-stripped JPEGs)]
  D --- E[emission_factors.json<br/>placeholder factors]
```
- **Persistence:** SQLAlchemy 2.0 models with Alembic migrations (`backend/migrations/`). `DATABASE_URL` defaults to a local SQLite file and works with Postgres by changing the URL. Users are anonymous (`X-Device-Id`), with no login or personal data.
- Run it locally, with Docker, or on a free host: [docs/deploy.md](docs/deploy.md) (the Docker and hosting paths are untested).
- The agent may only answer disposal questions from `backend/rules/mumbai_rules.json`. If there is no rule it says so.
- Below the confidence threshold (default 0.6, `CONFIDENCE_THRESHOLD`) the API returns `needs_clarification: true`
  and the UI asks the user what the item is instead of showing a possibly wrong category.
- The LLM provider is swappable (`backend/app/agent.py`); without a Gemini key an offline keyword-routing provider is used.

## Dataset
- **ORGANIC / RECYCLABLE:** "Waste Classification" image set (folders `O` and `R`), provided for the hackathon. Its file counts (13,966 O + 11,111 R = 25,077)
  match the Kaggle dataset "Waste Classification data" by Sashaank Sekar (`techsash`), so we believe that is its source: <https://www.kaggle.com/datasets/techsash/waste-classification-data>.
  Images were scraped from the web by the dataset author. **Licence: not confirmed** (our searches did not surface it; check the licence field on that Kaggle page and paste it here).
  Raw: TRAIN 12,565 O + 9,999 R, TEST 1,401 O + 1,112 R (25,077 images, all `.jpg`, varied sizes). It has **no fine-grained classes**,
  so metrics are reported at the 3-category level only.
- **NON_RECYCLABLE:** only the `trash` class of the Kaggle "Garbage Classification" (12-class) dataset, added because the provided
  data has no non-recyclable examples. Other classes (batteries, clothes, shoes) are not used for training; hazardous items and e-waste
  are handled by the rules knowledge base. Source: <https://www.kaggle.com/datasets/mostafaabla/garbage-classification> (697 `trash` images used). Third-party descriptions say the images were collected by web scraping
  and from other Kaggle datasets. **Licence: not confirmed** (our searches did not surface it; check the licence field on the Kaggle page and paste it here).
  Because both datasets are web-scraped with unconfirmed licences, we use them for this hackathon prototype only.
- **Cleaning** (`model/prepare_splits.py`, fixed seed 42, output in `data/splits/*.csv`):
  `DATASET/DATASET` was an identical copy and is ignored; every image must decode; 285 TRAIN copies of images that also appear in TEST were dropped
  (test leakage), 40 further within-set duplicates were dropped, and 2 images of one conflicting O/R pair were removed (counts from our run on O/R).
  Val = stratified 15% of TRAIN. The trash class is deduplicated against the other data and split 70/15/15.
- **Final split counts** (from `data/splits/report.json`; leakage check found 0 shared hashes or paths between train, val and test):

  | Split | ORGANIC | RECYCLABLE | NON_RECYCLABLE |
  |---|---|---|---|
  | train | 10,412 | 8,490 | 488 |
  | val | 1,837 | 1,498 | 105 |
  | test | 1,401 | 1,112 | 104 |

  All 697 trash images decoded and none duplicated another image. NON_RECYCLABLE is about 21x smaller than ORGANIC in training, which is why we use a weighted sampler and stronger augmentation for it.

## Model results
Held-out **TEST** split (2,617 images, never used for training, tuning or checkpoint selection of the served model; the single later test-based comparison of two candidate models is described under "Improvement experiment"). Numbers copied from [docs/eval.md](docs/eval.md), produced by `model/evaluate.py`:

| Class | Precision | Recall | F1 | Support |
|---|---|---|---|---|
| ORGANIC | 0.919 | 0.975 | 0.946 | 1401 |
| RECYCLABLE | 0.951 | 0.824 | 0.883 | 1112 |
| NON_RECYCLABLE | 0.539 | 0.865 | 0.664 | 104 |

**Macro-F1 0.831**, overall accuracy 0.906 (secondary, classes are imbalanced).

Confusion matrix (rows = true, columns = predicted): see [docs/confusion_matrix.png](docs/confusion_matrix.png).

| | ORGANIC | RECYCLABLE | NON_RECYCLABLE |
|---|---|---|---|
| ORGANIC | 1366 | 35 | 0 |
| RECYCLABLE | 119 | 916 | 77 |
| NON_RECYCLABLE | 2 | 12 | 90 |

**With the clarification thresholds** (the deployed behaviour; a NON_RECYCLABLE threshold of 0.85 tuned on the validation split only, plus the global 0.6 confidence floor), 93.4% of test images are classified automatically and 6.6% are sent to the clarification dialogue.
On the auto-classified items NON_RECYCLABLE precision is 0.792 (recall 0.870) and macro-F1 is 0.902. These figures exclude the clarified items, so they are not directly comparable to the table above; see [docs/eval.md](docs/eval.md).

**Improvement experiment (not adopted):** unfreezing 4 more blocks at a lower learning rate scored test macro-F1 0.821 vs 0.831 for the served model, so we kept the served model. Both results are in [docs/eval.md](docs/eval.md); logs in `docs/experiments/unfreeze4/`.

What the numbers say (and don't):
- The weakest result is NON_RECYCLABLE **precision (0.539)**: 77 RECYCLABLE test items were predicted NON_RECYCLABLE. Recall on that class is 0.865, but it has only 104 test images (488 train), so its figures are noisy.
- Validation macro-F1 of the chosen checkpoint (epoch 10) was 0.943 (`model/exported/train_history.json`), noticeably higher than the 0.831 test macro-F1. We did not investigate why. Likely cause (**untested**): the provided TRAIN and TEST folders differ in distribution, while validation is a random slice of TRAIN.
- NON_RECYCLABLE images come from a different source (Kaggle `garbage_classification/trash`) than ORGANIC/RECYCLABLE, so the classifier may partly learn dataset style; own-photo evaluation (`model/eval_own_photos.py`) is meant to check this but **has not been run: `docs/own_photos/` is empty**.
- Fine-grained (item-level) metrics are not reported because the dataset has no fine-grained labels.

Training run (CPU, local; Colab was skipped): MobileNetV3-Large, first 8 of 17 feature blocks frozen for CPU speed, batch 32, AdamW + OneCycle (peak lr 1e-3),
label smoothing 0.05, 8,000 class-balanced samples per epoch, max 10 epochs with early stopping on validation macro-F1 (patience 3; it did not trigger, the run used all 10 epochs),
checkpoint after every epoch. About 7 minutes per epoch. The cap of 10 epochs was a time budget, and validation macro-F1 was still creeping up at epoch 10 (0.9429 at epoch 9, 0.9433 at epoch 10), so more epochs might help; we did not test that.

Method: transfer learning from torchvision pretrained MobileNetV3-Large, stratified splits, WeightedRandomSampler plus stronger augmentation for the
minority NON_RECYCLABLE class, best checkpoint chosen by validation macro-F1, TorchScript export. A Colab GPU notebook (`model/train_colab.ipynb`) is also provided; the reported run used CPU instead.
`model/eval_own_photos.py` checks the model on our own phone photos (`docs/own_photos/`) to catch dataset-shortcut learning.

## Impact metrics
Diversion rate = (recyclable + organic) / total logged items. CO2 saved = counts x average item mass x per-kg factor from
`backend/config/emission_factors.json`. **The factors there are unverified placeholders and the UI labels the figure "(estimate)".**
Replace them with cited values before presenting CO2 as anything but an illustration.

## Features
- **Image classifier** (3 categories) with honest uncertainty: low-confidence scans, and NON_RECYCLABLE predictions below a validation-tuned threshold, go to clarification instead of a guess.
- **Clarification dialogue** in `/chat`: at most 2 tap-to-answer questions, then a resolved bin and rule. Rule-based, so it works without an LLM key.
- **Rules-only assistant** for Mumbai (SWM Rules 2026 four streams); answers only from `backend/rules/mumbai_rules.json` and flags unverified rules.
- **Diversion metrics** with special-care items tagged separately; CO2 is always an estimate.
- **Feedback loop**: `POST /feedback` stores the corrected label and image locally (`data/feedback/`, git-ignored). It is **not** used for retraining automatically.
- **Explainability**: `GET /explain/{scan_id}` returns a Grad-CAM heatmap of what the model looked at.
- **Optional Gemini extras** (item name, a reuse suggestion, Hindi/Marathi replies). Smoke-tested live on 2026-12-13 with 4 calls (English, Hindi, Marathi chat, photo naming): see [docs/gemini_check.md](docs/gemini_check.md). Everything else works with no key, and a Gemini outage falls back to the offline assistant.

- **Frontend** (Vite + React + TypeScript + Tailwind, three.js landing): a Doomsday Protocol landing page (boot screen, 3D Earth with an orbiting waste ring that sorts itself into three streams on scroll, live clock and stats), and the app (scan, assistant, impact, history, Mumbai guide, model card). Extras: downloadable impact card (PNG), installable PWA with an offline shell, presenter mode, Space = scan / Esc = close, first-visit tour. Everything shown comes from the backend; nothing is mocked.
- **Demo samples** in the scan screen are six real photos from our **held-out test split** (prototype use): 2 organic, 2 recyclable, 1 non-recyclable (the trash class) and one that triggers clarification. Each shows the dataset's own label as "Expected" next to the model's answer; the clarification sample's dataset label looks noisy (a blue curtain labelled recyclable), which is why the model is unsure. They were picked to show clear cases, not drawn at random. Many of the "recyclable" test photos in the public dataset are curtains, drinking straws and tissue rolls rather than typical household recyclables, so the test accuracy should not be read as real-world accuracy.

Full endpoint reference: [docs/api.md](docs/api.md). Notes for the frontend: [docs/frontend_handoff.md](docs/frontend_handoff.md).

## Rules knowledge base - caveats
`backend/rules/mumbai_rules.json` lists, per item, the bin, prep steps and do/don't tips, with `source` and `needs_verification`.
Bins use the 2026 four streams (wet / dry / sanitary / special care; "special care" replaces the 2016 "domestic hazardous" stream and holds e-waste, batteries, medicines, CFLs and paint here). Most prep steps are general practice rather than quoted BMC text, so most rules are flagged
`needs_verification` and shown as "unverified" in the UI. The stream names come from secondary sources, so the 2026 wording itself is also unconfirmed.

**Special-care items in the metrics.** The classifier and the diversion-rate formula `(recyclable + organic) / total` are unchanged, and special-care items still count as NON_RECYCLABLE.
When a NON_RECYCLABLE item is logged and its rule is in the special-care stream (e.g. an e-waste or battery disposal typed in chat), `/metrics` also reports it under
`special_care_authorised_channel` (and `plain_non_recyclable` for the rest), with a caption that these are handled via an authorised channel rather than plain landfill-bound trash. We have not listed bin colours, collection points or phone numbers because we could not verify them.

## How to run
Requirements: Python 3.11+ and Node 20+. CPU is enough for inference.

**Backend**
```
cd backend
py -m venv --system-site-packages .venv
.venv\Scripts\pip install -r requirements.txt     # plus CPU torch + torchvision for the real model
copy .env.example .env                            # add GEMINI_API_KEY (optional; offline agent works without it)
.venv\Scripts\python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
.venv\Scripts\python -m pytest -q tests           # tests
```
Put the trained weights at `model/exported/model.torchscript.pt` and restart; `/health` should then show `is_dummy_model: false`.

**Frontend**
```
cd frontend
copy .env.example .env     # optional: VITE_API_URL (default http://localhost:8000), VITE_SITE_URL (QR code on the landing page)
npm install
npm run dev                # http://localhost:3000   (npm run build for production; npm run lint)
```
**On a phone (same Wi-Fi):** `scripts\start_backend.ps1` prints the laptop's LAN IP and adds it to the backend CORS list. Set `VITE_API_URL=http://<LAN-IP>:8000` and `VITE_SITE_URL=http://<LAN-IP>:3000`, restart `npm run dev`, and open the second URL on the phone. Allow Node/Python through Windows Firewall on private networks if asked. Add `?no3d` to the landing URL for the lightweight version.

**Data + training:** `py model/prepare_splits.py` (needs `DATASET/` and `EXTERNAL/garbage12/`), then train with `model/train_colab.ipynb`
(or `model/train.py`), then `py model/evaluate.py` to write `docs/eval.md`.

## Repo layout
`model/` training, evaluation, notebook · `backend/` FastAPI, agent, rules, metrics · `frontend/` Vite + React (TypeScript, Tailwind, three.js) · `legacy-frontend/` the earlier Next.js prototype (kept, unused) · `docs/` eval results, demo script · `config/` class mapping · `data/splits/` split CSVs


## Limitations (please read)
- **Three coarse categories only.** The model predicts ORGANIC / RECYCLABLE / NON_RECYCLABLE, not the exact item; item-level labels do not exist in the dataset. The rules knowledge base supplies the specifics.
- **NON_RECYCLABLE is the weakest class**: only 488 training images (from a different source than the other two), lowest precision on the test set. That is why uncertain NON_RECYCLABLE predictions go to a clarification dialogue.
- **Validation vs test gap.** Validation macro-F1 (0.94) is much higher than test macro-F1 (see results). The likely cause (**untested**) is a distribution difference between the provided TRAIN and TEST folders.
- **No evaluation on our own phone photos yet** (`docs/own_photos/` is empty), so real-world accuracy is unknown. The dataset images are web-scraped and often cleaner than a phone photo.
- **Rules are a prototype.** Most rules are flagged `needs_verification`; they follow the SWM Rules 2026 as reported by secondary sources, not the official Gazette text, and list no bin colours, collection points or phone numbers.
- **CO2 numbers are estimates** from placeholder emission factors (not sourced). The diversion rate is a simple (recyclable + organic) / total count of what users log.
- **Gemini features** (item name, reuse idea, Hindi/Marathi replies) were smoke-tested with only 4 live calls ([docs/gemini_check.md](docs/gemini_check.md)); Hindi/Marathi wording was not reviewed by a native speaker. The model name `gemini-2.5-flash` stopped working for new keys, so the default is now `gemini-3.5-flash-lite`. Offline replies are English only.
- Single-region prototype (Mumbai); anonymous device ids, no accounts; the Docker and free-hosting setups in `docs/deploy.md` are untested.

## Credits and licences
- **Team Doctor Doom (TEAM11)**, hackathon problem Code505 (Waste Sorting & Circular Economy Agent).
- **Data** (web-scraped Kaggle datasets, licences not confirmed, prototype use only): "Waste Classification data" by Sashaank Sekar (`techsash`) for ORGANIC / RECYCLABLE, and the `trash` class of "Garbage Classification" (`mostafaabla`) for NON_RECYCLABLE. Links and details are in the Dataset section.
- **Model:** torchvision MobileNetV3-Large pretrained weights (ImageNet), fine-tuned by us. **Software:** PyTorch, FastAPI, SQLAlchemy, React, Vite, three.js / react-three-fiber, GSAP, Lenis.
- **Rules sources:** Solid Waste Management Rules 2026 (MoEFCC), E-Waste (Management) Rules 2022; see [docs/rules_review.md](docs/rules_review.md).
- Code in this repository is ours. No hosted third-party assets or brand logos are used.

## Team
Team Doctor Doom (TEAM11)

