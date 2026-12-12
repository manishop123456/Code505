"""Scan image store: validated, EXIF-stripped JPEGs under backend/data/images/, bounded to MAX_IMAGES (oldest pruned)."""
import io
from pathlib import Path
from fastapi import HTTPException, UploadFile
from PIL import Image, ImageOps
from sqlalchemy import select
from . import config
from .models import Scan

Image.MAX_IMAGE_PIXELS = 50_000_000
ALLOWED = {"JPEG", "MPO", "PNG", "WEBP", "BMP", "GIF"}


async def read_upload(file: UploadFile) -> bytes:
    """Read an upload and return clean JPEG bytes (EXIF stripped, orientation applied). 413 if too large, 415 if not a decodable image."""
    buf = bytearray()
    while chunk := await file.read(64 * 1024):
        buf += chunk
        if len(buf) > config.MAX_UPLOAD_BYTES:
            raise HTTPException(413, f"Image too large (max {config.MAX_UPLOAD_BYTES // (1024 * 1024)} MB).")
    try:
        img = Image.open(io.BytesIO(bytes(buf)))
        if img.format not in ALLOWED: raise ValueError(img.format)
        img.load()                                   # real decode, not just a header or extension check
        img = ImageOps.exif_transpose(img).convert("RGB")
    except Exception:
        raise HTTPException(415, "Unsupported or unreadable image. Send a JPEG, PNG, WebP, BMP or GIF photo.")
    out = io.BytesIO(); img.save(out, "JPEG", quality=92)
    return out.getvalue()


def _rel(p: Path) -> str:
    try: return p.resolve().relative_to(config.ROOT.resolve()).as_posix()
    except ValueError: return str(p)


def resolve(path: str | None) -> Path | None:
    if not path: return None
    p = Path(path)
    return p if p.is_absolute() else config.ROOT / p


def save_image(db, scan_id, data: bytes) -> str:
    config.IMAGE_DIR.mkdir(parents=True, exist_ok=True)
    p = config.IMAGE_DIR / f"{scan_id}.jpg"; p.write_bytes(data)
    return _rel(p)   # call prune(db) after the scan row is committed


def prune(db):
    """Keep at most MAX_IMAGES stored images; delete the oldest files and null their scans' image_path."""
    rows = db.scalars(select(Scan).where(Scan.image_path.is_not(None)).order_by(Scan.created_at.desc()).offset(config.MAX_IMAGES)).all()
    for s in rows:
        f = resolve(s.image_path)
        if f and f.exists(): f.unlink()
        s.image_path = None
    if rows: db.commit()


def load(scan: Scan) -> bytes | None:
    f = resolve(scan.image_path)
    return f.read_bytes() if f and f.exists() else None
