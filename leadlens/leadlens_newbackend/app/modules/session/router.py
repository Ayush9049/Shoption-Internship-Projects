from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_master_db, tenant_db_manager
from app.modules.auth.dependencies import get_tenant_token_payload
from app.modules.session.schemas import SessionResponse
from app.modules.session.service import get_user_session
from app.shared.exceptions import UnauthorizedError

router = APIRouter(prefix="/admin", tags=["Session"])


async def get_tenant_db_for_session(
    payload: dict = Depends(get_tenant_token_payload),
    master_session: AsyncSession = Depends(get_master_db),
):
    if payload.get("scope") == "password_reset_only":
        yield None
        return

    org_id = payload.get("tenant_id") or payload.get("org_id")
    org_code = payload.get("org_code")

    if org_id is not None:
        tenant_session = await tenant_db_manager.get_tenant_session_by_org_id(int(org_id), master_session)
    elif org_code:
        tenant_session = await tenant_db_manager.get_tenant_session_by_org_code(str(org_code), master_session)
    else:
        raise UnauthorizedError("Invalid token payload: missing organization identifier", code="INVALID_TOKEN")

    async with tenant_session:
        try:
            yield tenant_session
            await tenant_session.commit()
        except Exception:
            await tenant_session.rollback()
            raise


@router.get(
    "/session",
    response_model=SessionResponse,
    response_model_exclude_none=True,
    summary="Get user identity, permissions, organization state, and next step",
)
async def get_session(
    payload: dict = Depends(get_tenant_token_payload),
    master_db: AsyncSession = Depends(get_master_db),
    tenant_db: AsyncSession = Depends(get_tenant_db_for_session),
):
    return await get_user_session(master_db, tenant_db, payload)
