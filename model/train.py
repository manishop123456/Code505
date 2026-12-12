"""Fine-tune a torchvision model on the split CSVs. Best checkpoint chosen on VAL macro-F1 (reported with val acc).
Test set is never touched here."""
import argparse, json, time
from pathlib import Path
import numpy as np, torch
from sklearn.metrics import f1_score, recall_score
from torch.utils.data import DataLoader, WeightedRandomSampler, Subset
from common import *


def run_eval(m, dl, dev):
    m.eval(); ys, ps, tot = [], [], 0.0
    with torch.no_grad():
        for x, y in dl:
            o = m(x.to(dev)); tot += torch.nn.functional.cross_entropy(o, y.to(dev), reduction="sum").item()
            ps += o.argmax(1).cpu().tolist(); ys += y.tolist()
    ys, ps = np.array(ys), np.array(ps)
    rec = recall_score(ys, ps, labels=list(range(len(CLASSES))), average=None, zero_division=0)
    return tot / len(ys), float((ys == ps).mean()), float(f1_score(ys, ps, average="macro", labels=range(len(CLASSES)), zero_division=0)), {c: round(float(r), 4) for c, r in zip(CLASSES, rec)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--splits", default=str(ROOT / "data/splits")); ap.add_argument("--root", default=str(ROOT))
    ap.add_argument("--arch", default="mobilenet_v3_large"); ap.add_argument("--epochs", type=int, default=8)
    ap.add_argument("--bs", type=int, default=64); ap.add_argument("--lr", type=float, default=1e-3)
    ap.add_argument("--patience", type=int, default=0, help="early stop after N epochs without val macro-F1 improvement (0=off)")
    ap.add_argument("--resume", action="store_true", help="continue from <out>/last.pt")
    ap.add_argument("--init-from", default="", help="start from the weights of this checkpoint (best.pt) with a FRESH optimizer/schedule, e.g. to unfreeze more blocks at a lower lr")
    ap.add_argument("--freeze", type=int, default=0, help="freeze the first N feature blocks (CPU speed-up; their BN stays in eval mode)")
    ap.add_argument("--epoch-samples", type=int, default=0, help="samples drawn per epoch by the balanced sampler (0 = len(train))")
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
    sampler = WeightedRandomSampler(torch.tensor(w, dtype=torch.double), num_samples=a.epoch_samples or len(tr), replacement=True)
    dl_tr = DataLoader(ImgDS(tr, a.root, True), a.bs, sampler=sampler, num_workers=a.workers, pin_memory=pin, persistent_workers=a.workers > 0)
    dl_va = DataLoader(ImgDS(va, a.root), a.bs, num_workers=a.workers, pin_memory=pin, persistent_workers=a.workers > 0)
    m = build_model(a.arch).to(dev)
    if a.init_from:
        m.load_state_dict(torch.load(a.init_from, map_location=dev)["state"]); print("initialised from", a.init_from)
    frozen = m.features[:a.freeze] if a.freeze else None
    if frozen is not None:
        for p in frozen.parameters(): p.requires_grad = False
    opt = torch.optim.AdamW([p for p in m.parameters() if p.requires_grad], lr=a.lr, weight_decay=1e-4)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, a.lr, total_steps=a.epochs * len(dl_tr))
    lossf = torch.nn.CrossEntropyLoss(label_smoothing=0.05)
    scaler = torch.amp.GradScaler(enabled=pin)
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    best, hist, start, bad = -1, [], 0, 0
    if a.resume and (out / "last.pt").exists():
        ck = torch.load(out / "last.pt", map_location=dev)
        m.load_state_dict(ck["model"]); opt.load_state_dict(ck["opt"]); sched.load_state_dict(ck["sched"])
        best, hist, start, bad = ck["best"], ck["hist"], ck["epoch"], ck["bad"]; print("resumed after epoch", start)
    for ep in range(start, a.epochs):
        m.train(); t0 = time.time(); tl = 0
        if frozen is not None: frozen.eval()
        for x, y in dl_tr:
            x, y = x.to(dev), y.to(dev); opt.zero_grad()
            with torch.autocast(device_type="cuda", enabled=pin):
                l = lossf(m(x), y)
            scaler.scale(l).backward(); scaler.step(opt); scaler.update(); sched.step(); tl += l.item()
        vl, acc, f1, rec = run_eval(m, dl_va, dev)
        hist.append({"epoch": ep + 1, "train_loss": tl / len(dl_tr), "val_loss": vl, "val_acc": acc, "val_macro_f1": f1, "val_recall": rec})
        print(hist[-1], f"{time.time()-t0:.0f}s")
        if f1 > best:
            best, bad = f1, 0; torch.save({"state": m.state_dict(), "arch": a.arch, "classes": CLASSES}, out / "best.pt")
        else:
            bad += 1
        # checkpoint every epoch (resumable) + history so progress is never lost
        torch.save({"model": m.state_dict(), "opt": opt.state_dict(), "sched": sched.state_dict(), "best": best, "hist": hist, "epoch": ep + 1, "bad": bad}, out / "last.pt")
        (out / "train_history.json").write_text(json.dumps(hist, indent=2))
        if a.patience and bad >= a.patience:
            print(f"early stop: no val macro-F1 improvement for {bad} epochs"); break
    ck = torch.load(out / "best.pt", map_location="cpu"); m = build_model(a.arch, False); m.load_state_dict(ck["state"]); m.eval()
    ts = torch.jit.trace(m, torch.randn(1, 3, IMG, IMG)); ts.save(str(out / "model.torchscript.pt"))
    (out / "classes.json").write_text(json.dumps(CLASSES)); (out / "train_history.json").write_text(json.dumps(hist, indent=2))
    print("saved", out)


if __name__ == "__main__":
    main()
