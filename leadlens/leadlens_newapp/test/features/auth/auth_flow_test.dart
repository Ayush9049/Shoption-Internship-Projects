import 'dart:convert';
import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:leadlens_enterprise_app/core/errors/app_error.dart';
import 'package:leadlens_enterprise_app/core/errors/app_error_messages.dart';
import 'package:leadlens_enterprise_app/core/network/api_client.dart';
import 'package:leadlens_enterprise_app/features/auth/data/datasources/auth_remote_data_source.dart';
import 'package:leadlens_enterprise_app/features/auth/data/datasources/auth_secure_storage.dart';
import 'package:leadlens_enterprise_app/features/auth/data/repositories/auth_repository.dart';
import 'package:leadlens_enterprise_app/features/auth/domain/models/auth_credentials.dart';
import 'package:leadlens_enterprise_app/features/auth/domain/models/auth_session.dart';
import 'package:leadlens_enterprise_app/features/auth/domain/models/auth_state.dart';
import 'package:leadlens_enterprise_app/features/auth/presentation/controllers/auth_controller.dart';

/// In-memory mock implementation of AuthStorageDataSource for unit testing
class MockAuthStorageDataSource implements AuthStorageDataSource {
  AuthSession? session;
  bool shouldFailOnSave = false;

  @override
  Future<void> saveSession(AuthSession session) async {
    if (shouldFailOnSave) {
      throw const StorageError(technicalDetails: 'Storage disk full / simulated error');
    }
    this.session = session;
  }

  @override
  Future<AuthSession?> readSession() async => session;

