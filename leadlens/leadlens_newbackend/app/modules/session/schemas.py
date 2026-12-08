from typing import Optional, List, Dict
from datetime import datetime
from pydantic import BaseModel, ConfigDict
from app.core.datetime_utils import ISTDateTime


class UserDesignationInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    is_system: bool


class UserInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    designation: Optional[UserDesignationInfo] = None


class SubscriptionStateInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    status: str
    period_start: Optional[ISTDateTime] = None
    period_end: Optional[ISTDateTime] = None
    billing_cycle: Optional[str] = None
    in_grace: bool = False
    days_left: Optional[int] = None


class OrganizationInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    org_code: str
    status: str
    timezone: str
    subscription: SubscriptionStateInfo


class SetupInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    has_hierarchy: bool
    user_count: int
    users_without_plan: int
    can_manage_billing: bool
    ever_activated: bool


class SessionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    must_change_password: bool
    user: Optional[UserInfo] = None
    permissions: Optional[Dict[str, str]] = None
    features: Optional[List[str]] = None
    org_features: Optional[List[str]] = None
    organization: Optional[OrganizationInfo] = None
    setup: Optional[SetupInfo] = None
    next_step: str
