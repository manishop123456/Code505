# Waste Sorting & Circular Economy Agent

**Team Doctor Doom (TEAM11)** · Problem statement Code505 · Environment, Agriculture and Resource Management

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
  U[Phone / laptop browser] --> F[Next.js frontend<br/>Scan · Assistant · Impact]
  F -->|POST /predict| B[FastAPI backend]
  F -->|POST /chat| B
  F -->|POST /log · GET /metrics| B
  B --> C[Classifier<br/>TorchScript MobileNetV3]
  B --> A[Agent<br/>Gemini tool calling · offline fallback]
  A -->|get_disposal_rules| R[(mumbai_rules.json<br/>source + needs_verification)]
  A -->|classify_image| C
  A -->|log_disposal · get_metrics| M[(SQLite metrics<br/>+ emission_factors.json)]
  B --> M
```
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
> **PLACEHOLDER - no real training run yet.** This section is filled only from `docs/eval.md`, which `model/evaluate.py` generates from the
> held-out TEST split. Until then the backend uses a clearly flagged dummy classifier (`/health` shows `is_dummy_model: true`, and the UI shows a "demo model" badge).

_Results will go here (per-class precision/recall/F1, macro-F1, confusion matrix) - copied from `docs/eval.md`, never typed by hand._

Method: transfer learning from torchvision pretrained MobileNetV3-Large, stratified splits, WeightedRandomSampler plus stronger augmentation for the
minority NON_RECYCLABLE class, best checkpoint chosen by validation macro-F1, TorchScript export. Train on Colab GPU with `model/train_colab.ipynb`.
`model/eval_own_photos.py` checks the model on our own phone photos (`docs/own_photos/`) to catch dataset-shortcut learning.

## Impact metrics
Diversion rate = (recyclable + organic) / total logged items. CO2 saved = counts x average item mass x per-kg factor from
`backend/config/emission_factors.json`. **The factors there are unverified placeholders and the UI labels the figure "(estimate)".**
Replace them with cited values before presenting CO2 as anything but an illustration.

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
copy .env.example .env.local     # set NEXT_PUBLIC_API_URL
npm install
npm run dev:lan
```
**On a phone (same Wi-Fi):** use the laptop's LAN IP, e.g. `NEXT_PUBLIC_API_URL=http://192.168.1.23:8000`, restart the dev server, and open
`http://192.168.1.23:3000` on the phone. Allow Node/Python through Windows Firewall on private networks if asked.

**Data + training:** `py model/prepare_splits.py` (needs `DATASET/` and `EXTERNAL/garbage12/`), then train with `model/train_colab.ipynb`
(or `model/train.py`), then `py model/evaluate.py` to write `docs/eval.md`.

## Repo layout
`model/` training, evaluation, notebook · `backend/` FastAPI, agent, rules, metrics · `frontend/` Next.js (TypeScript, Tailwind) · `docs/` eval results, demo script · `config/` class mapping · `data/splits/` split CSVs

## Demo
See [docs/demo_script.md](docs/demo_script.md).

## Team
Team Doctor Doom (TEAM11)
