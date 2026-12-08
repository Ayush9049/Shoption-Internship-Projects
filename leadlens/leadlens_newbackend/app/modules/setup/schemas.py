from datetime import datetime
from pydantic import BaseModel, EmailStr, Field


class SetupInviteInfoResponse(BaseModel):
    """Returned when validating a setup token before password entry."""
    org_name: str
    email: EmailStr
    expires_at: datetime


class SetupCompleteRequest(BaseModel):
    """Payload submitted by client admin to finalize password setup."""
    password: str = Field(..., min_length=8, max_length=128, description="New administrator password (min 8 chars)")


class SetupCompleteResponse(BaseModel):
    """Success response after password set and activation."""
    message: str
    org_name: str
    email: EmailStr
