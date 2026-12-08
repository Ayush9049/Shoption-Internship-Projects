from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_master_db
from app.modules.registration.schemas import (
    CheckGstResponse,
    RegistrationCreate,
    RegistrationResponse,
    RegistrationStatusResponse,
    SendOtpRequest,
    SendOtpResponse,
    VerifyOtpRequest,
    VerifyOtpResponse,
)
from app.modules.registration.service import (
    check_gst_availability,
    create_registration_request,
    get_registration_by_id,
    send_registration_otp,
    verify_registration_otp,
)

router = APIRouter(prefix="", tags=["Public Registration"])


@router.get(
    "/register/check-gst",
    response_model=CheckGstResponse,
    status_code=status.HTTP_200_OK,
    summary="Check GST number validity and availability",
)
async def check_gst_endpoint(
    gst_number: str = Query(..., description="15-character GSTIN (e.g. 27ABCDE1234F1Z5)"),
    db: AsyncSession = Depends(get_master_db),
):
    """
    Checks if a GST number has valid format and is available for registration.
    Returns available=True if available, or available=False with error message.
    """
    return await check_gst_availability(db=db, gst_number=gst_number)


@router.post(
    "/register/send-otp",
    response_model=SendOtpResponse,
    status_code=status.HTTP_200_OK,
    summary="Send OTP verification code to official email",
)
async def send_otp_endpoint(
    payload: SendOtpRequest,
    db: AsyncSession = Depends(get_master_db),
):
    """
    Validates that the email is unique,
    generates a 6-digit numeric OTP, records it in the Master DB, and emails it to the user.
    """
    return await send_registration_otp(
        db=db,
        email=payload.email,
    )


@router.post(
    "/register/verify-otp",
    response_model=VerifyOtpResponse,
    status_code=status.HTTP_200_OK,
    summary="Verify the 6-digit OTP code sent to official email",
)
async def verify_otp_endpoint(
    payload: VerifyOtpRequest,
    db: AsyncSession = Depends(get_master_db),
):
    """
    Verifies the OTP code submitted by the user.
    On success, marks the email as verified and returns a signed verification token.
    """
    return await verify_registration_otp(
        db=db,
        email=payload.email,
        code=payload.code,
    )


@router.post(
    "/register",
    response_model=RegistrationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit prospective client registration request",
)
async def register_client(
    payload: RegistrationCreate,
    db: AsyncSession = Depends(get_master_db),
):
    """
    Public API endpoint for prospective clients to submit an organization registration request.
    Enforces unique GST number, unique email address, and prior OTP email verification.
    Creates a registration record in 'pending' status for review by the owner team.
    """
    req = await create_registration_request(db, payload)
    return req


@router.get(
    "/register/status/{request_id}",
    response_model=RegistrationStatusResponse,
    summary="Check status of a submitted registration request",
)
async def check_registration_status(
    request_id: int,
    db: AsyncSession = Depends(get_master_db),
):
    """
    Public API endpoint allowing clients to check the current review status of their application.
    """
    req = await get_registration_by_id(db, request_id)
    return RegistrationStatusResponse(
        request_id=req.id,
        org_name=req.org_name,
        email=req.email,
        status=req.status,
        rejection_reason=req.rejection_reason,
        created_at=req.created_at,
        reviewed_at=req.reviewed_at,
    )
