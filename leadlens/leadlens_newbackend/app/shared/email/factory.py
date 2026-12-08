from app.core.config import settings
from app.shared.email.console_provider import ConsoleEmailService
from app.shared.email.interface import EmailServiceInterface
from app.shared.email.smtp_provider import SMTPEmailService


def get_email_service() -> EmailServiceInterface:
    """
    Dependency / Factory function returning the configured EmailServiceInterface implementation.
    """
    if settings.EMAIL_PROVIDER.lower() == "smtp":
        return SMTPEmailService()
    return ConsoleEmailService()
