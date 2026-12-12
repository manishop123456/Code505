import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))   # lets scripts import the backend package (run them with backend/.venv's python)
