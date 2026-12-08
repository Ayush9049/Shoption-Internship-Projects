from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, ConfigDict, Field
from app.core.datetime_utils import ISTDateTime
from app.modules.master_settings.models import SettingDataType, SettingScopeType


class SettingDefinitionResponse(BaseModel):
    key: str
    label: str
    category: str
    data_type: SettingDataType
    default_value: Any
    validation_rules: Optional[Dict[str, Any]] = None
    description: Optional[str] = None
    is_active: bool
    created_at: ISTDateTime
    updated_at: ISTDateTime

    model_config = ConfigDict(from_attributes=True)


class SettingDefinitionCreate(BaseModel):
    key: str = Field(..., min_length=2, max_length=100)
    label: str = Field(..., min_length=2, max_length=255)
    category: str = Field("general", max_length=100)
    data_type: SettingDataType
    default_value: Any
    validation_rules: Optional[Dict[str, Any]] = None
    description: Optional[str] = None
    is_active: bool = True


EXAMPLE_SETTINGS_PAYLOAD = {
    "autodialing": True,
    "max_call_gap_seconds": 45,
    "max_retries": 5,
    "auto_advance": True,
    "session_duration_minutes": 120,
}


class GlobalSettingsUpdateRequest(BaseModel):
    settings: Dict[str, Any] = Field(
        ...,
        description="Key-value mapping of settings to update globally",
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "settings": EXAMPLE_SETTINGS_PAYLOAD,
            }
        }
    )


class GroupSettingsUpdateRequest(BaseModel):
    settings: Dict[str, Any] = Field(
        ...,
        description="Key-value mapping of settings to set for this group/designation",
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "settings": EXAMPLE_SETTINGS_PAYLOAD,
            }
        }
    )


class UserSettingOverrideRequest(BaseModel):
    settings: Dict[str, Any] = Field(
        ...,
        description="Key-value mapping of overrides for this user",
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "settings": EXAMPLE_SETTINGS_PAYLOAD,
            }
        }
    )


class BulkUserSettingRequest(BaseModel):
    user_ids: List[int] = Field(..., min_length=1, description="List of user IDs to apply settings to")
    settings: Dict[str, Any] = Field(
        ...,
        description="Key-value mapping of settings to apply in bulk",
    )

    atomic: bool = Field(
        True,
        description="If True, rejects entire request atomically if any user lacks plan feature. If False, updates eligible users and returns list of rejected users.",
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "user_ids": [2, 3, 4],
                "settings": EXAMPLE_SETTINGS_PAYLOAD,
                "atomic": True,
            }
        }
    )


class IneligibleUserDetail(BaseModel):
    user_id: int
    user_name: str
    plan_id: Optional[int] = None
    plan_name: Optional[str] = None
    reason: str


class BulkUserSettingResponse(BaseModel):
    applied_user_count: int
    user_ids: List[int]
    settings_applied: Dict[str, Any]
    rejected_users: Optional[List[IneligibleUserDetail]] = None
    timestamp: ISTDateTime


class EligibleUserResponse(BaseModel):
    id: int
    full_name: str
    email: str
    phone: Optional[str] = None
    role: str
    status: str
    designation_id: Optional[int] = None
    designation_title: Optional[str] = None
    plan_id: Optional[int] = None
    plan_name: Optional[str] = None
    features: List[str] = []
    is_autodialing_enabled: bool = False

    model_config = ConfigDict(from_attributes=True)


class EffectiveSettingItem(BaseModel):
    key: str
    label: str
    category: str
    data_type: SettingDataType
    value: Any
    source: str = Field(..., description="'user', 'group', 'global', or 'system_default'")
    is_overridden: bool
    inherited_value: Optional[Any] = None
    description: Optional[str] = None


class EffectiveUserSettingsResponse(BaseModel):
    user_id: int
    user_name: str
    designation_id: Optional[int] = None
    designation_title: Optional[str] = None
    settings: Dict[str, EffectiveSettingItem]


class GroupSettingsResponse(BaseModel):
    designation_id: int
    designation_title: str
    settings: Dict[str, Any]
    inherited_from_global: Dict[str, Any]


class GlobalSettingsResponse(BaseModel):
    settings: Dict[str, Any]
    definitions: List[SettingDefinitionResponse]


class ResetOverridesRequest(BaseModel):
    scope_type: SettingScopeType
    scope_id: Optional[int] = None
    keys: Optional[List[str]] = Field(None, description="Optional list of specific setting keys to reset. If empty, resets all.")


class ResetOverridesResponse(BaseModel):
    scope_type: SettingScopeType
    scope_id: Optional[int] = None
    keys_reset: List[str]
    message: str


class AuditLogItem(BaseModel):
    id: int
    setting_key: str
    scope_type: str
    scope_id: Optional[int] = None
    target_user_id: Optional[int] = None
    previous_value: Optional[Any] = None
    new_value: Any
    changed_by: Optional[int] = None
    changed_by_name: Optional[str] = None
    created_at: ISTDateTime

    model_config = ConfigDict(from_attributes=True)


class AuditLogsListResponse(BaseModel):
    total_count: int
    page: int
    page_size: int
    items: List[AuditLogItem]
