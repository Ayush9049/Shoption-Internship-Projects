import 'app_error_messages.dart';

/// Base class for all application-level errors in LeadLens Enterprise.
///
/// Ensures separation of user-facing messages from technical error details,
/// and prevents raw exceptions or stack traces from reaching UI layers.
sealed class AppError implements Exception {
  final String message;
  final String? technicalDetails;
  final int? statusCode;
  final String? code;

  const AppError({
    required this.message,
    this.technicalDetails,
    this.statusCode,
    this.code,
  });

  @override
  String toString() => 'AppError: $message (Status: $statusCode, Code: $code)';
}

/// Structured error returned from backend with an error code
final class BackendApiError extends AppError {
  const BackendApiError({
    required super.message,
    super.code,
    super.technicalDetails,
    super.statusCode,
  });
}

/// Network connectivity failures (e.g., SocketException, no internet).
final class NetworkError extends AppError {
  const NetworkError({
    super.message = AppErrorMessages.networkError,
    super.technicalDetails,
  });
}

/// Request timed out.
final class TimeoutError extends AppError {
  const TimeoutError({
    super.message = AppErrorMessages.requestTimeout,
    super.technicalDetails,
  });
}

/// Server unavailable or internal server errors (500, 502, 503, 504).
final class ServerUnavailableError extends AppError {
  const ServerUnavailableError({
    super.message = AppErrorMessages.serverUnavailable,
    super.technicalDetails,
    super.statusCode,
  });
}

/// Login credential rejection (invalid email or password).
final class InvalidCredentialsError extends AppError {
  const InvalidCredentialsError({
    super.message = AppErrorMessages.invalidCredentials,
    super.technicalDetails,
    super.statusCode = 401,
  });
}

/// Organization code not found or invalid tenant.
final class InvalidOrganizationError extends AppError {
  const InvalidOrganizationError({
    super.message = AppErrorMessages.invalidOrganization,
    super.technicalDetails,
    super.statusCode = 404,
  });
}

/// User has must_change_password == true (incomplete onboarding).
final class IncompleteOnboardingError extends AppError {
  const IncompleteOnboardingError({
    super.message = AppErrorMessages.incompleteOnboarding,
    super.technicalDetails,
  });
}

/// User account has been deactivated by a Super Admin.
/// All active tokens are revoked server-side.
/// Must clear session and navigate to deactivated screen — never to dashboard.
final class AccountDeactivatedError extends AppError {
  const AccountDeactivatedError({
    super.message = AppErrorMessages.accountDeactivated,
    super.technicalDetails,
    super.statusCode = 403,
    super.code = 'USER_DEACTIVATED',
  });
}

/// Unauthorized error for an existing session (token expired or invalidated).
final class UnauthorizedError extends AppError {
  const UnauthorizedError({
    super.message = AppErrorMessages.unauthorized,
    super.technicalDetails,
    super.statusCode = 401,
  });
}

/// Forbidden error (403) — user does not have permission for this resource.
/// NOTE: Must NOT automatically clear active session.
final class ForbiddenError extends AppError {
  const ForbiddenError({
    super.message = AppErrorMessages.forbidden,
    super.technicalDetails,
    super.statusCode = 403,
  });
}

/// Session expired error.
final class SessionExpiredError extends AppError {
  const SessionExpiredError({
    super.message = AppErrorMessages.sessionExpired,
    super.technicalDetails,
    super.statusCode = 401,
  });
}

/// Backend returned an unexpected or malformed response format.
final class MalformedResponseError extends AppError {
  const MalformedResponseError({
    super.message = AppErrorMessages.malformedResponse,
    super.technicalDetails,
  });
}

/// Local secure storage failure.
final class StorageError extends AppError {
  const StorageError({
    super.message = AppErrorMessages.failedToSaveData,
    super.technicalDetails,
  });
}

/// Client-side input or form validation failure.
final class ValidationError extends AppError {
  const ValidationError({
    super.message = AppErrorMessages.invalidInput,
    super.technicalDetails,
  });
}

/// Fallback for unclassified exceptions.
final class UnexpectedError extends AppError {
  const UnexpectedError({
    super.message = AppErrorMessages.unexpectedError,
    super.technicalDetails,
    super.statusCode,
  });
}
