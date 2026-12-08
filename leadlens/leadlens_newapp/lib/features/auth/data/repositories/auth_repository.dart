import '../../../../core/errors/app_error.dart';
import '../../../../core/network/api_client.dart';
import '../../../profile/domain/services/employee_directory_service.dart';
import '../../domain/models/auth_credentials.dart';
import '../../domain/models/auth_session.dart';
import '../datasources/auth_remote_data_source.dart';
import '../datasources/auth_secure_storage.dart';

abstract interface class AuthRepository {
  Future<AuthSession> login(LoginCredentials credentials);
  Future<AuthSession?> restoreSession({bool validateWithServer = false});
  Future<void> logout();
}

final class EnterpriseAuthRepository implements AuthRepository {
  final AuthRemoteDataSource remoteDataSource;
  final AuthStorageDataSource storageDataSource;
  final ApiClient apiClient;

  EnterpriseAuthRepository({
    required this.remoteDataSource,
    required this.storageDataSource,
    required this.apiClient,
  });

  @override
  Future<AuthSession> login(LoginCredentials credentials) async {
    // Step 2 & 4: Call remote API and validate response
    final response = await remoteDataSource.login(credentials);

    // Step 5: CRITICAL BUSINESS RULE — Check must_change_password
    if (response.mustChangePassword) {
      // User is NOT fully onboarded.
      // Must NOT save token or persist session.
      // Stop normal login flow and throw IncompleteOnboardingError.
      throw const IncompleteOnboardingError();
    }

    // Step 6: User is fully eligible (must_change_password == false).
    // Construct session with validated backend response data
    final session = AuthSession(
      accessToken: response.accessToken,
      tokenType: response.tokenType,
      orgCode: response.orgCode,
      orgId: response.orgId,
    );

    // Persist securely in platform-backed storage
    await storageDataSource.saveSession(session);

    // Expose session to centralized API client
    apiClient.updateSession(session);
    EmployeeDirectoryService.syncFromBackend(apiClient);
    EmployeeDirectoryService.syncFromBackend(apiClient);

    return session;
  }

  @override
  Future<AuthSession?> restoreSession({bool validateWithServer = false}) async {
    final session = await storageDataSource.readSession();
    if (session == null) {
      apiClient.clearSession();
      return null;
    }

    apiClient.updateSession(session);
    EmployeeDirectoryService.syncFromBackend(apiClient);

    if (validateWithServer) {
      try {
        // Ping backend /auth/me to verify token validity
        await apiClient.get('/auth/me');
      } catch (e) {
        if (e is SessionExpiredError || (e is AppError && e.statusCode == 401)) {
          await logout();
          return null;
        }
        // Network timeout / connection issue during startup check: keep local session
      }
    }

    return session;
  }

  @override
  Future<void> logout() async {
    apiClient.clearSession();
    await storageDataSource.clearSession();
  }
}
