"""
Tenant Database Provisioning Service & Pluggable Strategy Pattern.

ARCHITECTURE RATIONALE (Pluggable Provisioning):
------------------------------------------------
Provisioning a new client environment requires creating an isolated database and populating
it with the client DB schema (`TenantBase`).

Depending on deployment tier or development environment, database creation may vary:
1. Dynamic Provisioning (`DynamicPostgresProvisioner`):
   Automatically executes `CREATE DATABASE <db_name>` on the database cluster,
   connects to the newly created physical database, and executes schema creation / Alembic migrations.
2. Pooled Provisioning (`PooledDatabaseProvisioner`):
   Selects from a pre-allocated pool of empty database instances or file-backed databases (e.g. SQLite in test environments).

By abstracting this logic behind `BaseDatabaseProvisioner`, the application can easily swap
cloud provisioners (e.g. AWS RDS API, GCP Cloud SQL API, or Kubernetes operators) without modifying
core business domain workflows.
"""

import logging
from abc import ABC, abstractmethod
from typing import Tuple, Any
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from app.core.config import settings
from app.core.database import TenantBase, tenant_db_manager
from app.modules.hierarchy.service import seed_permissions
from app.modules.organizations.models import Organization, OrganizationStatus, TenantDatabase, ProvisioningStatus
from app.shared.exceptions import ConflictError

logger = logging.getLogger(__name__)


async def _initialize_and_seed_tenant_db(tenant_engine) -> None:
    """Applies schema tables and seeds permission catalog for a newly provisioned tenant DB."""
    # Ensure all tenant domain models are loaded so TenantBase.metadata registers all tables
    import app.modules.tenant_users.models  # noqa: F401
    import app.modules.hierarchy.models  # noqa: F401
    import app.modules.call_sync.models  # noqa: F401
    import app.modules.autodialer.models  # noqa: F401
    import app.modules.master_settings.models  # noqa: F401
    import app.modules.whatsapp.models  # noqa: F401
    async with tenant_engine.begin() as conn:
        await conn.run_sync(TenantBase.metadata.create_all)
    
    sessionmaker = async_sessionmaker(bind=tenant_engine, expire_on_commit=False, autoflush=False)
    async with sessionmaker() as session:
        await seed_permissions(session)
        from app.modules.master_settings.repository import MasterSettingsRepository
        await MasterSettingsRepository.seed_default_definitions(session)
        from app.modules.crm_stages.repository import LeadStageRepository
        await LeadStageRepository.seed_default_stages(session)
        await session.commit()


class BaseDatabaseProvisioner(ABC):
    """Abstract Strategy interface for client database provisioning."""

    @abstractmethod
    async def provision_tenant_db(self, organization_id: int, org_code: str) -> Tuple[str, str]:
        """
        Provisions a physical database for a tenant organization.
        
        Returns:
            Tuple[str, str]: (db_server connection string, db_name)
        """
        pass


class DynamicPostgresProvisioner(BaseDatabaseProvisioner):
    """
    Dynamic database provisioner that creates a physical PostgreSQL (or SQLite for dev) database,
    and applies client schema tables onto the new database.
    """

    async def provision_tenant_db(self, organization_id: int, org_code: str) -> Tuple[str, str]:
        db_name = f"leadlens_tenant_{org_code.lower()}"
        db_server = settings.TENANT_DATABASE_URL_TEMPLATE.split("/{db_name}")[0]

        # Handle SQLite fallback for local test environments
        if "sqlite" in settings.MASTER_DATABASE_URL.lower():
            if "{db_name}" in settings.TENANT_DATABASE_URL_TEMPLATE:
                db_server_sqlite = settings.TENANT_DATABASE_URL_TEMPLATE.format(db_name=db_name)
            else:
                db_server_sqlite = f"sqlite+aiosqlite:///./{db_name}.db"
            logger.info(f"SQLite detected in master URL. Creating SQLite tenant file database: {db_server_sqlite}")
            tenant_engine = create_async_engine(db_server_sqlite, echo=False)
            await _initialize_and_seed_tenant_db(tenant_engine)
            await tenant_engine.dispose()
            return db_server_sqlite, db_name

        # Standard PostgreSQL Dynamic Provisioning
        # Connect to template/default postgres DB to issue CREATE DATABASE statement
        admin_url = db_server.replace("/leadlens_master", "/postgres") if "/leadlens_master" in db_server else f"{db_server}/postgres"
        admin_engine = create_async_engine(admin_url, isolation_level="AUTOCOMMIT", echo=False)

        try:
            async with admin_engine.connect() as conn:
                # Check if DB already exists
                result = await conn.execute(
                    text("SELECT 1 FROM pg_database WHERE datname = :db_name"),
                    {"db_name": db_name}
                )
                if not result.scalar():
                    logger.info(f"Creating PostgreSQL tenant database: '{db_name}'")
                    await conn.execute(text(f'CREATE DATABASE "{db_name}"'))
        finally:
            await admin_engine.dispose()

        # Connect to newly created tenant DB and execute TenantBase schema creation & seeding
        tenant_url = settings.TENANT_DATABASE_URL_TEMPLATE.format(db_name=db_name)
        tenant_engine = create_async_engine(tenant_url, echo=False)
        try:
            await _initialize_and_seed_tenant_db(tenant_engine)
            logger.info(f"Tenant schema successfully initialized & seeded for '{db_name}'")
        finally:
            await tenant_engine.dispose()

        return db_server, db_name