  @override
  Future<void> clearSession() async {
    session = null;
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late MockAuthStorageDataSource mockStorage;
  late MockClient mockHttpClient;
  late ApiClient apiClient;
  late HttpAuthRemoteDataSource remoteDataSource;
  late EnterpriseAuthRepository repository;
  late AuthController controller;

  setUp(() {
    mockStorage = MockAuthStorageDataSource();
  });

  void setupDependencies(MockClientHandler handler) {
    mockHttpClient = MockClient(handler);
    apiClient = ApiClient(
      client: mockHttpClient,
      storage: mockStorage,
      baseUrl: 'http://test-server:8000',
    );
    remoteDataSource = HttpAuthRemoteDataSource(
      client: mockHttpClient,
      baseUrl: 'http://test-server:8000',
    );
    repository = EnterpriseAuthRepository(
      remoteDataSource: remoteDataSource,
      storageDataSource: mockStorage,
      apiClient: apiClient,
    );
    controller = AuthController(
      repository: repository,
      apiClient: apiClient,
    );
  }

  group('LeadLens Enterprise Authentication Requirements (TEST 1 - 12)', () {
    // ─── TEST 1 ─────────────────────────────────────────────────────────────
    test('TEST 1: Valid credentials and must_change_password == false -> persists session', () async {
      setupDependencies((request) async {
        if (request.url.path == '/auth/login') {
          return http.Response(
            jsonEncode({
              'access_token': 'jwt_token_123',
              'token_type': 'bearer',
              'must_change_password': false,
              'org_code': 'ORG1001',
              'org_id': 1,
            }),
            200,
          );
        }
        return http.Response('Not Found', 404);
      });

      await controller.login(
        LoginCredentials(
          orgCode: 'ORG1001',
          email: 'admin@shoption.com',
          password: 'Password123',
        ),
      );

      // Verify controller state
      expect(controller.state, isA<AuthAuthenticated>());
      final authState = controller.state as AuthAuthenticated;
      expect(authState.session.accessToken, equals('jwt_token_123'));
      expect(authState.session.orgCode, equals('ORG1001'));
      expect(authState.session.orgId, equals(1));

      // Verify secure storage persistence
      expect(mockStorage.session, isNotNull);
      expect(mockStorage.session!.accessToken, equals('jwt_token_123'));
      expect(mockStorage.session!.orgCode, equals('ORG1001'));

      // Verify API client received active session context
      expect(apiClient.currentOrgCode, equals('ORG1001'));
      expect(apiClient.currentOrgId, equals(1));
    });

    // ─── TEST 2 ─────────────────────────────────────────────────────────────
    test('TEST 2: Valid credentials and must_change_password == true -> displays onboarding error, no session saved', () async {
      setupDependencies((request) async {
        if (request.url.path == '/auth/login') {
          return http.Response(
            jsonEncode({
              'access_token': 'temp_pwd_jwt',
              'token_type': 'bearer',
              'must_change_password': true,
              'org_code': 'ORG1001',
              'org_id': 1,
            }),
            200,
          );
        }
        return http.Response('Not Found', 404);
      });

      await controller.login(
        LoginCredentials(
          orgCode: 'ORG1001',
          email: 'user@shoption.com',
          password: 'TempPassword123',
        ),
      );

      // Verify state is AuthIncompleteOnboarding with exact required message
      expect(controller.state, isA<AuthIncompleteOnboarding>());
      final state = controller.state as AuthIncompleteOnboarding;
      expect(
        state.message,
        equals(AppErrorMessages.incompleteOnboarding),
      );
      expect(
        state.message,
        equals('You are not fully onboarded. Please contact your administrator to complete the onboarding process.'),
      );

      // Verify NO session was persisted
      expect(mockStorage.session, isNull);
      expect(apiClient.currentSession, isNull);
    });

    // ─── TEST 3 ─────────────────────────────────────────────────────────────
    test('TEST 3: Invalid email or password -> displays invalid credentials error, no session persisted', () async {
      setupDependencies((request) async {
        return http.Response(
          jsonEncode({'detail': 'Invalid credentials or user not found'}),
          401,
        );
      });

      await controller.login(
        LoginCredentials(
          orgCode: 'ORG1001',
          email: 'wrong@shoption.com',
          password: 'BadPassword',
        ),
      );

      expect(controller.state, isA<AuthErrorState>());
      final state = controller.state as AuthErrorState;
      expect(state.error, isA<InvalidCredentialsError>());
      expect(state.error.message, equals(AppErrorMessages.invalidCredentials));
      expect(mockStorage.session, isNull);
    });

    // ─── TEST 4 ─────────────────────────────────────────────────────────────
    test('TEST 4: Invalid organization code -> displays invalid organization error, no session persisted', () async {
      setupDependencies((request) async {
        return http.Response(
          jsonEncode({'detail': 'Organization not found'}),
          404,
        );
      });

      await controller.login(
        LoginCredentials(
          orgCode: 'INVALID_ORG',
          email: 'admin@shoption.com',
          password: 'Password123',
        ),
      );

      expect(controller.state, isA<AuthErrorState>());
      final state = controller.state as AuthErrorState;
      expect(state.error, isA<InvalidOrganizationError>());
      expect(state.error.message, equals(AppErrorMessages.invalidOrganization));
      expect(mockStorage.session, isNull);
    });

    // ─── TEST 5 ─────────────────────────────────────────────────────────────
    test('TEST 5: Network unavailable -> displays recoverable connection error', () async {
      setupDependencies((request) async {
        throw const SocketException('Simulated network connection failure');
      });

      await controller.login(
        LoginCredentials(
          orgCode: 'ORG1001',
          email: 'admin@shoption.com',
          password: 'Password123',
        ),
      );

      expect(controller.state, isA<AuthErrorState>());
      final state = controller.state as AuthErrorState;
      expect(state.error, isA<NetworkError>());
      expect(state.error.message, equals(AppErrorMessages.networkError));
      expect(mockStorage.session, isNull);
    });

    // ─── TEST 6 ─────────────────────────────────────────────────────────────
    test('TEST 6: Server returns unexpected 500 error -> handles failure safely without crashing', () async {
      setupDependencies((request) async {
        return http.Response('Internal Server Error', 500);
      });

      await controller.login(
        LoginCredentials(
          orgCode: 'ORG1001',
          email: 'admin@shoption.com',
          password: 'Password123',
        ),
      );

      expect(controller.state, isA<AuthErrorState>());
      final state = controller.state as AuthErrorState;
      expect(state.error, isA<ServerUnavailableError>());
      expect(state.error.message, equals(AppErrorMessages.serverUnavailable));
      expect(mockStorage.session, isNull);
    });

    // ─── TEST 7 ─────────────────────────────────────────────────────────────
    test('TEST 7: Missing access_token or org_code -> rejects malformed response, no session created', () async {
      setupDependencies((request) async {
        // Missing access_token
        return http.Response(
          jsonEncode({
            'token_type': 'bearer',
            'must_change_password': false,
            'org_code': 'ORG1001',
            'org_id': 1,
          }),
          200,
        );
      });

      await controller.login(
        LoginCredentials(
          orgCode: 'ORG1001',
          email: 'admin@shoption.com',
          password: 'Password123',
        ),
      );

      expect(controller.state, isA<AuthErrorState>());
      final state = controller.state as AuthErrorState;
      expect(state.error, isA<MalformedResponseError>());
      expect(mockStorage.session, isNull);
    });

    // ─── TEST 8 ─────────────────────────────────────────────────────────────
    test('TEST 8: Secure storage persistence failure -> handled safely, no session established', () async {
      setupDependencies((request) async {
        return http.Response(
          jsonEncode({
            'access_token': 'token_abc',
            'token_type': 'bearer',
            'must_change_password': false,
            'org_code': 'ORG1001',
            'org_id': 1,
          }),
          200,
        );
      });

      mockStorage.shouldFailOnSave = true;

      await controller.login(
        LoginCredentials(
          orgCode: 'ORG1001',
          email: 'admin@shoption.com',
          password: 'Password123',
        ),
      );

      expect(controller.state, isA<AuthErrorState>());
      final state = controller.state as AuthErrorState;
      expect(state.error, isA<StorageError>());
    });

    // ─── TEST 9 ─────────────────────────────────────────────────────────────
    test('TEST 9: Application restarts after login -> restores saved session', () async {
      mockStorage.session = const AuthSession(
        accessToken: 'saved_token_xyz',
        tokenType: 'bearer',
        orgCode: 'ORG999',
        orgId: 42,
      );

      setupDependencies((request) async {
        return http.Response('OK', 200);
      });

      await controller.restoreSession();

      expect(controller.state, isA<AuthAuthenticated>());
      final authState = controller.state as AuthAuthenticated;
      expect(authState.session.accessToken, equals('saved_token_xyz'));
      expect(authState.session.orgCode, equals('ORG999'));
      expect(apiClient.currentOrgCode, equals('ORG999'));
    });

    // ─── TEST 10 ────────────────────────────────────────────────────────────
    test('TEST 10: User logs out -> clears session and returns to unauthenticated', () async {
      mockStorage.session = const AuthSession(
        accessToken: 'token_to_clear',
        tokenType: 'bearer',
        orgCode: 'ORG1001',
        orgId: 1,
      );

      setupDependencies((request) async {
        return http.Response('OK', 200);
      });

      await controller.restoreSession();
      expect(controller.state, isA<AuthAuthenticated>());

      await controller.logout();

      expect(controller.state, isA<AuthUnauthenticated>());
      expect(mockStorage.session, isNull);
      expect(apiClient.currentSession, isNull);
    });

    // ─── TEST 11 ────────────────────────────────────────────────────────────
    test('TEST 11: Authenticated API request -> automatically attaches Bearer token', () async {
      String? capturedAuthHeader;

      setupDependencies((request) async {
        capturedAuthHeader = request.headers['Authorization'];
        return http.Response(jsonEncode({'status': 'success'}), 200);
      });

      apiClient.updateSession(const AuthSession(
        accessToken: 'super_secret_jwt',
        tokenType: 'bearer',
        orgCode: 'ORG1001',
        orgId: 1,
      ));

      final response = await apiClient.get('/auth/me');
      expect(response.statusCode, equals(200));
      expect(capturedAuthHeader, equals('Bearer super_secret_jwt'));
    });

    // ─── TEST 12 ────────────────────────────────────────────────────────────
    test('TEST 12: 403 response -> handles permission error without wiping active session', () async {
      setupDependencies((request) async {
        return http.Response(jsonEncode({'detail': 'Forbidden resource'}), 403);
      });

      final activeSession = const AuthSession(
        accessToken: 'valid_jwt_token',
        tokenType: 'bearer',
        orgCode: 'ORG1001',
        orgId: 1,
      );
      mockStorage.session = activeSession;
      apiClient.updateSession(activeSession);

      expect(
        () async => await apiClient.get('/restricted/admin-action'),
        throwsA(isA<ForbiddenError>()),
      );

      // Session must NOT be cleared on 403
      expect(apiClient.currentSession, isNotNull);
      expect(mockStorage.session, isNotNull);
    });
  });
}
