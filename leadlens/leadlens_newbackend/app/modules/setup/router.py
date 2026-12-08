from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_master_db
from app.modules.setup.schemas import (
    SetupCompleteRequest,
    SetupCompleteResponse,
    SetupInviteInfoResponse,
)
from app.modules.setup.service import complete_setup, validate_setup_token

router = APIRouter(prefix="/setup", tags=["Client Setup"])


@router.get(
    "/{token}",
    response_model=SetupInviteInfoResponse,
    summary="Validate setup token and retrieve organization info",
)
async def get_setup_invite_info(
    token: str,
    db: AsyncSession = Depends(get_master_db),
):
    """
    Public endpoint accessed when a newly approved client opens their setup link.
    Validates token validity and returns organization name and admin email to display on screen.
    """
    invite, org = await validate_setup_token(db, token)
    return SetupInviteInfoResponse(
        org_name=org.org_name,
        email=invite.email,
        expires_at=invite.expires_at,
    )


@router.post(
    "/{token}/complete",
    response_model=SetupCompleteResponse,
    status_code=status.HTTP_200_OK,
    summary="Complete client setup by setting password",
)
async def complete_client_setup(
    token: str,
    payload: SetupCompleteRequest,
    db: AsyncSession = Depends(get_master_db),
):
    """
    Public endpoint allowing newly approved client admin to finalize their password.
    Updates client user in tenant database to ACTIVE and marks organization ACTIVE.
    """
    org, email = await complete_setup(db, token, payload.password)
    return SetupCompleteResponse(
        message="Account setup completed successfully. You may now log in to your tenant portal.",
        org_name=org.org_name,
        email=email,
    )
