from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete, update, func
from app.modules.directory.models import UserDirectory


async def get_user_directory_entry(
    master_db: AsyncSession,
    email: str,
) -> Optional[UserDirectory]:
    """Looks up a user directory entry by lowercased email in the Master DB."""
    email_clean = email.strip().lower()
    stmt = select(UserDirectory).where(func.lower(UserDirectory.email) == email_clean)
    res = await master_db.execute(stmt)
    return res.scalar_one_or_none()


async def upsert_user_directory_entry(
    master_db: AsyncSession,
    email: str,
    organization_id: int,
    org_code: str,
    tenant_user_id: int,
    role: str = "employee",
) -> UserDirectory:
    """
    Inserts or updates a user directory mapping in the Master DB.
    Guarantees lowercased email storage for case-insensitive login.
    """
    email_clean = email.strip().lower()
    clean_org_code = org_code.strip()
    role_str = str(role).lower()

    entry = await get_user_directory_entry(master_db, email_clean)
    if entry:
        entry.organization_id = organization_id
        entry.org_code = clean_org_code
        entry.tenant_user_id = tenant_user_id
        entry.role = role_str
        await master_db.flush()
        return entry

    new_entry = UserDirectory(
        email=email_clean,
        organization_id=organization_id,
        org_code=clean_org_code,
        tenant_user_id=tenant_user_id,
        role=role_str,
    )
    master_db.add(new_entry)
    await master_db.flush()
    return new_entry


async def delete_user_directory_entry(
    master_db: AsyncSession,
    email: str,
) -> bool:
    """Removes a user directory entry by email."""
    email_clean = email.strip().lower()
    stmt = delete(UserDirectory).where(func.lower(UserDirectory.email) == email_clean)
    res = await master_db.execute(stmt)
    await master_db.flush()
    return res.rowcount > 0


async def update_user_directory_email(
    master_db: AsyncSession,
    old_email: str,
    new_email: str,
) -> bool:
    """Updates the login email address in the Master DB user directory."""
    old_clean = old_email.strip().lower()
    new_clean = new_email.strip().lower()
    stmt = (
        update(UserDirectory)
        .where(func.lower(UserDirectory.email) == old_clean)
        .values(email=new_clean)
    )
    res = await master_db.execute(stmt)
    await master_db.flush()
    return res.rowcount > 0
