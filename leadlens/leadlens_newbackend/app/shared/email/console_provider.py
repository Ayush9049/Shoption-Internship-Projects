import logging
from typing import Optional
from app.shared.email.interface import EmailServiceInterface

logger = logging.getLogger("email_service.console")


class ConsoleEmailService(EmailServiceInterface):
    """
    Console/Development implementation of EmailServiceInterface.
    Prints emails to logs/stdout for development and automated testing environments.
    """

    async def send_email(
        self,
        to_email: str,
        subject: str,
        body: str,
        html_body: Optional[str] = None
    ) -> bool:
        logger.info("=" * 60)
        logger.info(f"[EMAIL SENT] To: {to_email} | Subject: {subject}")
        logger.info("-" * 60)
        logger.info(body)
        logger.info("=" * 60)
        return True

    async def send_approval_email(
        self,
        to_email: str,
        contact_name: str,
        org_name: str,
        setup_link: str
    ) -> bool:
        subject = f"Registration Approved - Welcome to LeadLens ({org_name})"
        body = (
            f"Dear {contact_name},\n\n"
            f"Great news! Your registration request for '{org_name}' has been approved.\n"
            f"Please complete your account setup and set your administrator password:\n{setup_link}\n"
        )
        return await self.send_email(to_email, subject, body)

    async def send_rejection_email(
        self,
        to_email: str,
        contact_name: str,
        org_name: str,
        reason: str
    ) -> bool:
        subject = f"Registration Update - LeadLens ({org_name})"
        body = (
            f"Dear {contact_name},\n\n"
            f"Your registration request for '{org_name}' was rejected.\n"
            f"Reason: {reason}\n"
        )
        return await self.send_email(to_email, subject, body)

    async def send_credential_email(
        self,
        to_email: str,
        contact_name: str,
        org_name: str,
        temp_password: str,
        login_url: str,
        org_code: Optional[str] = None
    ) -> bool:
        subject = f"Registration Approved - Login Credentials ({org_name})"
        full_login_url = f"{login_url}?org={org_code}" if org_code and "?org=" not in login_url else login_url
        body = (
            f"Dear {contact_name},\n\n"
            f"Your registration request for '{org_name}' has been approved.\n"
            f"Organization Code: {org_code or 'N/A'}\n"
            f"Email: {to_email}\n"
            f"Temporary Password: {temp_password}\n"
            f"Login URL: {full_login_url}\n"
            f"(Password change required upon first login. Valid for 72 hours.)\n"
        )
        return await self.send_email(to_email, subject, body)

    async def send_employee_onboarding_email(
        self,
        to_email: str,
        full_name: str,
        password: str,
        login_url: str = "",
        org_code: Optional[str] = None,
        login_email: Optional[str] = None,
    ) -> bool:
        subject = "Welcome to LeadLens - Account Credentials"
        effective_login_email = login_email or to_email
        body = (
            f"Dear {full_name},\n\n"
            f"Welcome to LeadLens! Your account has been created by your administrator.\n"
            f"Organization Code: {org_code or 'N/A'}\n"
            f"Login Email: {effective_login_email}\n"
            f"Password: {password}\n\n"
            f"Best regards,\n"
            f"The LeadLens Team\n"
        )
        return await self.send_email(to_email, subject, body)


    async def check_connection(self) -> dict:
        return {
            "status": "ready",
            "provider": "console",
            "message": "Console email provider is active. Emails are printed to system logs (dev/test mode).",
            "can_send": True,
        }


