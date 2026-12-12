"""Fine-tune a torchvision model on the split CSVs. Best checkpoint chosen on VAL macro-F1 (reported with val acc).
Test set is never touched here."""
import argparse, json, time
from pathlib import Path
import numpy as np, torch
from sklearn.metrics import f1_score, recall_score
from torch.utils.data import DataLoader, WeightedRandomSampler, Subset
from common import *


def run_eval(m, dl, dev):
    m.eval(); ys, ps = [], []
    with torch.no_grad():
        for x, y in dl:
            ps += m(x.to(dev)).argmax(1).cpu().tolist(); ys += y.tolist()
    ys, ps = np.array(ys), np.array(ps)
    rec = recall_score(ys, ps, labels=list(range(len(CLASSES))), average=None, zero_division=0)
    return float((ys == ps).mean()), float(f1_score(ys, ps, average="macro", labels=range(len(CLASSES)), zero_division=0)), {c: round(float(r), 4) for c, r in zip(CLASSES, rec)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--splits", default=str(ROOT / "data/splits")); ap.add_argument("--root", default=str(ROOT))
    ap.add_argument("--arch", default="mobilenet_v3_large"); ap.add_argument("--epochs", type=int, default=8)
    ap.add_argument("--bs", type=int, default=64); ap.add_argument("--lr", type=float, default=1e-3)
    ap.add_argument("--subset", type=int, default=0, help="smoke test: per-split sample cap")
    ap.add_argument("--workers", type=int, default=4); ap.add_argument("--out", default=str(ROOT / "model/exported"))
    a = ap.parse_args()
    torch.manual_seed(42); np.random.seed(42)
    dev = "cuda" if torch.cuda.is_available() else "cpu"; print("device", dev)
    pin = dev == "cuda"; torch.backends.cudnn.benchmark = pin
    tr, va = read_csv(Path(a.splits) / "train.csv"), read_csv(Path(a.splits) / "val.csv")
    if a.subset:
        rng = np.random.RandomState(42)
        sub = lambda r: [r[i] for i in rng.permutation(len(r))[:a.subset]]
        tr, va = sub(tr), sub(va)
    ys = np.array([y for _, y in tr]); cnt = np.bincount(ys, minlength=len(CLASSES)); print("train counts", dict(zip(CLASSES, cnt.tolist())))
    w = (1.0 / np.maximum(cnt, 1))[ys]  # WeightedRandomSampler -> roughly class-balanced batches
    sampler = WeightedRandomSampler(torch.tensor(w, dtype=torch.double), num_samples=len(tr), replacement=True)
    dl_tr = DataLoader(ImgDS(tr, a.root, True), a.bs, sampler=sampler, num_workers=a.workers, pin_memory=pin, persistent_workers=a.workers > 0)
    dl_va = DataLoader(ImgDS(va, a.root), a.bs, num_workers=a.workers, pin_memory=pin, persistent_workers=a.workers > 0)
    m = build_model(a.arch).to(dev)
    opt = torch.optim.AdamW(m.parameters(), lr=a.lr, weight_decay=1e-4)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, a.lr, total_steps=a.epochs * len(dl_tr))
    lossf = torch.nn.CrossEntropyLoss(label_smoothing=0.05)
    scaler = torch.amp.GradScaler(enabled=pin)
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    best, hist = -1, []
    for ep in range(a.epochs):
        m.train(); t0 = time.time(); tl = 0
        for x, y in dl_tr:
            x, y = x.to(dev), y.to(dev); opt.zero_grad()
            with torch.autocast(device_type="cuda", enabled=pin):
                l = lossf(m(x), y)
            scaler.scale(l).backward(); scaler.step(opt); scaler.update(); sched.step(); tl += l.item()
        acc, f1, rec = run_eval(m, dl_va, dev)
        hist.append({"epoch": ep + 1, "train_loss": tl / len(dl_tr), "val_acc": acc, "val_macro_f1": f1, "val_recall": rec})
        print(hist[-1], f"{time.time()-t0:.0f}s")
        if f1 > best:
            best = f1; torch.save({"state": m.state_dict(), "arch": a.arch, "classes": CLASSES}, out / "best.pt")
    ck = torch.load(out / "best.pt", map_location="cpu"); m = build_model(a.arch, False); m.load_state_dict(ck["state"]); m.eval()
    ts = torch.jit.trace(m, torch.randn(1, 3, IMG, IMG)); ts.save(str(out / "model.torchscript.pt"))
    (out / "classes.json").write_text(json.dumps(CLASSES)); (out / "train_history.json").write_text(json.dumps(hist, indent=2))
    print("saved", out)


if __name__ == "__main__":
    main()
