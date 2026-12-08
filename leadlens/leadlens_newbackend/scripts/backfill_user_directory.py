import asyncio
import logging
import argparse
from sqlalchemy import select, func

from app.core.database import AsyncMasterSessionLocal, tenant_db_manager, master_engine, MasterBase
from app.modules.directory.models import UserDirectory
from app.modules.organizations.models import Organization, OrganizationStatus, TenantDatabase, ProvisioningStatus
from app.modules.tenant_users.models import User

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("backfill_user_directory")


async def backfill_user_directory(dry_run: bool = False):
    """
    Scans all tenant databases across all organizations and mirrors existing
    users into the Master DB user_directory mapping table.
    Enables direct Email + Password login across all organizations.
    Idempotent and safe to run multiple times.
    """
    logger.info("=" * 60)
    logger.info(f"Starting User Directory Backfill {'(DRY RUN - No changes written)' if dry_run else ''}")
    logger.info("=" * 60)

    # Ensure user_directory table exists in master database
    async with master_engine.begin() as conn:
        await conn.run_sync(MasterBase.metadata.create_all)

    total_orgs = 0
    total_users_scanned = 0
    total_users_synced = 0
    total_users_skipped = 0
    errors_count = 0

    async with AsyncMasterSessionLocal() as master_session:
        # Pre-load existing entries in user_directory
        existing_stmt = select(func.lower(UserDirectory.email))
        existing_res = await master_session.execute(existing_stmt)
        existing_emails = set(existing_res.scalars().all())
        logger.info(f"Existing entries in Master DB user_directory: {len(existing_emails)}")

        # Fetch all organizations with ready databases
        stmt = (
            select(Organization, TenantDatabase)
            .join(TenantDatabase, Organization.id == TenantDatabase.organization_id)
            .where(
                Organization.status.in_([OrganizationStatus.ACTIVE, OrganizationStatus.SETUP]),
                TenantDatabase.provisioning_status == ProvisioningStatus.READY,
            )
            .order_by(Organization.id.asc())
        )
        res = await master_session.execute(stmt)
        org_rows = res.fetchall()
        total_orgs = len(org_rows)
        logger.info(f"Found {total_orgs} organization(s) ready for backfill.")

        for org, tdb in org_rows:
            org_synced = 0
            org_skipped = 0
            logger.info(f"--- Processing Org ID {org.id} | Code: '{org.org_code}' | Name: '{org.org_name}' ---")

            try:
                sessionmaker = tenant_db_manager.get_tenant_sessionmaker(tdb.db_server, tdb.db_name)
                async with sessionmaker() as tenant_session:
                    user_stmt = select(User).order_by(User.id.asc())
                    user_res = await tenant_session.execute(user_stmt)
                    users = list(user_res.scalars().all())

                    for u in users:
                        total_users_scanned += 1
                        email_clean = (u.email or "").strip().lower()

                        if not email_clean or "@" not in email_clean:
                            logger.warning(f"  [SKIP] Invalid email format: user_id={u.id}, email='{u.email}'")
                            total_users_skipped += 1
                            org_skipped += 1
                            continue

                        if email_clean in existing_emails:
                            total_users_skipped += 1
                            org_skipped += 1
                            continue

                        role_str = u.role.value if hasattr(u.role, "value") else str(u.role or "employee")

                        if not dry_run:
                            new_entry = UserDirectory(
                                email=email_clean,
                                organization_id=org.id,
                                org_code=org.org_code,
                                tenant_user_id=u.id,
                                role=role_str.lower(),
                            )
                            master_session.add(new_entry)

                        existing_emails.add(email_clean)
                        total_users_synced += 1
                        org_synced += 1

                if not dry_run:
                    await master_session.commit()

                logger.info(f"  Completed Org '{org.org_code}': {org_synced} users queued, {org_skipped} skipped.")

            except Exception as e:
                err_msg = str(e)
                if "no such table: users" in err_msg or "does not exist" in err_msg:
                    logger.warning(f"  [WARN] Skipping Org ID {org.id} ({org.org_code}): tenant users table not found or uninitialized.")
                else:
                    errors_count += 1
                    logger.error(f"  [ERROR] Failed to process Org ID {org.id} ({org.org_code}): {err_msg}")

    logger.info("=" * 60)
    logger.info("BACKFILL SUMMARY:")
    logger.info(f"  Organizations Processed : {total_orgs}")
    logger.info(f"  Total Users Scanned     : {total_users_scanned}")
    logger.info(f"  Users Synced to Master  : {total_users_synced}")
    logger.info(f"  Users Already Present   : {total_users_skipped}")
    logger.info(f"  Errors Encountered      : {errors_count}")
    logger.info("=" * 60)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Backfill users into Master DB user_directory table")
    parser.add_argument("--dry-run", action="store_true", help="Preview sync without making database changes")
    args = parser.parse_args()

    asyncio.run(backfill_user_directory(dry_run=args.dry_run))
