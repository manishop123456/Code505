import os
from pathlib import Path
from dotenv import load_dotenv

BACKEND = Path(__file__).resolve().parent.parent
ROOT = BACKEND.parent
load_dotenv(BACKEND / ".env")

CONF_THRESHOLD = float(os.getenv("CONFIDENCE_THRESHOLD", "0.6"))
MODEL_PATH = Path(os.getenv("MODEL_PATH", ROOT / "model/exported/model.torchscript.pt"))
RULES_PATH = Path(os.getenv("RULES_PATH", BACKEND / "rules/mumbai_rules.json"))
FACTORS_PATH = Path(os.getenv("FACTORS_PATH", BACKEND / "config/emission_factors.json"))
DB_PATH = Path(os.getenv("DB_PATH", BACKEND / "metrics.db"))
LLM_PROVIDER = os.getenv("LLM_PROVIDER", "gemini")  # gemini | offline
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
import json as _json
_TH = BACKEND / "config/thresholds.json"
# Extra threshold for NON_RECYCLABLE (tuned on the validation split only, see model/tune_threshold.py). Env overrides the file.
NONREC_THRESHOLD = float(os.getenv("NONREC_THRESHOLD", _json.loads(_TH.read_text())["NON_RECYCLABLE"] if _TH.exists() else 0.0))
FEEDBACK_DIR = Path(os.getenv("FEEDBACK_DIR", ROOT / "data/feedback"))  # git-ignored
IMAGE_CACHE_MAX = int(os.getenv("IMAGE_CACHE_MAX", "50"))
CLASSES = ["ORGANIC", "RECYCLABLE", "NON_RECYCLABLE"]
