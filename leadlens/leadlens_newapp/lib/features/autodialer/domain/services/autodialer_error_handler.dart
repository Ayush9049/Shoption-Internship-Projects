sealed class AutodialerErrorAction {
  const AutodialerErrorAction();
}

class RedirectToLoginAction extends AutodialerErrorAction {
  const RedirectToLoginAction();
}

class RedirectToPasswordChangeAction extends AutodialerErrorAction {
  const RedirectToPasswordChangeAction();
}

class BlockedStateAction extends AutodialerErrorAction {
  final String code;
  final String message;
  const BlockedStateAction({required this.code, required this.message});
}

class RestoreActiveSessionAction extends AutodialerErrorAction {
  const RestoreActiveSessionAction();
}

class ShowInlineMessageAction extends AutodialerErrorAction {
  final String code;
  final String message;
  const ShowInlineMessageAction({required this.code, required this.message});
}

class GenericErrorAction extends AutodialerErrorAction {
  final String message;
  const GenericErrorAction(this.message);
}

/// Centralized error code handler for Autodialer API errors.
///
/// Handles backend error payloads containing `{ "code": "...", "detail": "..." }`:
/// - TOKEN_EXPIRED, INVALID_TOKEN -> login
/// - SUBSCRIPTION_INACTIVE, FEATURE_NOT_IN_PLAN, AUTODIALING_DISABLED -> blocked state with plain message
/// - PASSWORD_CHANGE_REQUIRED -> password change flow
/// - SESSION_ALREADY_ACTIVE -> restore active session
/// - REASON_REQUIRED, REASON_INVALID, PAUSE_LIMIT_REACHED -> inline message
/// Avoids redirect loops.
class AutodialerErrorHandler {
  const AutodialerErrorHandler();

  static AutodialerErrorAction handle(String? code, {String? defaultMessage}) {
    final normalized = code?.trim().toUpperCase();

    switch (normalized) {
      case 'TOKEN_EXPIRED':
      case 'INVALID_TOKEN':
        return const RedirectToLoginAction();

      case 'PASSWORD_CHANGE_REQUIRED':
        return const RedirectToPasswordChangeAction();

      case 'SUBSCRIPTION_INACTIVE':
        return BlockedStateAction(
          code: 'SUBSCRIPTION_INACTIVE',
          message: defaultMessage ??
              "Your organization's subscription is inactive. Please contact your administrator.",
        );

      case 'FEATURE_NOT_IN_PLAN':
        return BlockedStateAction(
          code: 'FEATURE_NOT_IN_PLAN',
          message: defaultMessage ??
              'Auto-dialing is not included in your current subscription plan.',
        );

      case 'AUTODIALING_DISABLED':
        return BlockedStateAction(
          code: 'AUTODIALING_DISABLED',
          message: defaultMessage ??
              'Auto-dialing is currently disabled for your organization.',
        );

      case 'SESSION_ALREADY_ACTIVE':
        return const RestoreActiveSessionAction();

      case 'PAUSE_LIMIT_REACHED':
        return BlockedStateAction(
          code: 'PAUSE_LIMIT_REACHED',
          message: defaultMessage ??
              'You have reached the maximum pause limit for today.',
        );

      case 'REASON_REQUIRED':
        return ShowInlineMessageAction(
          code: 'REASON_REQUIRED',
          message: defaultMessage ?? 'A reason is required to proceed.',
        );

      case 'REASON_INVALID':
        return ShowInlineMessageAction(
          code: 'REASON_INVALID',
          message: defaultMessage ?? 'The selected reason is invalid.',
        );

      default:
        return GenericErrorAction(
          defaultMessage ?? 'An unexpected error occurred. Please try again.',
        );
    }
  }
}
