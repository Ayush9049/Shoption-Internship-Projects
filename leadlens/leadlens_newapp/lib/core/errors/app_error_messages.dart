/// LeadLens Enterprise — Centralized Error Messages
///
/// MANDATORY RULE:
/// All commonly reused user-facing error messages must be defined centrally here.
/// Never hardcode error strings inline in widgets, screens, or services.
abstract final class AppErrorMessages {
  // ─── Authentication Errors ────────────────────────────────────────────────
  static const String invalidCredentials =
      'Invalid email or password. Please try again.';

  static const String invalidOrganization =
      'Invalid organization code. Please verify and try again.';

  static const String incompleteOnboarding =
      'You are not fully onboarded. Please contact your administrator to complete the onboarding process.';

  static const String accountDeactivated =
      'Your account has been deactivated. Please contact your organization Super Admin for assistance.';

  static const String sessionExpired =
      'Your session has expired. Please sign in again.';

  static const String unauthorized =
      'Unauthorized access. Please sign in.';

  static const String forbidden =
      'You do not have permission to perform this action.';

  // ─── Network & Connectivity Errors ───────────────────────────────────────
  static const String networkError =
      'Unable to connect. Please check your internet connection.';

  static const String requestTimeout =
      'The request took too long. Please try again.';

  static const String serverUnavailable =
      'Something went wrong on our end. Please try again later.';

  static const String unexpectedError =
      'An unexpected error occurred. Please try again.';

  // ─── Data & Persistence Errors ───────────────────────────────────────────
  static const String malformedResponse =
      'Invalid response received from the server. Please try again later.';

  static const String failedToSaveData =
      'Unable to save session data securely. Please try again.';

  static const String failedToLoadData =
      'Unable to load data. Please try again.';

  static const String failedToSubmit =
      'Failed to submit request. Please try again.';

  // ─── Form Validation Messages ────────────────────────────────────────────
  static const String orgCodeRequired =
      'Organization code is required.';

  static const String emailRequired =
      'Email address is required.';

  static const String emailInvalid =
      'Please enter a valid email address.';

  static const String passwordRequired =
      'Password is required.';

  static const String invalidInput =
      'Please correct the highlighted errors.';
}
