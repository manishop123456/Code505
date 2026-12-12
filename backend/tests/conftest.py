"""Test environment: temp SQLite DB / image / feedback dirs, offline LLM, no rate limiting. Must set env BEFORE app import."""
import os, tempfile
_tmp = tempfile.mkdtemp()
os.environ.setdefault("DATABASE_URL", "sqlite:///" + os.path.join(_tmp, "test.db").replace("\\", "/"))
os.environ["LLM_PROVIDER"] = "offline"
os.environ["GEMINI_API_KEY"] = ""
os.environ["IMAGE_DIR"] = os.path.join(_tmp, "images")
os.environ["FEEDBACK_DIR"] = os.path.join(_tmp, "feedback")
os.environ["RATE_PREDICT"] = "100000/minute"
os.environ["RATE_CHAT"] = "100000/minute"
os.environ["ADMIN_TOKEN"] = "test-admin-token"
os.environ["CORS_ORIGINS"] = ""   # tests must not depend on the developer's backend/.env (empty = unset)
import pytest


@pytest.fixture(autouse=True)
def clean_db():
    """Every test starts from empty tables (schema is created by Alembic migrations on app import)."""
    from app import db as dbm
    from app.models import Base
    with dbm.engine.begin() as c:
        for t in reversed(Base.metadata.sorted_tables): c.execute(t.delete())
    yield
