import contextlib
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from . import config

_kw = {"connect_args": {"check_same_thread": False}} if config.DATABASE_URL.startswith("sqlite") else {"pool_pre_ping": True}
if config.DATABASE_URL.startswith("sqlite:///"):
    __import__("pathlib").Path(config.DATABASE_URL[len("sqlite:///"):]).parent.mkdir(parents=True, exist_ok=True)
engine = create_engine(config.DATABASE_URL, **_kw)
if config.DATABASE_URL.startswith("sqlite"):
    @event.listens_for(engine, "connect")
    def _fk(dbapi_con, _):
        dbapi_con.execute("PRAGMA foreign_keys=ON")
SessionLocal = sessionmaker(engine, expire_on_commit=False)


def get_db():
    with SessionLocal() as s:
        yield s


@contextlib.contextmanager
def session():
    with SessionLocal() as s:
        yield s


def upgrade_head(url: str | None = None):
    """Apply Alembic migrations (what `alembic upgrade head` does). Called on API start-up."""
    cfg = Config(str(config.BACKEND / "alembic.ini"))
    cfg.set_main_option("script_location", str(config.BACKEND / "migrations"))
    cfg.set_main_option("sqlalchemy.url", (url or config.DATABASE_URL).replace("%", "%%"))
    command.upgrade(cfg, "head")


def ping() -> bool:
    try:
        with engine.connect() as c: c.exec_driver_sql("SELECT 1")
        return True
    except Exception:
        return False
