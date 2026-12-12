"""Build reproducible, deduplicated train/val/test split CSVs.

Rules (approved by team):
  * O/R come from DATASET/TRAIN and DATASET/TEST only (DATASET/DATASET is an identical copy, ignored).
  * Every image must decode; failures are dropped.
  * Exact duplicates (MD5): conflicting-label pairs dropped entirely; train/test duplicates ->
    the TRAIN copy is dropped; remaining within-set duplicates keep one copy.
  * NON_RECYCLABLE = ONLY the 'trash' class of EXTERNAL/garbage12. Trash images are dropped if they
    are MD5-identical to any DATASET image or to another trash image.
  * Val = stratified 15% of TRAIN (seed 42) for O/R; trash split 70/15/15 with the same seed.
Outputs data/splits/{train,val,test}.csv (path relative to repo root, label, source) + report.json.
"""
import argparse, csv, hashlib, json, random
from collections import defaultdict
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
IMG_EXT = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}
MAP = {"O": "ORGANIC", "R": "RECYCLABLE", "trash": "NON_RECYCLABLE"}


def md5(p):
    h = hashlib.md5()
    with open(p, "rb") as f:
        for c in iter(lambda: f.read(1 << 20), b""):
            h.update(c)
    return h.hexdigest()


def decodes(p):
    try:
        with Image.open(p) as im:
            im.load()
            im.convert("RGB")
        return True
    except Exception:
        return False


def list_imgs(d):
    return sorted(p for p in Path(d).rglob("*") if p.suffix.lower() in IMG_EXT)


def split_list(items, fracs, rng):
    items = sorted(items)
    rng.shuffle(items)
    n = len(items)
    out, i = [], 0
    for fr in fracs[:-1]:
        k = round(n * fr)
        out.append(items[i:i + k]); i += k
    out.append(items[i:])
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(ROOT / "data" / "splits"))
    ap.add_argument("--allow-missing-trash", action="store_true", help="testing only")
    a = ap.parse_args()
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    rng = random.Random(42)
    rep = {"dropped_undecodable": [], "dropped_conflict": [], "dropped_train_copy_of_test_dup": 0,
           "dropped_within_set_dup": 0, "dropped_trash_dup_of_dataset": 0, "dropped_trash_dup_within": 0}

    recs = []  # (relpath, label, set, hash)
    for sset in ("TRAIN", "TEST"):
        for cls in ("O", "R"):
            for p in list_imgs(ROOT / "DATASET" / sset / cls):
                rp = p.relative_to(ROOT).as_posix()
                if not decodes(p):
                    rep["dropped_undecodable"].append(rp); continue
                recs.append([rp, MAP[cls], sset, md5(p)])
    print("O/R decoded:", len(recs))
    by_hash = defaultdict(list)
    for r in recs: by_hash[r[3]].append(r)
    keep = []
    for h, g in by_hash.items():
        if len({r[1] for r in g}) > 1:
            rep["dropped_conflict"] += [r[0] for r in g]; continue
        tests = [r for r in g if r[2] == "TEST"]
        if tests:
            rep["dropped_train_copy_of_test_dup"] += sum(r[2] == "TRAIN" for r in g)
            g = tests
        if len(g) > 1:
            rep["dropped_within_set_dup"] += len(g) - 1
        keep.append(sorted(g, key=lambda r: r[0])[0])
    dataset_hashes = set(by_hash)

    train_or, test_all = [], []
    for r in keep:
        (train_or if r[2] == "TRAIN" else test_all).append(r)
    tr, va = [], []
    for lab in ("ORGANIC", "RECYCLABLE"):
        items = sorted(r[0] for r in train_or if r[1] == lab)
        v, t = split_list(items, [0.15, 0.85], rng)
        va += [(p, lab) for p in v]; tr += [(p, lab) for p in t]
    te = [(r[0], r[1]) for r in test_all]

    trash_dirs = [d for d in (ROOT / "EXTERNAL" / "garbage12").rglob("*") if d.is_dir() and d.name.lower() == "trash"] \
        if (ROOT / "EXTERNAL" / "garbage12").exists() else []
    if not trash_dirs:
        if not a.allow_missing_trash:
            raise SystemExit("EXTERNAL/garbage12/**/trash not found. Put the Kaggle data there (or --allow-missing-trash).")
        print("WARNING: no trash class; NON_RECYCLABLE missing")
    else:
        seen, trash = set(), []
        for p in sorted(q for d in trash_dirs for q in list_imgs(d)):
            rp = p.relative_to(ROOT).as_posix()
            if not decodes(p):
                rep["dropped_undecodable"].append(rp); continue
            h = md5(p)
            if h in dataset_hashes: rep["dropped_trash_dup_of_dataset"] += 1; continue
            if h in seen: rep["dropped_trash_dup_within"] += 1; continue
            seen.add(h); trash.append(rp)
        t, v, s = split_list(trash, [0.70, 0.15, 0.15], rng)
        tr += [(p, "NON_RECYCLABLE") for p in t]; va += [(p, "NON_RECYCLABLE") for p in v]
        te += [(p, "NON_RECYCLABLE") for p in s]

    counts = {}
    for name, rows in (("train", tr), ("val", va), ("test", te)):
        with open(out / f"{name}.csv", "w", newline="") as f:
            w = csv.writer(f); w.writerow(["path", "label"])
            w.writerows(sorted(rows))
        c = defaultdict(int)
        for _, l in rows: c[l] += 1
        counts[name] = dict(c)
    rep["counts"] = counts
    rep["dropped_conflict_n"] = len(rep["dropped_conflict"])
    rep["dropped_undecodable_n"] = len(rep["dropped_undecodable"])
    (out / "report.json").write_text(json.dumps(rep, indent=2))
    print(json.dumps({k: v for k, v in rep.items() if not isinstance(v, list)}, indent=2))


if __name__ == "__main__":
    main()
