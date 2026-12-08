"""
Centralized Database Resolution & Multi-Tenant Engine Cache for LeadLens.

Architecture:
- Master database stores organization and tenant database metadata.
- Each tenant has a separate PostgreSQL database.
- Tenant engines and session factories are cached by connection URL.
"""

import logging
import re
from typing import AsyncGenerator, Dict

from sqlalchemy import select
from sqlalchemy.engine import make_url
from sqlalchemy.engine.url import URL
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from app.core.config import settings
from app.shared.exceptions import NotFoundError, ValidationError


logger = logging.getLogger(__name__)


# --------------------------------------------------
# SQLAlchemy declarative bases
# --------------------------------------------------

class MasterBase(DeclarativeBase):
    """Base for master database models."""

    pass


class TenantBase(DeclarativeBase):
    """Base for tenant database models."""

    pass


# --------------------------------------------------
# Master database engine and session factory
# --------------------------------------------------

def _get_connect_args(database_url: str) -> dict:
    """Return connection arguments appropriate for the database URL."""

    if "postgresql" in database_url.lower() or "asyncpg" in database_url.lower():
        return {
            "server_settings": {
                "timezone": "Asia/Kolkata",
                "statement_timeout": "30000",
                "idle_in_transaction_session_timeout": "15000",
            }
        }

    if "sqlite" in database_url.lower():
        return {
            "timeout": 30.0,
            "check_same_thread": False,
        }

    return {}


def _get_engine_options(database_url: str) -> dict:
    """Return robust engine configuration options tuned for PostgreSQL pools."""
    opts = {
        "echo": False,
        "pool_pre_ping": True,
        "connect_args": _get_connect_args(database_url),
    }
    if "sqlite" not in database_url.lower():
        opts.update({
            "pool_size": 10,
            "max_overflow": 20,
            "pool_timeout": 10.0,
            "pool_recycle": 1800,
        })
    return opts


master_engine: AsyncEngine = create_async_engine(
    settings.MASTER_DATABASE_URL,
    **_get_engine_options(settings.MASTER_DATABASE_URL),
)

AsyncMasterSessionLocal = async_sessionmaker(
    bind=master_engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
)


async def get_master_db() -> AsyncGenerator[AsyncSession, None]:
    """Yield a master database session and roll back on exceptions."""

    async with AsyncMasterSessionLocal() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise


# --------------------------------------------------
# Tenant database manager
# --------------------------------------------------

