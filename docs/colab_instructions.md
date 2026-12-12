# Train on Colab GPU - step by step

Goal: train the 3-class model (ORGANIC / RECYCLABLE / NON_RECYCLABLE) and get back `artifacts.zip` with the weights and the real test-set evaluation.
Expect roughly 10-25 minutes on a free T4 GPU (not measured yet - we have not run it on Colab).

## A. One-time: put the data in Google Drive
1. On your laptop, in the repo root, run: `py model/package_data.py`
   This creates `code505_data.zip` (about 220 MB, only the images used by our split CSVs). It is git-ignored.
2. Open https://drive.google.com, create a folder named exactly `code505` in **My Drive**.
3. Upload `code505_data.zip` into that folder, so the path is `My Drive/code505/code505_data.zip`.

## B. Run the notebook
1. Open https://colab.research.google.com -> **File -> Open notebook -> GitHub** tab, paste `manishop123456/Code505`,
   choose branch **`data-model-track`**, and open `model/train_colab.ipynb`.
   (Alternative: download the notebook from GitHub and use File -> Upload notebook.)
2. **Runtime -> Change runtime type -> T4 GPU -> Save.**
3. **Runtime -> Run all.**
4. When the "Mount Drive" prompt appears, click **Connect to Google Drive** and allow access (same Google account that holds the folder).
5. Watch the cells:
   - Cell 0 must print `cuda: True`. If it asserts, redo step 2.
   - Cell 3 must print `missing files: 0` and these counts: train ORGANIC 10412 / RECYCLABLE 8490 / NON_RECYCLABLE 488, val 1837 / 1498 / 105, test 1401 / 1112 / 104.
   - Cell 4 trains 12 epochs and prints val accuracy, val macro-F1 and per-class val recall each epoch. Watch NON_RECYCLABLE recall (only 105 val images, so it is noisy).
   - Cell 5 prints the TEST results (also written to `docs/eval.md`).
   - Cell 6 downloads `artifacts.zip` (and keeps a copy at `My Drive/code505/artifacts.zip`).
6. If the session disconnects mid-run, just **Run all** again (it restarts training from scratch).

## C. Bring the results back
1. Unzip `artifacts.zip` into the repo root; it contains files with their repo paths:
   `model/exported/model.torchscript.pt`, `model/exported/classes.json`, `model/exported/train_history.json`, `docs/eval.md`, `docs/confusion_matrix.png`.
2. Restart the backend; `GET /health` must show `is_dummy_model: false`.
3. Commit the artifacts. The weights file is a few tens of MB; `.gitignore` allows `model/exported/*.torchscript.pt` (check `git status` to see it). Do not commit a weights file larger than ~50 MB.
4. Run `py model/eval_own_photos.py` on your phone photos in `docs/own_photos/` (name files `organic_*.jpg`, `recyclable_*.jpg`, `non_*.jpg`) to check for dataset shortcuts before trusting the numbers.
5. Copy the real numbers from `docs/eval.md` into the README "Model results" section. Only the numbers the evaluation script produced may be used.

## Things to know
- The test set is used once, by cell 5. Do not tune on it. If you change hyperparameters, decide using the val numbers only.
- NON_RECYCLABLE has only 488 training images versus about 10k for the other classes (about 21:1), so the sampler oversamples it heavily with strong augmentation.
  Expect it to be the weakest class; report it honestly.
- If you change the split CSVs, rebuild and re-upload `code505_data.zip`.
