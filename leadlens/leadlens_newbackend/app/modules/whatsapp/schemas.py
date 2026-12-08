from typing import Optional, List, Dict, Any
from datetime import datetime
from pydantic import BaseModel, Field


class ContactInput(BaseModel):
    name: str
    phone: str
    variables: Optional[List[str]] = None


class ScheduleCampaignRequest(BaseModel):
    contacts: List[ContactInput]
    template_name: str
    language_code: Optional[str] = "en_US"
    scheduled_at: str  # ISO string or formatted datetime string
    sender_name: Optional[str] = "Admin"
    header_media_url: Optional[str] = None
    body_parameters: Optional[List[str]] = None


class RecordRecipientInput(BaseModel):
    recipient_name: Optional[str] = None
    phone_number: str
    status: str = "Sent"  # Sent, Delivered, Read, Failed
    message_id: Optional[str] = None
    error_log: Optional[str] = None


class RecordBroadcastLogRequest(BaseModel):
    campaign_id: str
    template_name: str
    language_code: Optional[str] = "en_US"
    sender_name: Optional[str] = "Admin"
    header_media_url: Optional[str] = None
    body_parameters: Optional[List[str]] = None
    total_count: int = 0
    success_count: int = 0
    delivered_count: int = 0
    read_count: int = 0
    failed_count: int = 0
    status: str = "completed"
    error: Optional[str] = None
    recipients: Optional[List[RecordRecipientInput]] = None


class RecipientResponse(BaseModel):
    id: int
    recipient_name: Optional[str] = None
    phone_number: str
    status: str
    message_id: Optional[str] = None
    delivered_at: Optional[datetime] = None
    read_at: Optional[datetime] = None
    error_log: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class CampaignResponse(BaseModel):
    id: int
    campaign_id: str
    template_name: str
    language_code: str
    scheduled_at: Optional[str] = None
    sender_name: Optional[str] = None
    status: str
    total_count: int
    success_count: int
    delivered_count: int = 0
    read_count: int = 0
    failed_count: int
    header_media_url: Optional[str] = None
    body_parameters: Optional[str] = None
    error: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    recipients_count: Optional[int] = None
    recipients: Optional[List[RecipientResponse]] = None

    class Config:
        from_attributes = True


class CampaignSummary(BaseModel):
    total_broadcasts: int
    total_recipients: int
    total_success: int
    total_delivered: int = 0
    total_read: int = 0
    total_failed: int
    scheduled_count: int


class ScheduledJobItem(BaseModel):
    job_id: str
    template_name: str
    language_code: str
    scheduled_at: str
    contacts_count: int
    sender_name: str
    status: str
    summary: Optional[Dict[str, int]] = None
    results: Optional[List[Any]] = None
    error: Optional[str] = None


# ==========================================
# WABA ACCOUNT CONFIGURATION SCHEMAS
# ==========================================

class WabaAccountPayload(BaseModel):
    id: Optional[str] = None
    name: str
    wabaId: Optional[str] = None
    waba_id: Optional[str] = None
    accessToken: Optional[str] = None
    access_token: Optional[str] = None
    phoneNumberId: Optional[str] = None
    phone_number_id: Optional[str] = None
    appId: Optional[str] = None
    app_id: Optional[str] = None
    apiVersion: Optional[str] = "v21.0"
    api_version: Optional[str] = "v21.0"
    isDefault: Optional[bool] = None
    is_default: Optional[bool] = None
    isActive: Optional[bool] = None
    is_active: Optional[bool] = None
    verifiedName: Optional[str] = None
    verified_name: Optional[str] = None
    displayPhoneNumber: Optional[str] = None
    display_phone_number: Optional[str] = None
    qualityRating: Optional[str] = None
    quality_rating: Optional[str] = None


class WabaAccountResponse(BaseModel):
    id: str
    name: str
    wabaId: str
    accessToken: str
    phoneNumberId: Optional[str] = None
    appId: Optional[str] = None
    apiVersion: Optional[str] = "v21.0"
    isDefault: bool = False
    isActive: bool = False
    verifiedName: Optional[str] = None
    displayPhoneNumber: Optional[str] = None
    qualityRating: Optional[str] = None
    createdAt: Optional[datetime] = None
    updatedAt: Optional[datetime] = None

    class Config:
        from_attributes = True


class WebhookConfigResponse(BaseModel):
    org_code: str
    callback_url: str
    verify_token: str
    last_active_at: Optional[str] = None
    total_receipts_delivered: Optional[int] = 0
    total_receipts_read: Optional[int] = 0


class ReceiptPollingConfigResponse(BaseModel):
    poll_url: Optional[str] = None
    polling_url: Optional[str] = None
    push_url: Optional[str] = None
    enabled: bool = False
    auth_header_name: Optional[str] = "X-API-KEY"
    api_key: Optional[str] = None
    api_secret: Optional[str] = None
    last_synced_at: Optional[str] = None
    last_sync_status: Optional[str] = None
    last_sync_message: Optional[str] = None
    last_sync_count: int = 0
    is_custom: bool = False
    receipt_mode: Optional[str] = "direct_meta_webhook"
    details: Optional[Dict[str, Any]] = None


