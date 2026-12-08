import '../../../../core/errors/app_error.dart';
import '../../../../core/errors/app_error_messages.dart';
import 'auth_session.dart';

/// Represents all UI states of the LeadLens Enterprise authentication lifecycle.
sealed class AuthState {
  const AuthState();
}

/// Initial app startup state while checking for persisted session credentials.
final class AuthInitial extends AuthState {
  const AuthInitial();
}

/// Idle unauthenticated state; user is on the login screen.
final class AuthUnauthenticated extends AuthState {
  const AuthUnauthenticated();
}

/// Authentication request in progress; buttons should show loading indicators.
final class AuthAuthenticating extends AuthState {
  const AuthAuthenticating();
}

/// Successful authentication with active session.
final class AuthAuthenticated extends AuthState {
  final AuthSession session;
  const AuthAuthenticated(this.session);
}

/// CRITICAL BUSINESS RULE:
/// User has must_change_password == true.
/// Must display exact message:
/// "You are not fully onboarded. Please contact your administrator to complete the onboarding process."
/// User CANNOT access the dashboard or establish normal session.
final class AuthIncompleteOnboarding extends AuthState {
  final String message;
  const AuthIncompleteOnboarding({
    this.message = AppErrorMessages.incompleteOnboarding,
  });
}

/// User account has been deactivated by a Super Admin.
/// All active sessions are invalidated server-side.
/// User MUST see the deactivated screen and CANNOT access the app.
final class AuthDeactivated extends AuthState {
  final String message;
  const AuthDeactivated({
    this.message = AppErrorMessages.accountDeactivated,
  });
}

/// Authentication failure state.
final class AuthErrorState extends AuthState {
  final AppError error;
  const AuthErrorState(this.error);
}