class TenantDatabaseManager:
    """
    Resolves tenant database URLs and caches engines/session factories.

    db_server may contain:
    - An empty value or "pending".
    - A complete URL template containing {db_name}.
    - A SQLite file or SQLite connection string.
    - A complete PostgreSQL URL whose database path will be replaced.
    - A hostname or other non-URL value, in which case the configured
      TENANT_DATABASE_URL_TEMPLATE is used.
    """

    def __init__(self) -> None:
        self._engine_cache: Dict[str, AsyncEngine] = {}
        self._sessionmaker_cache: Dict[
            str, async_sessionmaker[AsyncSession]
        ] = {}

    @staticmethod
    def _validate_db_name(db_name: str) -> str:
        """Reject empty or unsafe PostgreSQL database names."""

        if not isinstance(db_name, str):
            raise ValueError("Tenant database name must be a string.")

        db_name = db_name.strip()

        # Adjust this pattern only if your naming convention requires
        # other characters. This intentionally rejects slashes and URLs.
        if not re.fullmatch(r"[A-Za-z0-9_]+", db_name):
            raise ValueError(
                f"Invalid tenant database name: {db_name!r}. "
                "Use only letters, numbers, and underscores."
            )

        return db_name

    @staticmethod
    def _render_url(url: URL) -> str:
        """Render a SQLAlchemy URL without losing its password."""

        return url.render_as_string(hide_password=False)

    def get_tenant_url(self, db_server: str, db_name: str) -> str:
        """Build the connection URL for the specified tenant database."""

        db_name = self._validate_db_name(db_name)
        template = settings.TENANT_DATABASE_URL_TEMPLATE

        if not template:
            raise ValueError(
                "TENANT_DATABASE_URL_TEMPLATE is not configured."
            )

        # No tenant server URL has been recorded yet.
        if not db_server or db_server.strip().lower() == "pending":
            if "{db_name}" not in template:
                raise ValueError(
                    "TENANT_DATABASE_URL_TEMPLATE must contain "
                    "the {db_name} placeholder."
                )

            return template.format(db_name=db_name)

        db_server = db_server.strip()

        # An explicitly stored URL template.
        if "{db_name}" in db_server:
            return db_server.format(db_name=db_name)

        # Support SQLite / local file databases
        if db_name in db_server or db_server.endswith(".db"):
            return db_server

        if db_server.startswith(("sqlite://", "sqlite+aiosqlite://")):
            return f"{db_server.rstrip('/')}/{db_name}.db"

        # A complete database URL: replace the database path instead
        # of appending another path to it.
        if db_server.startswith(
            ("postgresql://", "postgresql+asyncpg://")
        ):
            try:
                parsed_url = make_url(db_server)
            except Exception as exc:
                raise ValueError(
                    "The stored tenant database URL is invalid."
                ) from exc

            if parsed_url.drivername not in (
                "postgresql",
                "postgresql+asyncpg",
            ):
                raise ValueError(
                    "The tenant URL must use PostgreSQL."
                )

            tenant_url = parsed_url.set(database=db_name)
            return self._render_url(tenant_url)

        # db_server is not a complete URL. Use the central URL template.
        if "{db_name}" not in template:
            raise ValueError(
                "TENANT_DATABASE_URL_TEMPLATE must contain "
                "the {db_name} placeholder."
            )

        return template.format(db_name=db_name)

    def get_tenant_engine(self, db_url: str) -> AsyncEngine:
        """Get a cached tenant engine or create one."""

        if db_url not in self._engine_cache:
            # Never log the full URL because it can contain credentials.
            logger.info("Initializing a tenant database engine.")

            engine = create_async_engine(
                db_url,
                **_get_engine_options(db_url),
            )

            self._engine_cache[db_url] = engine
            self._sessionmaker_cache[db_url] = async_sessionmaker(
                bind=engine,
                class_=AsyncSession,
                expire_on_commit=False,
                autoflush=False,
            )

        return self._engine_cache[db_url]

    def get_tenant_sessionmaker(
        self,
        db_server: str,
        db_name: str,
    ) -> async_sessionmaker[AsyncSession]:
        """Return the cached session factory for a tenant."""

        db_url = self.get_tenant_url(db_server, db_name)
        self.get_tenant_engine(db_url)

        return self._sessionmaker_cache[db_url]

    async def get_tenant_session_by_org_id(
        self,
        organization_id: int,
        master_session: AsyncSession,
    ) -> AsyncSession:
        """Resolve a READY tenant database from master metadata."""

        from app.modules.organizations.models import (
            ProvisioningStatus,
            TenantDatabase,
        )

        stmt = select(TenantDatabase).where(
            TenantDatabase.organization_id == organization_id
        )

        result = await master_session.execute(stmt)
        tenant_db_info = result.scalar_one_or_none()

        if tenant_db_info is None:
            raise NotFoundError(
                "No tenant database configuration found for "
                f"Organization ID {organization_id}"
            )

        if (
            tenant_db_info.provisioning_status
            != ProvisioningStatus.READY
        ):
            status_value = getattr(
                tenant_db_info.provisioning_status,
                "value",
                str(tenant_db_info.provisioning_status),
            )

            raise ValidationError(
                f"Tenant database for Organization ID {organization_id} "
                f"is not ready. Current status: {status_value}"
            )

        session_factory = self.get_tenant_sessionmaker(
            tenant_db_info.db_server,
            tenant_db_info.db_name,
        )

        return session_factory()

    async def get_tenant_session_by_org_code(
        self,
        org_code: str,
        master_session: AsyncSession,
    ) -> AsyncSession:
        """Resolve an organization by code, then its tenant session."""

        from app.modules.organizations.models import Organization

        clean_code = str(org_code).strip()

        stmt = select(Organization).where(
            Organization.org_code == clean_code
        )

        result = await master_session.execute(stmt)
        organization = result.scalar_one_or_none()

        if organization is None:
            raise NotFoundError(
                f"Organization with code '{clean_code}' not found"
            )

        return await self.get_tenant_session_by_org_id(
            organization.id,
            master_session,
        )

    async def close_all(self) -> None:
        """Dispose cached engines and clear their session factories."""

        logger.info("Closing cached tenant database engines.")

        for engine in self._engine_cache.values():
            await engine.dispose()

        self._engine_cache.clear()
        self._sessionmaker_cache.clear()


# --------------------------------------------------
# Shared tenant database manager
# --------------------------------------------------

tenant_db_manager = TenantDatabaseManager()
