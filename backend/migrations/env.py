from alembic import context
from sqlalchemy import create_engine, pool
from app.models import Base

config = context.config
url = config.get_main_option("sqlalchemy.url")
if not url:
    from app import config as appcfg
    url = appcfg.DATABASE_URL
target = Base.metadata


def run_migrations_offline():
    context.configure(url=url, target_metadata=target, literal_binds=True, render_as_batch=True)
    with context.begin_transaction(): context.run_migrations()


def run_migrations_online():
    engine = create_engine(url, poolclass=pool.NullPool)
    with engine.connect() as con:
        context.configure(connection=con, target_metadata=target, render_as_batch=True)
        with context.begin_transaction(): context.run_migrations()


run_migrations_offline() if context.is_offline_mode() else run_migrations_online()
