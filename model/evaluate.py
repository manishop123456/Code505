"""Evaluate the exported TorchScript model on the TEST split; writes docs/eval.md + confusion matrix PNG.
Only numbers produced here are reported."""
import argparse, json
from pathlib import Path
import numpy as np, torch
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from sklearn.metrics import confusion_matrix, precision_recall_fscore_support
from torch.utils.data import DataLoader
from common import *


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--splits", default=str(ROOT / "data/splits")); ap.add_argument("--root", default=str(ROOT))
    ap.add_argument("--model", default=str(ROOT / "model/exported/model.torchscript.pt"))
    ap.add_argument("--docs", default=str(ROOT / "docs")); ap.add_argument("--subset", type=int, default=0)
    a = ap.parse_args()
    rows = read_csv(Path(a.splits) / "test.csv")
    if a.subset: rows = rows[:: max(1, len(rows) // a.subset)]
    m = torch.jit.load(a.model).eval(); ys, ps, PR = [], [], []
    with torch.no_grad():
        for x, y in DataLoader(ImgDS(rows, a.root), 64, num_workers=4):
            o = m(x); PR.append(torch.softmax(o, 1).numpy()); ps += o.argmax(1).tolist(); ys += y.tolist()
    ys, ps = np.array(ys), np.array(ps); L = list(range(len(CLASSES)))
    p, r, f, s = precision_recall_fscore_support(ys, ps, labels=L, zero_division=0)
    cm = confusion_matrix(ys, ps, labels=L); acc = (ys == ps).mean()
    docs = Path(a.docs); docs.mkdir(exist_ok=True)
    fig, ax = plt.subplots(figsize=(5, 4.5)); ax.imshow(cm, cmap="Blues")
    ax.set_xticks(L, CLASSES, rotation=20); ax.set_yticks(L, CLASSES); ax.set_xlabel("Predicted"); ax.set_ylabel("True")
    for i in L:
        for j in L: ax.text(j, i, cm[i, j], ha="center", va="center", color="red" if cm[i, j] > cm.max() / 2 else "black")
    plt.title("Test confusion matrix"); plt.tight_layout(); plt.savefig(docs / "confusion_matrix.png", dpi=150)
    md = ["# Evaluation (TEST split)", "", f"Test images: {len(ys)}" + (" (SUBSET - smoke test only, not a real result)" if a.subset else ""), "",
          "| Class | Precision | Recall | F1 | Support |", "|---|---|---|---|---|"]
    md += [f"| {CLASSES[i]} | {p[i]:.3f} | {r[i]:.3f} | {f[i]:.3f} | {int(s[i])} |" for i in L]
    md += ["", f"Macro-F1: {f.mean():.3f}  |  Overall accuracy: {acc:.3f} (secondary: classes are imbalanced)", "",
           "Confusion matrix (rows=true, cols=predicted):", "", "| | " + " | ".join(CLASSES) + " |", "|---|---|---|---|"]
    md += [f"| {CLASSES[i]} | " + " | ".join(map(str, cm[i])) + " |" for i in L]
    # --- second row: the deployed clarification rule (global confidence + tuned NON_RECYCLABLE threshold) ---
    import os, types   # same values the backend uses (no import of the backend package: it needs python-dotenv)
    bcfg = types.SimpleNamespace(CONF_THRESHOLD=float(os.getenv("CONFIDENCE_THRESHOLD", "0.6")),
                                 NONREC_THRESHOLD=float(os.getenv("NONREC_THRESHOLD", json.loads((ROOT / "backend/config/thresholds.json").read_text())["NON_RECYCLABLE"])))
    PR = np.concatenate(PR); conf = PR.max(1); N = CLASSES.index("NON_RECYCLABLE")
    clar = (conf < bcfg.CONF_THRESHOLD) | ((ps == N) & (PR[:, N] < bcfg.NONREC_THRESHOLD))
    ok = ~clar
    if ok.sum():
        p2, r2, f2, s2 = precision_recall_fscore_support(ys[ok], ps[ok], labels=L, zero_division=0)
        cm2 = confusion_matrix(ys[ok], ps[ok], labels=L)
        md += ["", "## With clarification thresholds (deployed rule)", "",
               f"Rule: send to clarification if top confidence < {bcfg.CONF_THRESHOLD} OR (predicted NON_RECYCLABLE and its probability < {bcfg.NONREC_THRESHOLD}). "
               "The NON_RECYCLABLE threshold was tuned on the VALIDATION split only (`model/tune_threshold.py`); the test split was evaluated once with it.", "",
               f"Auto-classified: {int(ok.sum())} of {len(ys)} ({ok.mean():.1%}); sent to clarification: {int(clar.sum())} ({clar.mean():.1%}). "
               "Metrics below are on the auto-classified items only (clarified items are excluded, so they are not directly comparable to the table above).", "",
               "| Class | Precision | Recall | F1 | Support (auto-classified) | True items sent to clarification |", "|---|---|---|---|---|---|"]
        md += [f"| {CLASSES[i]} | {p2[i]:.3f} | {r2[i]:.3f} | {f2[i]:.3f} | {int(s2[i])} | {int(((ys == i) & clar).sum())} |" for i in L]
        md += ["", f"Macro-F1 (auto-classified): {f2.mean():.3f}  |  Accuracy (auto-classified): {(ys[ok] == ps[ok]).mean():.3f}", "",
               "Confusion matrix, auto-classified only (rows=true, cols=predicted):", "", "| | " + " | ".join(CLASSES) + " |", "|---|---|---|---|"]
        md += [f"| {CLASSES[i]} | " + " | ".join(map(str, cm2[i])) + " |" for i in L]
    md += ["", "![cm](confusion_matrix.png)", "",
           "Note: dataset has no fine-grained classes, so metrics are reported at the 3-category level only."]
    (docs / "eval.md").write_text("\n".join(md)); print("\n".join(md))


if __name__ == "__main__":
    main()
