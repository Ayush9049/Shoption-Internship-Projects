from datetime import datetime
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Index, Boolean
from sqlalchemy.orm import relationship
from app.core.database import TenantBase


class WhatsAppAccount(TenantBase):
    """
    Tenant-isolated Meta WhatsApp Business Account (WABA) credentials and configuration.
    Synced dynamically across all admin sessions in the organization.
    """
    __tablename__ = "whatsapp_accounts"

    id = Column(String(100), primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    waba_id = Column(String(100), nullable=False, index=True)
    access_token = Column(Text, nullable=False)
    phone_number_id = Column(String(100), nullable=True)
    app_id = Column(String(100), nullable=True)
    api_version = Column(String(50), default="v21.0")
    is_default = Column(Boolean, default=False)
    is_active = Column(Boolean, default=False)
    verified_name = Column(String(255), nullable=True)
    display_phone_number = Column(String(100), nullable=True)
    quality_rating = Column(String(50), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, index=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class WhatsAppCampaign(TenantBase):
    """
    Tenant-isolated model for WhatsApp message broadcasts (both scheduled & completed history).
    Stored within each tenant organization's dedicated database.
    """
    __tablename__ = "whatsapp_campaigns"

    id = Column(Integer, primary_key=True, index=True)
    campaign_id = Column(String(100), unique=True, index=True, nullable=False)
    template_name = Column(String(255), nullable=False)
    language_code = Column(String(50), default="en_US")
    scheduled_at = Column(String(100), nullable=True)
    sender_name = Column(String(255), nullable=True)
    status = Column(String(50), default="scheduled", index=True)  # scheduled, sending, completed, failed, cancelled
    total_count = Column(Integer, default=0)
    success_count = Column(Integer, default=0)
    delivered_count = Column(Integer, default=0)
    read_count = Column(Integer, default=0)
    failed_count = Column(Integer, default=0)
    header_media_url = Column(Text, nullable=True)
    body_parameters = Column(Text, nullable=True)  # JSON-encoded array or parameters string
    error = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, index=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    recipients = relationship("WhatsAppRecipient", back_populates="campaign", cascade="all, delete-orphan", lazy="selectin")


class WhatsAppRecipient(TenantBase):
    """
    Detailed delivery logs for each contact recipient within a campaign broadcast.
    """
    __tablename__ = "whatsapp_recipients"

    id = Column(Integer, primary_key=True, index=True)
    campaign_id = Column(String(100), ForeignKey("whatsapp_campaigns.campaign_id", ondelete="CASCADE"), nullable=False, index=True)
    recipient_name = Column(String(255), nullable=True)
    phone_number = Column(String(50), nullable=False, index=True)
    status = Column(String(50), default="Pending", index=True)  # Sent, Delivered, Read, Failed, Pending
    message_id = Column(String(255), nullable=True, index=True)
    delivered_at = Column(DateTime, nullable=True)
    read_at = Column(DateTime, nullable=True)
    error_log = Column(Text, nullable=True)
    campaign = relationship("WhatsAppCampaign", back_populates="recipients")


class WhatsAppHeaderImage(TenantBase):
    """
    Tenant-isolated catalog of uploaded WhatsApp header media assets stored in Azure Blob Storage.
    Folder structure: org_{org_id}/whatsapp_header_images/{filename}
    """
    __tablename__ = "whatsapp_header_images"

    id = Column(Integer, primary_key=True, index=True)
    file_name = Column(String(255), nullable=False)
    file_url = Column(Text, nullable=False)
    file_size = Column(Integer, nullable=True)
    mime_type = Column(String(100), nullable=True)
    blob_path = Column(String(500), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, index=True)


class WhatsAppSettings(TenantBase):
    """
    Tenant-isolated persistent settings for WhatsApp receipt tracking, ERP syncing, and webhook configuration.
    """
    __tablename__ = "whatsapp_settings"

    id = Column(Integer, primary_key=True, autoincrement=True)
    receipt_mode = Column(String(50), default="direct_meta_webhook")  # 'direct_meta_webhook' | 'external_webhook'
    poll_url = Column(Text, nullable=True)
    push_url = Column(Text, nullable=True)
    auth_header_name = Column(String(100), default="X-API-KEY")
    api_key = Column(Text, nullable=True)
    api_secret = Column(Text, nullable=True)
    enabled = Column(Boolean, default=False)
    last_synced_at = Column(DateTime, nullable=True)
    last_sync_status = Column(String(50), default="Active")
    last_sync_message = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class WhatsAppSavedAudience(TenantBase):
    """
    Tenant-isolated catalog of uploaded audience contact sheets.
    Stored directly in each tenant organization's dedicated database.
    Allows all organization admins to instantly select and reuse contact lists across devices.
    """
    __tablename__ = "whatsapp_saved_audiences"

    id = Column(String(100), primary_key=True, index=True)
    file_name = Column(String(255), nullable=False)
    contacts_count = Column(Integer, default=0, nullable=False)
    contacts_data = Column(Text, nullable=False)  # JSON-encoded array of contacts [{ name, phone, variables: [...] }]
    uploaded_by = Column(String(255), nullable=True)  # Admin username or email
    created_at = Column(DateTime, default=datetime.utcnow, index=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

