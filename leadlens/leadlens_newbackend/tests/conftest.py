import os
import pytest
import pytest_asyncio
from typing import AsyncGenerator
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession

# Override settings environment variables BEFORE importing app core
os.environ["MASTER_DATABASE_URL"] = "sqlite+aiosqlite:///./test_master.db"
os.environ["TENANT_DATABASE_URL_TEMPLATE"] = "sqlite+aiosqlite:///./test_tenant_{db_name}.db"
os.environ["PROVISIONING_STRATEGY"] = "dynamic"
os.environ["EMAIL_PROVIDER"] = "console"
os.environ["JWT_SECRET"] = "test-jwt-secret-key-12345"

os.environ["REQUIRE_EMAIL_VERIFICATION"] = "false"

from app.core.config import settings
settings.EMAIL_PROVIDER = "console"
settings.REQUIRE_EMAIL_VERIFICATION = False
settings.MASTER_DATABASE_URL = "sqlite+aiosqlite:///./test_master.db"
settings.TENANT_DATABASE_URL_TEMPLATE = "sqlite+aiosqlite:///./test_tenant_{db_name}.db"
settings.PROVISIONING_STRATEGY = "dynamic"
from app.core.database import MasterBase, get_master_db
from app.core.security import hash_password
from app.modules.owner_portal.models import OwnerUser, OwnerRole
from app.modules.directory.models import UserDirectory
from app.modules.registration.models import EmailVerification, RegistrationRequest
from app.modules.auth.models import LoginOtp
from app.modules.payment_flow.models import OrganizationPlanQuota
from app.main import app

# Async Engine for test Master DB
test_engine = create_async_engine(settings.MASTER_DATABASE_URL, echo=False)
TestMasterSessionLocal = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)


def _clean_test_dbs():
    for fname in os.listdir("."):
        if (fname.startswith("test_") or fname.startswith("leadlens_tenant_")) and fname.endswith(".db"):
            try:
                os.remove(fname)
            except OSError:
                pass


@pytest_asyncio.fixture(scope="session", autouse=True)
async def setup_test_database():
    """Build master schema before tests and cleanup after session."""
    _clean_test_dbs()
    async with test_engine.begin() as conn:
        await conn.run_sync(MasterBase.metadata.drop_all)
        await conn.run_sync(MasterBase.metadata.create_all)

    # Seed owner users
    async with TestMasterSessionLocal() as session:
        owner = OwnerUser(
            name="Super Owner",
            email="owner@leadlens.io",
            password_hash=hash_password("password123"),
            role=OwnerRole.OWNER,
        )
        reviewer = OwnerUser(
            name="Junior Reviewer",
            email="reviewer@leadlens.io",
            password_hash=hash_password("password123"),
            role=OwnerRole.REVIEWER,
        )
        session.add_all([owner, reviewer])
        await session.commit()

    yield

    async with test_engine.begin() as conn:
        await conn.run_sync(MasterBase.metadata.drop_all)
    await test_engine.dispose()
    
    _clean_test_dbs()


@pytest_asyncio.fixture
async def db_session() -> AsyncGenerator[AsyncSession, None]:
    async with TestMasterSessionLocal() as session:
        yield session


@pytest_asyncio.fixture
async def client() -> AsyncGenerator[AsyncClient, None]:
    async def _get_test_db():
        async with TestMasterSessionLocal() as session:
            yield session

    from app.shared.email.factory import get_email_service
    from app.shared.email.console_provider import ConsoleEmailService
    app.dependency_overrides[get_master_db] = _get_test_db
    app.dependency_overrides[get_email_service] = lambda: ConsoleEmailService()

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test"
    ) as ac:
        yield ac

    app.dependency_overrides.clear()