class PooledDatabaseProvisioner(BaseDatabaseProvisioner):
    """
    Pooled provisioner for environments with pre-allocated tenant databases.
    """

    async def provision_tenant_db(self, organization_id: int, org_code: str) -> Tuple[str, str]:
        db_name = f"leadlens_pool_{organization_id}"
        db_server = settings.TENANT_DATABASE_URL_TEMPLATE.split("/{db_name}")[0]
        
        tenant_url = settings.TENANT_DATABASE_URL_TEMPLATE.format(db_name=db_name)
        if "sqlite" in settings.MASTER_DATABASE_URL.lower():
            tenant_url = f"sqlite+aiosqlite:///./{db_name}.db"
            db_server = tenant_url

        tenant_engine = create_async_engine(tenant_url, echo=False)
        await _initialize_and_seed_tenant_db(tenant_engine)
        await tenant_engine.dispose()

        return db_server, db_name


def get_database_provisioner() -> BaseDatabaseProvisioner:
    """Factory returning the active BaseDatabaseProvisioner implementation based on configuration."""
    if settings.PROVISIONING_STRATEGY.lower() == "pooled":
        return PooledDatabaseProvisioner()
    return DynamicPostgresProvisioner()


async def create_organization_record(
    master_session: AsyncSession,
    registration_req: Any,
) -> Organization:
    """
    Generates a unique org_code (e.g. ORG1001) and creates an Organization record in status = SETUP.
    Transfers company metadata and registered address fields from registration_req.
    """
    import secrets
    from sqlalchemy import select
    result = await master_session.execute(select(Organization.org_code))
    existing_codes = set(result.scalars().all())
    for obj in master_session.new:
        if isinstance(obj, Organization) and getattr(obj, "org_code", None):
            existing_codes.add(obj.org_code)

    counter = 1001
    while f"ORG{counter}" in existing_codes:
        counter += 1
    org_code = f"ORG{counter}"

    org = Organization(
        org_name=registration_req.org_name,
        legal_name=registration_req.legal_name,
        business_type=registration_req.business_type,
        industry=registration_req.industry,
        cin=registration_req.cin,
        pan=registration_req.pan,
        gst_number=registration_req.gst_number,
        website=registration_req.website,
        address_line_1=registration_req.address_line_1,
        address_line_2=registration_req.address_line_2,
        city=registration_req.city,
        state=registration_req.state,
        pincode=registration_req.pincode,
        country=registration_req.country,
        org_code=org_code,
        webhook_secret=secrets.token_urlsafe(32),
        status=OrganizationStatus.SETUP,
        registration_request_id=registration_req.id
    )
    master_session.add(org)
    await master_session.flush()
    return org


async def provision_tenant_database_record(
    master_session: AsyncSession,
    organization: Organization
) -> TenantDatabase:
    """
    Executes physical database provisioning and records the connection in `tenant_databases`.
    """
    provisioner = get_database_provisioner()
    
    tenant_db_rec = TenantDatabase(
        organization_id=organization.id,
        db_server="pending",
        db_name="pending",
        provisioning_status=ProvisioningStatus.PROVISIONING
    )
    master_session.add(tenant_db_rec)
    await master_session.flush()

    try:
        db_server, db_name = await provisioner.provision_tenant_db(organization.id, organization.org_code)
        tenant_db_rec.db_server = db_server
        tenant_db_rec.db_name = db_name
        tenant_db_rec.provisioning_status = ProvisioningStatus.READY
        await master_session.flush()
        return tenant_db_rec
    except Exception as e:
        logger.error(f"Failed to provision database for org {organization.id}: {str(e)}")
        tenant_db_rec.provisioning_status = ProvisioningStatus.FAILED
        await master_session.flush()
        raise
