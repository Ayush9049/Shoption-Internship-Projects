import logging
from typing import Optional
from app.shared.email.factory import get_email_service

logger = logging.getLogger("leadlens.autodialer.notifications")


async def send_lead_assignment_email(
    to_email: str,
    agent_name: str,
    campaign_name: str,
    leads_count: int,
    calling_hours_start: str,
    calling_hours_end: str,
    end_date: str,
) -> bool:
    """
    Sends an automated email notification to an agent upon receiving newly assigned leads.
    """
    subject = f"New Leads Assigned — {campaign_name}"
    body = (
        f"Hi {agent_name},\n\n"
        f"You have been assigned {leads_count} new leads in the campaign:\n"
        f"📋 Campaign: {campaign_name}\n"
        f"📞 Leads Assigned: {leads_count}\n"
        f"🕐 Calling Window: {calling_hours_start} – {calling_hours_end} (IST)\n"
        f"📅 Campaign End Date: {end_date}\n\n"
        f"Open the LeadLens app to start dialing.\n\n"
        f"— LeadLens Team"
    )
    html_body = f"""
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
        <h2>New Leads Assigned</h2>
        <p>Hi <strong>{agent_name}</strong>,</p>
        <p>You have been assigned <strong>{leads_count} new leads</strong> in the campaign:</p>
        <ul>
            <li><strong>Campaign:</strong> {campaign_name}</li>
            <li><strong>Leads Assigned:</strong> {leads_count}</li>
            <li><strong>Calling Window:</strong> {calling_hours_start} – {calling_hours_end} (IST)</li>
            <li><strong>Campaign End Date:</strong> {end_date}</li>
        </ul>
        <p>Open the LeadLens app to start dialing.</p>
        <br>
        <p>— LeadLens Team</p>
    </div>
    """
    try:
        email_service = get_email_service()
        await email_service.send_email(
            to_email=to_email,
            subject=subject,
            body=body,
            html_body=html_body,
        )
        return True
    except Exception as e:
        logger.warning(f"Failed to send lead assignment email to {to_email}: {e}")
        return False


async def send_campaign_deleted_email(
    to_email: str,
    agent_name: str,
    campaign_name: str,
    deleted_by_name: str,
    reason: str,
) -> bool:
    """
    Sends an automated notification to an agent when a campaign they were assigned to is deleted.
    """
    subject = f"Campaign Deleted — {campaign_name}"
    body = (
        f"Hi {agent_name},\n\n"
        f"The campaign you were assigned to has been deleted by your administrator.\n\n"
        f"📋 Campaign: {campaign_name}\n"
        f"🗑️ Deleted By: {deleted_by_name}\n"
        f"📝 Reason: {reason}\n\n"
        f"Your active dialing session has been stopped automatically and your progress is saved.\n\n"
        f"— LeadLens Team"
    )
    html_body = f"""
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
        <h2>Campaign Deleted</h2>
        <p>Hi <strong>{agent_name}</strong>,</p>
        <p>The campaign you were assigned to has been deleted by your administrator.</p>
        <ul>
            <li><strong>Campaign:</strong> {campaign_name}</li>
            <li><strong>Deleted By:</strong> {deleted_by_name}</li>
            <li><strong>Reason:</strong> {reason}</li>
        </ul>
        <p>Your active dialing session has been stopped automatically and your call history is preserved.</p>
        <br>
        <p>— LeadLens Team</p>
    </div>
    """
    try:
        email_service = get_email_service()
        await email_service.send_email(
            to_email=to_email,
            subject=subject,
            body=body,
            html_body=html_body,
        )
        return True
    except Exception as e:
        logger.warning(f"Failed to send campaign deleted email to {to_email}: {e}")
        return False
