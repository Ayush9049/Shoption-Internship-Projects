from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field, ConfigDict
from app.modules.owner_portal.models import OwnerRole
from app.modules.registration.models import RegistrationStatus
from app.modules.registration.schemas import RegistrationResponse


class OwnerLoginRequest(BaseModel):
    """Login credentials for internal owner portal staff."""
    email: EmailStr
    password: str = Field(..., min_length=1)


class OwnerUserResponse(BaseModel):
    """Internal user summary."""
    id: int
    name: str
    email: EmailStr
    role: OwnerRole
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    """JWT response payload upon successful authentication."""
    access_token: str
    token_type: str = "bearer"
    user: OwnerUserResponse


class RegistrationRejectRequest(BaseModel):
    """Payload for rejecting a registration request."""
    reason: str = Field(..., min_length=3, max_length=1000, description="Reason for rejection")


class RegistrationApproveResponse(BaseModel):
    """Response returned upon successful approval and provisioning execution."""
    message: str
    organization_id: int
    org_code: str
    tenant_db_name: str
    setup_link_sent_to: EmailStr
    setup_invite_expires_at: datetime


class RegistrationPaginatedListResponse(BaseModel):
    """Paginated list response for registration requests."""
    items: List[RegistrationResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class VerificationPlanQuotaItem(BaseModel):
    plan_id: int
    plan_name: str
    allocated_seats: int


class OrganizationVerificationItem(BaseModel):
    organization_id: int
    org_name: str
    org_code: str
    contact_name: Optional[str] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    gst_number: str
    verification_status: str
    is_verified: bool
    plan_assignment_locked: bool
    rejection_reason: Optional[str] = None
    rejected_at: Optional[datetime] = None
    verified_at: Optional[datetime] = None
    invoice_no: Optional[str] = None
    amount_paid: Optional[float] = None
    plan_quotas: List[VerificationPlanQuotaItem] = []
    created_at: datetime


class OrganizationVerifyResponse(BaseModel):
    message: str
    organization_id: int
    org_code: str
    verification_status: str
    is_verified: bool
    plan_assignment_locked: bool
    rejection_reason: Optional[str] = None


class OrganizationRejectRequest(BaseModel):
    """Payload for rejecting / declining an organization's verification."""
    reason: str = Field(..., min_length=3, max_length=1000, description="Reason for declining organization verification")


class OrganizationRejectResponse(BaseModel):
    """Response returned upon declining organization verification."""
    message: str
    organization_id: int
    org_code: str
    verification_status: str
    is_verified: bool
    plan_assignment_locked: bool
    rejection_reason: str


class OrganizationVerificationDecisionRequest(BaseModel):
    """Optional payload for POST /owner/organizations/{id}/verify accepting action and reason."""
    action: Optional[str] = Field("accept", description="Verification decision: 'accept'/'approve' or 'reject'/'decline'")
    reason: Optional[str] = Field(None, max_length=1000, description="Reason if action is reject/decline")


