from abc import ABC, abstractmethod
from typing import Optional


class EmailServiceInterface(ABC):
    """
    Abstract interface for email services in LeadLens.
    Decouples business logic from specific email delivery vendors (SMTP, SendGrid, SES, Mailgun, Console).
    """

    @abstractmethod
    async def send_email(
        self,
        to_email: str,
        subject: str,
        body: str,
        html_body: Optional[str] = None
    ) -> bool:
        """Sends a general transactional email."""
        pass

    @abstractmethod
    async def send_approval_email(
        self,
        to_email: str,
        contact_name: str,
        org_name: str,
        setup_link: str
    ) -> bool:
        """Sends account approval notification email with client portal setup link."""
        pass

    @abstractmethod
    async def send_rejection_email(
        self,
        to_email: str,
        contact_name: str,
        org_name: str,
        reason: str
    ) -> bool:
        """Sends registration rejection email with reason."""
        pass

    @abstractmethod
    async def send_credential_email(
        self,
        to_email: str,
        contact_name: str,
        org_name: str,
        temp_password: str,
        login_url: str,
        org_code: Optional[str] = None
    ) -> bool:
        """Sends account approval notification email with temporary password credentials, org_code, and login URL."""
        pass

    @abstractmethod
    async def send_employee_onboarding_email(
        self,
        to_email: str,
        full_name: str,
        password: str,
        login_url: str,
        org_code: Optional[str] = None,
        login_email: Optional[str] = None,
    ) -> bool:
        """Sends onboarding email to new employee with login URL, org_code, and initial password set by admin."""
        pass


    @abstractmethod
    async def check_connection(self) -> dict:
        """Tests email server connection and credentials to verify readiness and detect any provider blocking."""
        pass

