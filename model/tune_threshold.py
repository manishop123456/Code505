"""Tune the NON_RECYCLABLE confidence threshold on the VALIDATION split only (test is never read here).
Rule (fixed before looking at the table): an item whose argmax is NON_RECYCLABLE with probability < t is sent to
clarification instead of being auto-classified. Choose the smallest t on the grid whose val precision on the
*auto-classified* NON_RECYCLABLE predictions is >= --min-precision while the share of true NON_RECYCLABLE items still
auto-classified correctly (confident recall) stays >= --min-recall. Writes backend/config/thresholds.json."""
import argparse, json
from pathlib import Path
import numpy as np, torch
from torch.utils.data import DataLoader
from common import *


def probs(model, rows, root):
    m = torch.jit.load(model).eval(); P, Y = [], []
    with torch.no_grad():
        for x, y in DataLoader(ImgDS(rows, root), 64, num_workers=4):
            P.append(torch.softmax(m(x), 1).numpy()); Y += y.tolist()
    return np.concatenate(P), np.array(Y)


def table(P, Y, ts):
    N = CLASSES.index("NON_RECYCLABLE"); pred = P.argmax(1); out = []
    for t in ts:
        auto = ~((pred == N) & (P[:, N] < t))          # not sent to clarification
        tp = ((pred == N) & (Y == N) & auto).sum(); npred = ((pred == N) & auto).sum(); ntrue = (Y == N).sum()
        out.append({"t": round(float(t), 2), "precision": float(tp / npred) if npred else None, "recall_confident": float(tp / ntrue),
                    "clarified": int((~auto).sum()), "clarified_share": float((~auto).mean())})
    return out


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--splits", default=str(ROOT / "data/splits")); ap.add_argument("--root", default=str(ROOT))
    ap.add_argument("--model", default=str(ROOT / "model/exported/model.torchscript.pt"))
    ap.add_argument("--min-precision", type=float, default=0.80); ap.add_argument("--min-recall", type=float, default=0.60)
    ap.add_argument("--out", default=str(ROOT / "backend/config/thresholds.json")); ap.add_argument("--write", action="store_true")
    a = ap.parse_args()
    P, Y = probs(a.model, read_csv(Path(a.splits) / "val.csv"), a.root)
    ts = np.round(np.arange(0.40, 0.96, 0.05), 2); tb = table(P, Y, np.concatenate([[0.0], ts]))
    print("VAL only. t=0.00 is 'no threshold'")
    for r in tb: print(r)
    ok = [r for r in tb[1:] if r["precision"] is not None and r["precision"] >= a.min_precision and r["recall_confident"] >= a.min_recall]
    pick = ok[0] if ok else None
    print("chosen:", pick)
    if a.write and pick:
        Path(a.out).write_text(json.dumps({"NON_RECYCLABLE": pick["t"], "tuned_on": "validation split only",
            "rule": f"smallest t with val precision >= {a.min_precision} and confident recall >= {a.min_recall}", "val_table": tb}, indent=2))
        print("wrote", a.out)
