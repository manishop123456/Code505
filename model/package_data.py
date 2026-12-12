"""Zip exactly the images referenced by data/splits/*.csv (repo-relative paths) into code505_data.zip.
Upload that zip to Google Drive (MyDrive/code505/) and the Colab notebook unpacks it with no edits."""
import csv, sys, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
out = ROOT / "code505_data.zip"
paths = sorted({r["path"] for s in ("train", "val", "test") for r in csv.DictReader(open(ROOT / "data/splits" / f"{s}.csv"))})
missing = [p for p in paths if not (ROOT / p).exists()]
if missing:
    sys.exit(f"{len(missing)} files missing, e.g. {missing[:3]}")
with zipfile.ZipFile(out, "w", zipfile.ZIP_STORED) as z:  # JPEGs don't compress; STORED is fast
    for p in paths:
        z.write(ROOT / p, p)
print(f"{len(paths)} images -> {out} ({out.stat().st_size / 1e6:.0f} MB)")
