"""
Batch normalization script for call_logs.phone_number across all provisioned tenant databases.

How tenant migrations are executed:
Tenant migrations in LeadLens use Alembic with the configuration in `alembic/tenant/`
where target tenant connection strings are passed via runtime `-x tenant_url=<url>` arguments.

This script iterates through all `tenant_databases` registered in the Master Database,
opens an async session for each tenant DB, and normalizes all existing `call_logs.phone_number`
rows in batches using `normalize_phone()`.
"""

import asyncio
import logging
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker

from app.core.database import AsyncMasterSessionLocal
from app.modules.organizations.models import TenantDatabase, ProvisioningStatus
from app.shared.phone import normalize_phone

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("tenant_migration_phone_norm")

BATCH_SIZE = 500


async def migrate_tenant_phone_numbers(db_url: str, tenant_id: int):
    logger.info(f"Starting phone normalization for Tenant ID {tenant_id}...")
    engine = create_async_engine(db_url, echo=False)
    session_factory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with session_factory() as session:
        # Fetch call logs with phone numbers
        # Raw SQL or text to avoid model dependency issues during standalone migrations
        from sqlalchemy import text
        offset = 0
        total_updated = 0

        while True:
            res = await session.execute(
                text("SELECT id, phone_number FROM call_logs ORDER BY id LIMIT :limit OFFSET :offset"),
                {"limit": BATCH_SIZE, "offset": offset},
            )
            rows = res.fetchall()
            if not rows:
                break

            for call_id, phone_raw in rows:
                norm_phone = normalize_phone(phone_raw)
                if norm_phone != phone_raw:
                    await session.execute(
                        text("UPDATE call_logs SET phone_number = :norm_phone WHERE id = :call_id"),
                        {"norm_phone": norm_phone, "call_id": call_id},
                    )
                    total_updated += 1

            await session.commit()
            offset += len(rows)
            logger.info(f"Tenant {tenant_id}: Processed {offset} call logs, updated {total_updated} rows...")

    await engine.dispose()
    logger.info(f"Completed phone normalization for Tenant ID {tenant_id}. Total updated: {total_updated}")


async def main():
    logger.info("Fetching all provisioned tenant databases from Master DB...")
    async with AsyncMasterSessionLocal() as master_session:
        stmt = select(TenantDatabase).where(TenantDatabase.provisioning_status == ProvisioningStatus.READY)
        res = await master_session.execute(stmt)
        tenants = res.scalars().all()

        if not tenants:
            logger.info("No active tenant databases found.")
            return

        for tenant in tenants:
            # Build connection string from db_server and db_name
            db_url = f"postgresql+asyncpg://postgres:postgres@{tenant.db_server}:5432/{tenant.db_name}"
            try:
                await migrate_tenant_phone_numbers(db_url, tenant.organization_id)
            except Exception as e:
                logger.error(f"Failed to normalize phone numbers for Tenant ID {tenant.organization_id}: {e}")


if __name__ == "__main__":
    asyncio.run(main())
