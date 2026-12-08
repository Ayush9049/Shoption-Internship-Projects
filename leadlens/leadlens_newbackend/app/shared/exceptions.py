from typing import Any, Dict, Optional
from fastapi import Request, status
from fastapi.responses import JSONResponse


def _default_code_for_status(status_code: int) -> str:
    if status_code == 401:
        return "INVALID_TOKEN"
    elif status_code == 403:
        return "PERMISSION_DENIED"
    elif status_code == 402:
        return "SUBSCRIPTION_INACTIVE"
    elif status_code == 404:
        return "NOT_FOUND"
    elif status_code in (400, 422):
        return "VALIDATION_ERROR"
    elif status_code == 409:
        return "CONFLICT"
    elif status_code == 429:
        return "RATE_LIMITED"
    return "INTERNAL_ERROR"


class DomainException(Exception):
    """Base exception class for application domain errors."""
    def __init__(
        self,
        message: str,
        status_code: int = 400,
        details: Optional[Dict[str, Any]] = None,
        code: Optional[str] = None,
    ):
        self.message = message
        self.status_code = status_code
        self.details = details or {}
        self.code = code or _default_code_for_status(status_code)
        super().__init__(message)


class NotFoundError(DomainException):
    """Raised when a requested resource is not found (404)."""
    def __init__(
        self,
        message: str = "Resource not found",
        details: Optional[Dict[str, Any]] = None,
        code: Optional[str] = "NOT_FOUND",
    ):
        super().__init__(message=message, status_code=status.HTTP_404_NOT_FOUND, details=details, code=code)


class ConflictError(DomainException):
    """Raised when an operation conflicts with current state (409)."""
    def __init__(
        self,
        message: str = "Resource conflict",
        details: Optional[Dict[str, Any]] = None,
        code: Optional[str] = "CONFLICT",
    ):
        super().__init__(message=message, status_code=status.HTTP_409_CONFLICT, details=details, code=code)


class ValidationError(DomainException):
    """Raised on business logic or input validation failure (400)."""
    def __init__(
        self,
        message: str = "Invalid input",
        details: Optional[Dict[str, Any]] = None,
        code: Optional[str] = "VALIDATION_ERROR",
    ):
        super().__init__(message=message, status_code=status.HTTP_400_BAD_REQUEST, details=details, code=code)


BadRequestError = ValidationError


class UnprocessableEntityError(DomainException):
    """Raised when request is syntactically correct but semantically invalid (422)."""
    def __init__(
        self,
        message: str = "Unprocessable entity",
        details: Optional[Dict[str, Any]] = None,
        code: Optional[str] = "VALIDATION_ERROR",
    ):
        super().__init__(message=message, status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, details=details, code=code)


class UnauthorizedError(DomainException):
    """Raised when authentication fails or credentials are missing (401)."""
    def __init__(
        self,
        message: str = "Unauthorized",
        details: Optional[Dict[str, Any]] = None,
        code: Optional[str] = "INVALID_TOKEN",
    ):
        super().__init__(message=message, status_code=status.HTTP_401_UNAUTHORIZED, details=details, code=code)


class ForbiddenError(DomainException):
    """Raised when an authenticated user lacks permission for an action (403)."""
    def __init__(
        self,
        message: str = "Forbidden action",
        details: Optional[Dict[str, Any]] = None,
        code: Optional[str] = "PERMISSION_DENIED",
    ):
        super().__init__(message=message, status_code=status.HTTP_403_FORBIDDEN, details=details, code=code)


class PaymentRequiredError(DomainException):
    """Raised when subscription or feature plan limits require payment (402)."""
    def __init__(
        self,
        message: str = "Payment required",
        details: Optional[Dict[str, Any]] = None,
        code: Optional[str] = "SUBSCRIPTION_INACTIVE",
    ):
        super().__init__(message=message, status_code=status.HTTP_402_PAYMENT_REQUIRED, details=details, code=code)


class SubscriptionInactiveError(PaymentRequiredError):
    def __init__(self, message: str = "Organization subscription is not active", details: Optional[Dict[str, Any]] = None):
        super().__init__(message=message, details=details, code="SUBSCRIPTION_INACTIVE")


class FeatureNotInPlanError(PaymentRequiredError):
    def __init__(self, message: str = "Feature not included in your current plan", details: Optional[Dict[str, Any]] = None):
        super().__init__(message=message, details=details, code="FEATURE_NOT_IN_PLAN")


class PermissionDeniedError(ForbiddenError):
    def __init__(self, message: str = "Permission denied", details: Optional[Dict[str, Any]] = None):
        super().__init__(message=message, details=details, code="PERMISSION_DENIED")


class PasswordChangeRequiredError(ForbiddenError):
    def __init__(self, message: str = "Password change required", details: Optional[Dict[str, Any]] = None):
        super().__init__(message=message, details=details, code="PASSWORD_CHANGE_REQUIRED")


class TokenExpiredError(UnauthorizedError):
    def __init__(self, message: str = "Token has expired", details: Optional[Dict[str, Any]] = None):
        super().__init__(message=message, details=details, code="TOKEN_EXPIRED")


class InvalidTokenError(UnauthorizedError):
    def __init__(self, message: str = "Invalid token", details: Optional[Dict[str, Any]] = None):
        super().__init__(message=message, details=details, code="INVALID_TOKEN")


class RateLimitError(DomainException):
    def __init__(self, message: str = "Rate limit exceeded. Please try again later.", details: Optional[Dict[str, Any]] = None, code: Optional[str] = "RATE_LIMITED"):
        super().__init__(message=message, status_code=status.HTTP_429_TOO_MANY_REQUESTS, details=details, code=code)


async def domain_exception_handler(request: Request, exc: DomainException) -> JSONResponse:
    """FastAPI Exception Handler for custom DomainExceptions."""
    code = exc.code or _default_code_for_status(exc.status_code)
    content: Dict[str, Any] = {
        "error": exc.__class__.__name__,
        "message": exc.message,
        "detail": exc.message,
        "code": code,
    }
    if exc.details:
        content["details"] = exc.details
    return JSONResponse(status_code=exc.status_code, content=content)


from starlette.exceptions import HTTPException as StarletteHTTPException
from fastapi.exceptions import RequestValidationError


async def http_exception_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    code = getattr(exc, "code", None) or _default_code_for_status(exc.status_code)
    detail = exc.detail
    message = detail if isinstance(detail, str) else "An error occurred"
    content: Dict[str, Any] = {
        "error": exc.__class__.__name__,
        "message": message,
        "detail": message,
        "code": code,
    }
    if isinstance(detail, (dict, list)):
        content["details"] = detail
    return JSONResponse(status_code=exc.status_code, content=content)


async def validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    raw_errors = exc.errors()
    safe_errors = []
    for err in raw_errors:
        err_copy = dict(err)
        if "ctx" in err_copy and isinstance(err_copy["ctx"], dict):
            err_copy["ctx"] = {k: str(v) for k, v in err_copy["ctx"].items()}
        safe_errors.append(err_copy)

    content: Dict[str, Any] = {
        "error": "RequestValidationError",
        "message": "Invalid request parameters or payload",
        "code": "VALIDATION_ERROR",
        "details": safe_errors,
    }
    return JSONResponse(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, content=content)
