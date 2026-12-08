import asyncio
import logging
from sqlalchemy import select

from app.core.database import AsyncMasterSessionLocal, tenant_db_manager
from app.modules.hierarchy.service import seed_permissions
from app.modules.organizations.models import Organization, OrganizationStatus, TenantDatabase, ProvisioningStatus

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("backfill_permissions")


async def backfill_tenant_permissions():
    """Loops over all existing active tenant DBs and ensures fixed permissions catalog is seeded."""
    logger.info("Starting permission catalog backfill across all tenant databases...")
    async with AsyncMasterSessionLocal() as master_session:
        stmt = (
            select(Organization, TenantDatabase)
            .join(TenantDatabase, Organization.id == TenantDatabase.organization_id)
            .where(
                Organization.status == OrganizationStatus.ACTIVE,
                TenantDatabase.provisioning_status == ProvisioningStatus.READY,
            )
        )
        res = await master_session.execute(stmt)
        rows = res.fetchall()
        logger.info(f"Found {len(rows)} active tenant database(s) for backfill.")

        for org, tdb in rows:
            try:
                sessionmaker = tenant_db_manager.get_tenant_sessionmaker(tdb.db_server, tdb.db_name)
                async with sessionmaker() as tenant_session:
                    await seed_permissions(tenant_session)
                    from app.modules.master_settings.repository import MasterSettingsRepository
                    await MasterSettingsRepository.seed_default_definitions(tenant_session)
                    await tenant_session.commit()
                logger.info(f"Successfully backfilled permissions and master settings for Org ID {org.id} ({org.org_code})")
            except Exception as e:
                logger.error(f"Failed to backfill permissions for Org ID {org.id}: {str(e)}")

    logger.info("Permission catalog backfill complete.")


if __name__ == "__main__":
    asyncio.run(backfill_tenant_permissions())
