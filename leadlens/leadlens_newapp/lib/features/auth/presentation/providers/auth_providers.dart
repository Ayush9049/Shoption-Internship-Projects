import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http/http.dart' as http;
import '../../../../core/network/api_client.dart';
import '../../data/datasources/auth_remote_data_source.dart';
import '../../data/datasources/auth_secure_storage.dart';
import '../../data/repositories/auth_repository.dart';
import '../../domain/models/auth_session.dart';
import '../../domain/models/auth_state.dart';
import '../controllers/auth_controller.dart';

/// Provider for underlying secure storage datasource
final authStorageProvider = Provider<AuthStorageDataSource>((ref) {
  return SecureAuthStorageDataSource();
});

/// Provider for HTTP client instance
final httpClientProvider = Provider<http.Client>((ref) {
  final client = http.Client();
  ref.onDispose(client.close);
  return client;
});

/// Provider for remote auth datasource
final authRemoteDataSourceProvider = Provider<AuthRemoteDataSource>((ref) {
  final client = ref.watch(httpClientProvider);
  return HttpAuthRemoteDataSource(client: client);
});

/// Provider for centralized ApiClient
final apiClientProvider = Provider<ApiClient>((ref) {
  final client = ref.watch(httpClientProvider);
  final storage = ref.watch(authStorageProvider);

  return ApiClient(
    client: client,
    storage: storage,
  );
});

/// Provider for AuthRepository
final authRepositoryProvider = Provider<AuthRepository>((ref) {
  final remote = ref.watch(authRemoteDataSourceProvider);
  final storage = ref.watch(authStorageProvider);
  final api = ref.watch(apiClientProvider);

  return EnterpriseAuthRepository(
    remoteDataSource: remote,
    storageDataSource: storage,
    apiClient: api,
  );
});

/// Main provider for AuthController StateNotifier
final authControllerProvider =
    StateNotifierProvider<AuthController, AuthState>((ref) {
  final repo = ref.watch(authRepositoryProvider);
  final api = ref.watch(apiClientProvider);
  return AuthController(
    repository: repo,
    apiClient: api,
  );
});

/// Convenience selector for active authenticated session (or null)
final currentSessionProvider = Provider<AuthSession?>((ref) {
  final state = ref.watch(authControllerProvider);
  if (state is AuthAuthenticated) {
    return state.session;
  }
  return null;
});

/// Convenience selector for active organization code
final currentOrgCodeProvider = Provider<String?>((ref) {
  final session = ref.watch(currentSessionProvider);
  return session?.orgCode;
});
