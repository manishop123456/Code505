"""All configuration, via pydantic-settings (env vars or backend/.env). Module-level names are kept for the rest of the app.
Every variable is documented in backend/.env.example."""
import json as _json
from pathlib import Path
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND = Path(__file__).resolve().parent.parent
ROOT = BACKEND.parent
_TH = BACKEND / "config/thresholds.json"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND / ".env", extra="ignore", case_sensitive=False)
    database_url: str = "sqlite:///backend/data/code505.db"   # relative sqlite paths are resolved against the repo root
    confidence_threshold: float = 0.6
    nonrec_threshold: float | None = None                      # default: backend/config/thresholds.json (tuned on validation only)
    model_path: Path = ROOT / "model/exported/model.torchscript.pt"
    rules_path: Path = BACKEND / "rules/mumbai_rules.json"
    factors_path: Path = BACKEND / "config/emission_factors.json"
    llm_provider: str = "gemini"                                # gemini | offline (gemini needs GEMINI_API_KEY, else offline)
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    cors_origins: str = ""                                      # comma list; empty = "*" (dev only)
    admin_token: str = ""                                       # enables GET /admin/feedback/export (header X-Admin-Token)
    max_upload_bytes: int = 8 * 1024 * 1024
    max_images: int = 2000                                      # stored scan images; oldest are pruned
    image_dir: Path = BACKEND / "data/images"
    feedback_dir: Path = ROOT / "data/feedback"
    rate_predict: str = "30/minute"
    rate_chat: str = "60/minute"
    rate_limit_enabled: bool = True
    explain_enabled: bool = True                                # set false on 512 MB hosts (skips loading the Grad-CAM model)
    include_seed_in_metrics: bool = False                       # dev only: show is_seed rows in /metrics and /stats/global
    log_level: str = "INFO"


S = Settings()


def normalize_db_url(url: str) -> str:
    """sqlite relative paths -> absolute (from repo root); postgres:// and postgresql:// -> postgresql+psycopg:// (psycopg v3)."""
    if url.startswith("sqlite:///") and not url.startswith("sqlite:////") and ":memory:" not in url:
        p = Path(url[len("sqlite:///"):])
        if not p.is_absolute(): url = "sqlite:///" + (ROOT / p).as_posix()
    for pre in ("postgres://", "postgresql://"):
        if url.startswith(pre): url = "postgresql+psycopg://" + url[len(pre):]
    return url


DATABASE_URL = normalize_db_url(S.database_url)
CONF_THRESHOLD = S.confidence_threshold
NONREC_THRESHOLD = S.nonrec_threshold if S.nonrec_threshold is not None else (_json.loads(_TH.read_text())["NON_RECYCLABLE"] if _TH.exists() else 0.0)
MODEL_PATH, RULES_PATH, FACTORS_PATH = S.model_path, S.rules_path, S.factors_path
LLM_PROVIDER, GEMINI_API_KEY, GEMINI_MODEL = S.llm_provider, S.gemini_api_key, S.gemini_model
CORS_ORIGINS = [o.strip() for o in S.cors_origins.split(",") if o.strip()]
ADMIN_TOKEN = S.admin_token
MAX_UPLOAD_BYTES, MAX_IMAGES = S.max_upload_bytes, S.max_images
IMAGE_DIR, FEEDBACK_DIR = S.image_dir, S.feedback_dir
RATE_PREDICT, RATE_CHAT, RATE_LIMIT_ENABLED = S.rate_predict, S.rate_chat, S.rate_limit_enabled
EXPLAIN_ENABLED = S.explain_enabled
INCLUDE_SEED = S.include_seed_in_metrics
CLASSES = ["ORGANIC", "RECYCLABLE", "NON_RECYCLABLE"]
