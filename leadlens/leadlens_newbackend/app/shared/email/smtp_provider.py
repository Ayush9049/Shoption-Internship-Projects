import logging
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Optional
from app.core.config import settings
from app.shared.email.interface import EmailServiceInterface

logger = logging.getLogger(__name__)


class SMTPEmailService(EmailServiceInterface):
    """
    SMTP implementation of EmailServiceInterface.
    Sends emails using Python's built-in smtplib.
    """

    def __init__(self) -> None:
        self.host = settings.SMTP_HOST
        self.port = settings.SMTP_PORT
        self.user = settings.SMTP_USER
        self.password = settings.SMTP_PASSWORD
        self.from_email = settings.SMTP_FROM_EMAIL
        self.use_tls = settings.SMTP_TLS

    async def send_email(
        self,
        to_email: str,
        subject: str,
        body: str,
        html_body: Optional[str] = None
    ) -> bool:
        """Sends email asynchronously over standard SMTP server."""
        try:
            msg = MIMEMultipart("alternative")
            msg["From"] = self.from_email
            msg["To"] = to_email
            msg["Subject"] = subject

            msg.attach(MIMEText(body, "plain"))
            if html_body:
                msg.attach(MIMEText(html_body, "html"))

            def _send_sync():
                with smtplib.SMTP(self.host, self.port) as server:
                    if self.use_tls:
                        server.starttls()
                    if self.user and self.password:
                        server.login(self.user, self.password)
                    server.send_message(msg)

            import asyncio
            await asyncio.to_thread(_send_sync)

            logger.info(f"Email sent successfully via SMTP to {to_email}")
            return True
        except Exception as e:
            logger.error(f"Failed to send email via SMTP to {to_email}: {str(e)}")
            return False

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
            f"Great news! Your registration request for '{org_name}' has been approved.\n\n"
            f"Please complete your account setup and set your administrator password using the link below:\n"
            f"{setup_link}\n\n"
            f"Note: This setup link is valid for 48 hours.\n\n"
            f"Best regards,\n"
            f"The LeadLens Team"
        )
        html_body = f"""
        <html>
          <body>
            <h2>Welcome to LeadLens!</h2>
            <p>Dear {contact_name},</p>
            <p>Your registration request for <strong>{org_name}</strong> has been approved.</p>
            <p>Click the link below to set your account password and get started:</p>
            <p><a href="{setup_link}" style="background-color: #4F46E5; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Complete Setup</a></p>
            <p>Or copy this link: {setup_link}</p>
            <p><em>This setup link is valid for 48 hours.</em></p>
          </body>
        </html>
        """
        return await self.send_email(to_email, subject, body, html_body)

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
            f"Thank you for your interest in LeadLens.\n"
            f"Unfortunately, your registration request for '{org_name}' could not be approved at this time.\n\n"
            f"Reason: {reason}\n\n"
            f"If you believe this is an error, please reply to this email.\n\n"
            f"Best regards,\n"
            f"The LeadLens Team"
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
            f"Great news! Your registration request for '{org_name}' has been approved.\n\n"
            f"Here are your initial login credentials:\n"
            f"Organization Code: {org_code or 'N/A'}\n"
            f"Email: {to_email}\n"
            f"Temporary Password: {temp_password}\n\n"
            f"Please log in at: {full_login_url}\n\n"
            f"Note: You will be required to change your password upon your first login. "
            f"These credentials expire in 72 hours.\n\n"
            f"Best regards,\n"
            f"The LeadLens Team"
        )
        html_body = f"""
        <html>
          <body>
            <h2>Welcome to LeadLens!</h2>
            <p>Dear {contact_name},</p>
            <p>Your registration request for <strong>{org_name}</strong> has been approved.</p>
            <p>Here are your initial administrator login credentials:</p>
            <ul>
              <li><strong>Organization Code:</strong> <code>{org_code or 'N/A'}</code></li>
              <li><strong>Login Email:</strong> {to_email}</li>
              <li><strong>Temporary Password:</strong> <code style="font-size: 16px; background: #f3f4f6; padding: 4px 8px; border-radius: 4px;">{temp_password}</code></li>
            </ul>
            <p><a href="{full_login_url}" style="background-color: #4F46E5; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Log In to LeadLens</a></p>
            <p><em>Note: You will be prompted to change your password upon logging in. These credentials expire in 72 hours.</em></p>
          </body>
        </html>
        """
        return await self.send_email(to_email, subject, body, html_body)

    async def send_employee_onboarding_email(
        self,
        to_email: str,
        full_name: str,
        password: str,
        login_url: str = "",
        org_code: Optional[str] = None,
        login_email: Optional[str] = None,
    ) -> bool:
        subject = "Welcome to LeadLens - Your Account Credentials"
        effective_login_email = login_email or to_email
        body = (
            f"Dear {full_name},\n\n"
            f"Welcome to LeadLens! Your account has been created by your administrator.\n\n"
            f"Here are your login credentials:\n"
            f"Organization Code: {org_code or 'N/A'}\n"
            f"Login Email: {effective_login_email}\n"
            f"Password: {password}\n\n"
            f"Best regards,\n"
            f"The LeadLens Team"
        )
        html_body = f"""
        <html>
          <body>
            <h2>Welcome to LeadLens!</h2>
            <p>Dear {full_name},</p>
            <p>Your account has been created by your administrator.</p>
            <ul>
              <li><strong>Organization Code:</strong> <code>{org_code or 'N/A'}</code></li>
              <li><strong>Login Email:</strong> {effective_login_email}</li>
              <li><strong>Password:</strong> <code style="font-size: 16px; background: #f3f4f6; padding: 4px 8px; border-radius: 4px;">{password}</code></li>
            </ul>
            <p style="margin-top: 24px; color: #6b7280; font-size: 14px;">Best regards,<br/>The LeadLens Team</p>
          </body>
        </html>
        """
        return await self.send_email(to_email, subject, body, html_body)


    async def check_connection(self) -> dict:
        """
        Tests live SMTP connection, TLS handshake, and authentication.
        Identifies whether Gmail or SMTP provider is ready, blocked, rate-limited, or encountering bad credentials.
        """
        if not self.user or not self.password:
            return {
                "status": "warning",
                "provider": "smtp",
                "can_send": False,
                "message": "SMTP credentials (SMTP_USER or SMTP_PASSWORD) are not configured in environment.",
                "details": {
                    "host": self.host,
                    "port": self.port,
                    "user_configured": bool(self.user),
                    "password_configured": bool(self.password),
                },
            }

        def _sync_check() -> dict:
            import socket
            try:
                with smtplib.SMTP(self.host, self.port, timeout=10) as server:
                    if self.use_tls:
                        server.starttls()
                    server.login(self.user, self.password)
                    code, resp = server.noop()
                    resp_str = resp.decode("utf-8", errors="ignore") if isinstance(resp, bytes) else str(resp)
                    return {
                        "status": "ready",
                        "provider": "smtp",
                        "can_send": True,
                        "host": self.host,
                        "port": self.port,
                        "user": self.user,
                        "smtp_code": code,
                        "message": f"SMTP connection successful and verified with {self.host}. Ready for sending.",
                        "server_response": resp_str,
                    }
            except smtplib.SMTPAuthenticationError as e:
                err_text = e.smtp_error.decode("utf-8", errors="ignore") if isinstance(e.smtp_error, bytes) else str(e.smtp_error)
                return {
                    "status": "blocked_or_rejected",
                    "provider": "smtp",
                    "can_send": False,
                    "error_type": "AUTHENTICATION_FAILED",
                    "smtp_code": e.smtp_code,
                    "message": (
                        f"Gmail / SMTP rejected credentials (Code {e.smtp_code}): {err_text}. "
                        "If using Gmail, ensure 2-Step Verification is ON and you are using a 16-character 'App Password', "
                        "not your personal Google account password."
                    ),
                }
            except smtplib.SMTPResponseException as e:
                err_text = e.smtp_error.decode("utf-8", errors="ignore") if isinstance(e.smtp_error, bytes) else str(e.smtp_error)
                is_rate_limited = e.smtp_code in (421, 451, 452)
                return {
                    "status": "rate_limited" if is_rate_limited else "smtp_error",
                    "provider": "smtp",
                    "can_send": False,
                    "error_type": "RATE_LIMIT_EXCEEDED" if is_rate_limited else "SMTP_SERVER_ERROR",
                    "smtp_code": e.smtp_code,
                    "message": (
                        f"SMTP Server returned error {e.smtp_code}: {err_text}. "
                        + ("Gmail temporary rate limit / concurrent limit active. Wait a few minutes or throttle sends." if is_rate_limited else "")
                    ),
                }
            except (socket.timeout, TimeoutError) as e:
                return {
                    "status": "timeout",
                    "provider": "smtp",
                    "can_send": False,
                    "error_type": "CONNECTION_TIMEOUT",
                    "message": f"Connection to {self.host}:{self.port} timed out. Check firewall or outbound port rules.",
                }
            except Exception as e:
                return {
                    "status": "error",
                    "provider": "smtp",
                    "can_send": False,
                    "error_type": "UNKNOWN_ERROR",
                    "message": f"Could not connect to SMTP server: {str(e)}",
                }

        import asyncio
        return await asyncio.to_thread(_sync_check)

