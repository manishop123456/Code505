"""Run the model on our own phone photos (docs/own_photos/) to catch dataset-shortcut learning.
Usage: py model/eval_own_photos.py [folder]. Name files with the true class prefix, e.g. organic_banana.jpg."""
import sys
from pathlib import Path
import torch
from PIL import Image
from common import *

folder = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "docs/own_photos"
m = torch.jit.load(str(ROOT / "model/exported/model.torchscript.pt")).eval(); tf = eval_tf()
files = sorted(p for p in folder.iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"})
if not files: raise SystemExit(f"No images in {folder}")
ok = n = 0
for p in files:
    with torch.no_grad(): pr = torch.softmax(m(tf(Image.open(p).convert("RGB"))[None])[0], 0)
    top = pr.topk(3); pred = CLASSES[top.indices[0]]
    exp = next((c for c in CLASSES if p.stem.upper().startswith(c.split("_")[0])), None)
    mark = "" if exp is None else ("  OK" if exp == pred else f"  WRONG (expected {exp})")
    if exp: n += 1; ok += exp == pred
    print(f"{p.name:35s} {pred:15s} {top.values[0]:.2f}  top3=" + ", ".join(f"{CLASSES[i]}:{v:.2f}" for v, i in zip(top.values, top.indices)) + mark)
if n: print(f"\nlabelled by filename: {ok}/{n} correct")
