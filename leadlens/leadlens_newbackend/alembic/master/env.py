import asyncio
from logging.config import fileConfig

from sqlalchemy import pool
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import async_engine_from_config

from alembic import context

from app.core.config import settings
from app.core.database import MasterBase

# Import all master models so MasterBase.metadata contains all tables
from app.modules.registration.models import RegistrationRequest, EmailVerification
from app.modules.owner_portal.models import OwnerUser
from app.modules.organizations.models import Organization, TenantDatabase
from app.modules.payment_flow.models import Subscription, Payment
from app.modules.setup.models import SetupInvite
from app.modules.directory.models import UserDirectory

config = context.config

if config.config_file_name:
    fileConfig(config.config_file_name)

target_metadata = MasterBase.metadata


def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode."""
    url = settings.MASTER_DATABASE_URL
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()


def do_run_migrations(connection: Connection) -> None:
    context.configure(connection=connection, target_metadata=target_metadata)

    with context.begin_transaction():
        context.run_migrations()


async def run_async_migrations() -> None:
    """Run migrations in 'online' mode using AsyncEngine."""
    configuration = config.get_section(config.config_ini_section, {})
    configuration["sqlalchemy.url"] = settings.MASTER_DATABASE_URL

    connectable = async_engine_from_config(
        configuration,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    async with connectable.connect() as connection:
        await connection.run_sync(do_run_migrations)

    await connectable.dispose()


def run_migrations_online() -> None:
    """Run migrations in 'online' mode."""
    asyncio.run(run_async_migrations())


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
