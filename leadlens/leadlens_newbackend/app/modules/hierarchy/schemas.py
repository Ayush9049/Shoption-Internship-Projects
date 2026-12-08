from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, ConfigDict, Field
from app.modules.hierarchy.models import PermissionScope


class PermissionResponse(BaseModel):
    key: str
    description: str

    model_config = ConfigDict(from_attributes=True)


class PermissionWithScope(BaseModel):
    permission_key: str
    scope: PermissionScope


class DesignationCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    level: int = Field(1, ge=1)


class DesignationUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    level: Optional[int] = Field(None, ge=1)


class DesignationWatchUserItem(BaseModel):
    user_id: int
    can_view_call_sync: bool = True
    can_view_autodialer: bool = False


class DesignationWatchUserResponse(BaseModel):
    user_id: int
    user_name: Optional[str] = None
    email: Optional[str] = None
    designation_title: Optional[str] = None
    can_view_call_sync: bool = True
    can_view_autodialer: bool = False

    model_config = ConfigDict(from_attributes=True)


class DesignationResponse(BaseModel):
    id: int
    title: str
    level: int
    is_system: bool
    created_at: datetime
    permissions: List[PermissionWithScope] = []
    watch_users: List[DesignationWatchUserResponse] = []

    model_config = ConfigDict(from_attributes=True)


class DesignationPermissionSet(BaseModel):
    permissions: List[PermissionWithScope]
    watch_users: Optional[List[DesignationWatchUserItem]] = None


class UserPermissionSet(BaseModel):
    """Full desired effective permissions for a user (auto-diffed against their designation) and optional watch users."""
    permissions: List[PermissionWithScope]
    watch_users: Optional[List[DesignationWatchUserItem]] = None


class ReportingLineUpdate(BaseModel):
    new_manager_id: Optional[int] = None


class UserSummaryResponse(BaseModel):
    id: int
    full_name: str
    email: str
    role: str
    status: str
    designation_id: Optional[int] = None
    reports_to_user_id: Optional[int] = None

    model_config = ConfigDict(from_attributes=True)


class OrgTreeNode(BaseModel):
    id: int
    full_name: str
    email: str
    role: str
    status: str
    designation: Optional[DesignationResponse] = None
    reports_to_user_id: Optional[int] = None
    children: List["OrgTreeNode"] = []

    model_config = ConfigDict(from_attributes=True)


class UserEffectivePermissionsResponse(BaseModel):
    user_id: int
    role: str
    designation_id: Optional[int] = None
    designation_title: Optional[str] = None
    has_custom_permissions: bool = False
    has_custom_watch_users: bool = False
    permissions: List[PermissionWithScope] = []
    watch_users: List[DesignationWatchUserResponse] = []

    model_config = ConfigDict(from_attributes=True)


class DesignationBulkUploadErrorItem(BaseModel):
    row: int
    title: Optional[str] = None
    reason: str


class DesignationBulkUploadResponse(BaseModel):
    total_rows: int
    created_count: int
    skipped_count: int
    error_count: int
    errors: List[DesignationBulkUploadErrorItem] = []
    created_designations: List[DesignationResponse] = []
