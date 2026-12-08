import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/errors/app_error.dart';
import '../../../../core/network/api_client.dart';
import '../../data/repositories/auth_repository.dart';
import '../../domain/models/auth_credentials.dart';
import '../../domain/models/auth_state.dart';

/// StateNotifier governing authentication state and user session lifecycle.
class AuthController extends StateNotifier<AuthState> {
  final AuthRepository repository;

  AuthController({
    required this.repository,
    ApiClient? apiClient,
  }) : super(const AuthInitial()) {
    apiClient?.onSessionExpired = () => logout();
    apiClient?.onAccountDeactivated = (message) => handleDeactivated(message);
  }

  /// Restores session on application startup
  Future<void> restoreSession({bool validateWithServer = false}) async {
    try {
      final session = await repository.restoreSession(validateWithServer: validateWithServer);
      if (session != null) {
        state = AuthAuthenticated(session);
      } else {
        state = const AuthUnauthenticated();
      }
    } catch (_) {
      state = const AuthUnauthenticated();
    }
  }

  /// Submits login credentials and performs the critical authentication flow
  Future<void> login(LoginCredentials credentials) async {
    // Prevent duplicate submissions
    if (state is AuthAuthenticating) return;

    state = const AuthAuthenticating();

    try {
      final session = await repository.login(credentials);
      state = AuthAuthenticated(session);
    } on AccountDeactivatedError catch (e) {
      // Deactivated users cannot log in — show deactivated state, not generic error
      state = AuthDeactivated(message: e.message);
    } on IncompleteOnboardingError catch (e) {
      // Step 5: CRITICAL BUSINESS RULE — must_change_password == true
      state = AuthIncompleteOnboarding(message: e.message);
    } on AppError catch (e) {
      state = AuthErrorState(e);
    } catch (e) {
      state = AuthErrorState(
        UnexpectedError(technicalDetails: e.toString()),
      );
    }
  }

  /// Clears active error / notice state and returns to idle unauthenticated
  void clearNotice() {
    if (state is AuthErrorState || state is AuthIncompleteOnboarding || state is AuthDeactivated) {
      state = const AuthUnauthenticated();
    }
  }

  /// Transitions to the deactivated state.
  /// Called by ApiClient.onAccountDeactivated when the server returns USER_DEACTIVATED.
  void handleDeactivated(String message) {
    state = AuthDeactivated(message: message);
  }

  /// Logs out user, wipes secure storage, and resets state
  Future<void> logout() async {
    try {
      await repository.logout();
    } finally {
      state = const AuthUnauthenticated();
    }
  }
}
