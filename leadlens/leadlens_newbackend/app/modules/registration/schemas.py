import re
from datetime import datetime
from typing import Optional, Any
from pydantic import BaseModel, EmailStr, Field, ConfigDict, field_validator, model_validator
from app.modules.registration.models import RegistrationStatus

# Regex Patterns for Indian Corporate Identifiers
GSTIN_REGEX = re.compile(r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$")
PAN_REGEX = re.compile(r"^[A-Z]{5}[0-9]{4}[A-Z]$")
CIN_REGEX = re.compile(r"^[UL][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$")


class CheckGstResponse(BaseModel):
    """Response returned when checking GST availability and validity."""
    gst_number: str = Field(..., description="The GST number checked")
    available: bool = Field(..., description="Whether the GST number is valid and available for registration")
    message: str = Field(..., description="Detailed status message")


class SendOtpRequest(BaseModel):
    """Payload to request an email verification code."""
    email: EmailStr = Field(..., description="Official company email address to verify")


class SendOtpResponse(BaseModel):
    """Response returned upon dispatching verification code."""
    message: str
    email: EmailStr
    expires_in_seconds: int


class VerifyOtpRequest(BaseModel):
    """Payload to verify an email verification code."""
    email: EmailStr = Field(..., description="Official company email address")
    code: str = Field(..., min_length=4, max_length=10, description="Verification code received in email")


class VerifyOtpResponse(BaseModel):
    """Response returned upon verifying verification code."""
    message: str
    verified: bool
    email: EmailStr
    verification_token: Optional[str] = None


class RegistrationCreate(BaseModel):
    """Payload submitted by prospective client on public website."""
    org_id: Optional[str] = Field(None, description="Optional custom requested organization identifier")
    org_name: str = Field(..., min_length=2, max_length=255, description="Client company or organization name")
    legal_name: Optional[str] = Field(None, max_length=255, description="Official registered legal entity name")
    business_type: Optional[str] = Field(None, max_length=100, description="Business structure (e.g. Private Limited Company)")
    industry: Optional[str] = Field(None, max_length=100, description="Industry sector (e.g. Technology)")
    cin: Optional[str] = Field(None, description="Corporate Identification Number (21 chars, e.g. U12345MH2020PTC123456)")
    pan: Optional[str] = Field(None, description="Permanent Account Number (10 chars, e.g. ABCDE1234F)")
    gst_number: str = Field(..., description="Tax / GST Identification Number (15 chars, e.g. 27ABCDE1234F1Z5)")
    website: Optional[str] = Field(None, max_length=255, description="Official company website URL")

    # Flat address details
    address_line_1: Optional[str] = Field(None, max_length=255, description="Street address line 1")
    address_line_2: Optional[str] = Field(None, max_length=255, description="Street address line 2 (optional)")
    city: Optional[str] = Field(None, max_length=100, description="City")
    state: Optional[str] = Field(None, max_length=100, description="State / Province")
    pincode: Optional[str] = Field(None, max_length=20, description="PIN / Postal code")
    country: Optional[str] = Field(default="India", max_length=100, description="Country")

    contact_name: str = Field(..., min_length=2, max_length=255, description="Primary contact full name")
    email: EmailStr = Field(..., description="Primary contact email address")
    phone: str = Field(..., min_length=7, max_length=50, description="Contact phone number")
    verification_token: Optional[str] = Field(None, description="Signed token returned by /register/verify-otp")

    @model_validator(mode="before")
    @classmethod
    def extract_flat_address(cls, data: Any) -> Any:
        if isinstance(data, dict):
            # If client passes nested registered_address, flatten it into root fields
            if "registered_address" in data and isinstance(data["registered_address"], dict):
                reg = data["registered_address"]
                for k in ["address_line_1", "address_line_2", "city", "state", "pincode", "country"]:
                    if (k not in data or data[k] is None) and k in reg:
                        data[k] = reg.get(k)
        return data

    @field_validator("gst_number")
    @classmethod
    def validate_gstin(cls, v: str) -> str:
        v_clean = v.strip().upper()
        if not GSTIN_REGEX.match(v_clean):
            raise ValueError(
                "Invalid GSTIN format. Must be a 15-character string matching pattern '27ABCDE1234F1Z5' (State code + PAN + Entity + Z + Checksum)."
            )
        return v_clean

    @field_validator("pan")
    @classmethod
    def validate_pan(cls, v: Optional[str]) -> Optional[str]:
        if v is None or not v.strip():
            return None
        v_clean = v.strip().upper()
        if not PAN_REGEX.match(v_clean):
            raise ValueError(
                "Invalid PAN format. Must be 10 characters (5 letters + 4 digits + 1 letter, e.g. ABCDE1234F)."
            )
        if v_clean[3] != 'C':
            raise ValueError(
                f"Invalid Company PAN format. The 4th character of a Company PAN must be 'C' (got '{v_clean[3]}')."
            )
        return v_clean

    @field_validator("cin")
    @classmethod
    def validate_cin(cls, v: Optional[str]) -> Optional[str]:
        if v is None or not v.strip():
            return None
        v_clean = v.strip().upper()
        if not CIN_REGEX.match(v_clean):
            raise ValueError(
                "Invalid CIN format. Must be 21 characters matching pattern 'U12345MH2020PTC123456' (Listing + Industry + State + Year + Type + RegNo)."
            )
        return v_clean

    @model_validator(mode="after")
    def validate_gstin_pan_match(self) -> "RegistrationCreate":
        """Cross-field validation: verifies the PAN embedded inside GSTIN matches company PAN."""
        if self.gst_number and len(self.gst_number) == 15:
            gst_pan = self.gst_number[2:12]

            if self.pan:
                if self.pan != gst_pan:
                    raise ValueError(
                        f"PAN portion embedded in GSTIN ('{gst_pan}') does not match provided PAN ('{self.pan}')."
                    )
            else:
                self.pan = gst_pan

        return self


class RegistrationResponse(BaseModel):
    """Full detail schema for registration requests."""
    id: int
    org_name: str
    legal_name: Optional[str] = None
    business_type: Optional[str] = None
    industry: Optional[str] = None
    cin: Optional[str] = None
    pan: Optional[str] = None
    gst_number: str
    website: Optional[str] = None
    address_line_1: Optional[str] = None
    address_line_2: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    country: Optional[str] = None
    contact_name: str
    email: EmailStr
    phone: str
    status: RegistrationStatus
    rejection_reason: Optional[str] = None
    reviewed_by: Optional[int] = None
    reviewed_at: Optional[datetime] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class RegistrationStatusResponse(BaseModel):
    """Status check response schema for public site."""
    request_id: int
    org_name: str
    email: EmailStr
    status: RegistrationStatus
    rejection_reason: Optional[str] = None
    created_at: datetime
    reviewed_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
