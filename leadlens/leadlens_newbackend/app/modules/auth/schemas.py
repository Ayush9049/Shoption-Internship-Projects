from typing import Optional
from pydantic import BaseModel, EmailStr, Field


class LoginRequest(BaseModel):
    """Payload submitted by tenant client users to authenticate."""
    email: EmailStr
    password: str = Field(..., min_length=1, description="Account password or temporary password")
    org_code: Optional[str] = Field(None, max_length=50, description="Optional organization code")
    device_label: Optional[str] = Field(None, description="Optional label describing the client device")


class LoginResponse(BaseModel):
    """Returned upon successful credential check."""
    access_token: str
    token_type: str = "bearer"
    must_change_password: bool
    org_code: Optional[str] = None
    org_id: Optional[int] = None
    refresh_token: Optional[str] = None


class RefreshTokenRequest(BaseModel):
    """Payload for rotating access and refresh tokens."""
    org_code: str = Field(..., min_length=1, max_length=50, description="Organization code")
    refresh_token: str = Field(..., min_length=1, description="Opaque refresh token")


class RefreshTokenResponse(BaseModel):
    """Returned upon successful token refresh."""
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class LogoutRequest(BaseModel):
    """Optional payload to revoke a specific refresh token upon logout."""
    org_code: Optional[str] = None
    refresh_token: Optional[str] = None


class ChangePasswordRequest(BaseModel):
    """Payload submitted to update account password."""
    current_password: str = Field(..., min_length=1, description="Current temporary or active password")
    new_password: str = Field(..., min_length=8, max_length=128, description="New password meeting policy (min 8 chars, 1 letter, 1 digit)")


class ChangePasswordResponse(BaseModel):
    """Returned upon successful password update, providing full access token."""
    access_token: str
    token_type: str = "bearer"
    message: str


# ==============================================================================
# DUAL AUTH & OTP LOGIN SCHEMAS
# ==============================================================================

class SendLoginOtpRequest(BaseModel):
    """Payload to request an OTP code for passwordless or first-time admin login."""
    email: EmailStr = Field(..., description="Registered account email address")


class SendLoginOtpResponse(BaseModel):
    """Response returned upon dispatching login OTP."""
    message: str
    email: EmailStr
    expires_in_seconds: int = 600


class VerifyLoginOtpRequest(BaseModel):
    """Payload to verify 6-digit login OTP."""
    email: EmailStr = Field(..., description="Registered account email address")
    code: str = Field(..., min_length=4, max_length=10, description="6-digit verification code")


class VerifyLoginOtpResponse(BaseModel):
    """Response returned upon OTP verification."""
    verified: bool
    first_time_login: bool
    setup_token: Optional[str] = None
    access_token: Optional[str] = None
    refresh_token: Optional[str] = None
    token_type: Optional[str] = "bearer"
    org_code: Optional[str] = None
    org_id: Optional[int] = None
    message: str


class SetInitialPasswordRequest(BaseModel):
    """Payload submitted by first-time admin to establish permanent password."""
    setup_token: str = Field(..., description="Scoped setup token from /auth/verify-login-otp")
    password: str = Field(..., min_length=8, max_length=128, description="New password meeting policy (min 8 chars, 1 letter, 1 digit)")
    confirm_password: str = Field(..., min_length=8, max_length=128, description="Confirm new password matching above")


class CheckEmailRequest(BaseModel):
    """Payload to check user existence and authentication status."""
    email: EmailStr = Field(..., description="Email address to check")


class CheckEmailResponse(BaseModel):
    """Response returned indicating whether user exists and what auth method to prompt."""
    exists: bool = Field(..., description="True if account or onboarding session exists")
    email: str
    first_time_user: bool = Field(False, description="True if password is not set yet (prompt OTP & set password)")
    password_set: bool = Field(False, description="True if password has been established (prompt password login)")
    auth_method: str = Field("password", description="'otp' for first-time setup or 'password' for regular login, 'none' if user not found")
    org_code: Optional[str] = Field(None, description="Organization code linked to user")
    org_name: Optional[str] = Field(None, description="Organization name linked to user")
    message: str