class ReceiptPollingConfigRequest(BaseModel):
    poll_url: Optional[str] = None
    polling_url: Optional[str] = None
    push_url: Optional[str] = None
    enabled: Optional[bool] = False
    auth_header_name: Optional[str] = "X-API-KEY"
    api_key: Optional[str] = None
    api_secret: Optional[str] = None
    receipt_mode: Optional[str] = None
    details: Optional[Dict[str, Any]] = None


class ReceiptSyncTriggerResponse(BaseModel):
    success: bool = True
    message: Optional[str] = None
    details: Optional[Dict[str, Any]] = None


# ==========================================
# DASHBOARD ANALYTICS SCHEMAS
# ==========================================

class DeliveryMetrics(BaseModel):
    broadcasted: int = 0
    delivered: int = 0
    delivered_pct: float = 0.0
    read: int = 0
    read_pct: float = 0.0
    sent: int = 0
    sent_pct: float = 0.0
    failed: int = 0
    failed_pct: float = 0.0


class TemplateMetricItem(BaseModel):
    template_name: str
    total: int = 0
    delivered: int = 0
    delivered_pct: float = 0.0
    read: int = 0
    read_pct: float = 0.0
    sent: int = 0
    sent_pct: float = 0.0
    failed: int = 0
    failed_pct: float = 0.0


class TopCampaignItem(BaseModel):
    campaign_id: str
    template_name: str
    total_count: int = 0
    read_count: int = 0
    delivered_count: int = 0
    read_rate: float = 0.0


class RecentActivityItem(BaseModel):
    campaign_id: str
    template_name: str
    recipients_count: int = 0
    sender_name: str = "Admin"
    launch_time: str
    status: str = "completed"


class WhatsAppAnalyticsSummaryResponse(BaseModel):
    global_metrics: DeliveryMetrics
    templates: List[TemplateMetricItem] = []
    top_campaigns: List[TopCampaignItem] = []
    recent_activity: List[RecentActivityItem] = []


# ==========================================
# PRICING & BILLING ANALYTICS SCHEMAS
# ==========================================

class RateCardConfig(BaseModel):
    currency: str = "INR"
    currency_symbol: str = "₹"
    marketing_rate: float = 0.8634
    utility_rate: float = 0.1350
    auth_rate: float = 0.1350
    markup_fee: float = 0.1000
    gst_rate: float = 18.0


class PricingSummary(BaseModel):
    total_broadcasted: int = 0
    total_sent: int = 0
    total_delivered: int = 0
    total_read: int = 0
    total_failed: int = 0
    total_meta_direct_cost: float = 0.0
    total_platform_markup: float = 0.0
    gross_subtotal: float = 0.0
    gst_amount: float = 0.0
    net_billed_total: float = 0.0
    cost_per_delivered: float = 0.0
    cost_per_read: float = 0.0
    wasted_failed_cost: float = 0.0


class CategoryPricingStat(BaseModel):
    volume: int = 0
    sent: int = 0
    delivered: int = 0
    read: int = 0
    failed: int = 0
    meta_cost: float = 0.0
    platform_markup: float = 0.0
    total: float = 0.0


class TemplatePricingItem(BaseModel):
    template_name: str
    category: str = "MARKETING"
    volume: int = 0
    delivered: int = 0
    read: int = 0
    meta_cost: float = 0.0
    platform_markup: float = 0.0
    total_cost: float = 0.0
    cost_per_delivered: float = 0.0
    cost_per_read: float = 0.0
    efficiency_rating: str = "Optimal"


class MonthlyBillingTrend(BaseModel):
    month: str
    volume: int = 0
    meta_cost: float = 0.0
    platform_markup: float = 0.0
    subtotal: float = 0.0
    gst_amount: float = 0.0
    total_billed: float = 0.0


class CampaignBillingItem(BaseModel):
    campaign_id: str
    template_name: str
    category: str = "MARKETING"
    sender_name: str = "Admin"
    date: str = ""
    total_contacts: int = 0
    sent_count: int = 0
    delivered_count: int = 0
    read_count: int = 0
    failed_count: int = 0
    meta_direct_cost: float = 0.0
    platform_markup: float = 0.0
    total_billing: float = 0.0
    cost_per_delivered: float = 0.0
    cost_per_read: float = 0.0


class WhatsAppPricingAnalyticsResponse(BaseModel):
    rate_card: RateCardConfig
    summary: PricingSummary
    categories: Dict[str, CategoryPricingStat]
    templates: List[TemplatePricingItem] = []
    monthly_trends: List[MonthlyBillingTrend] = []
    campaign_ledger: List[CampaignBillingItem] = []


class SavedAudienceCreateRequest(BaseModel):
    file_name: str
    contacts: List[ContactInput]


class SavedAudienceResponse(BaseModel):
    id: str
    fileName: str
    contactsCount: int
    contacts: List[ContactInput]
    uploadedBy: Optional[str] = None
    uploadedAt: datetime

    class Config:
        from_attributes = True



