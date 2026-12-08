import 'dart:convert';
import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:leadlens_enterprise_app/core/errors/app_error.dart';
import 'package:leadlens_enterprise_app/core/errors/app_error_messages.dart';
import 'package:leadlens_enterprise_app/core/network/api_client.dart';
import 'package:leadlens_enterprise_app/features/auth/data/datasources/auth_secure_storage.dart';
import 'package:leadlens_enterprise_app/features/auth/domain/models/auth_session.dart';
import 'package:leadlens_enterprise_app/features/profile/data/datasources/profile_remote_data_source.dart';
import 'package:leadlens_enterprise_app/features/profile/data/repositories/profile_repository.dart';

class MockAuthStorageDataSource implements AuthStorageDataSource {
  AuthSession? session;

  @override
  Future<void> saveSession(AuthSession session) async {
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
  late HttpProfileRemoteDataSource remoteDataSource;
  late EnterpriseProfileRepository repository;

  final testSession = const AuthSession(
    accessToken: 'test_token_abc123',
    tokenType: 'bearer',
    orgCode: 'ORG1001',
    orgId: 1,
  );

  setUp(() {
    mockStorage = MockAuthStorageDataSource()..session = testSession;
  });

  void setupDependencies(MockClientHandler handler) {
    mockHttpClient = MockClient(handler);
    apiClient = ApiClient(
      client: mockHttpClient,
      storage: mockStorage,
      baseUrl: 'http://test-server:8000',
    );
    apiClient.updateSession(testSession);
    remoteDataSource = HttpProfileRemoteDataSource(apiClient: apiClient);
    repository = EnterpriseProfileRepository(remoteDataSource: remoteDataSource);
  }

  group('LeadLens Enterprise Profile Requirements (Scenarios 1 - 10, 14)', () {
    // ─── Scenario 1 & 2 & 3 & 4 ──────────────────────────────────────────────
    test('Scenario 1-4: Both APIs return valid data, fields mapped correctly from /auth/me and /auth/organization', () async {
      String? capturedMeAuthHeader;
      String? capturedOrgAuthHeader;

      setupDependencies((request) async {
        if (request.url.path == '/auth/me') {
          capturedMeAuthHeader = request.headers['Authorization'];
          return http.Response(
            jsonEncode({
              'user_id': '1',
              'tenant_id': 1,
              'org_id': 1,
              'org_code': 'ORG1001',
              'role': 'super_admin',
              'scope': 'full_access',
            }),
            200,
          );
        } else if (request.url.path == '/auth/organization') {
          capturedOrgAuthHeader = request.headers['Authorization'];
          return http.Response(
            jsonEncode({
              'id': 1,
              'org_code': 'ORG1001',
              'org_name': 'Shoption',
              'gst_number': '27AABCS1234F1Z5',
              'status': 'active',
              'created_at': '2026-10-12T12:06:20.015026',
            }),
            200,
          );
        }
        return http.Response('Not Found', 404);
      });

      final profileData = await repository.getProfileData();

      // Verification of the four required fields:
      expect(profileData.orgCode, equals('ORG1001'));
      expect(profileData.role, equals('super_admin'));
      expect(profileData.orgName, equals('Shoption'));
      expect(profileData.status, equals('active'));

      // Verification of source attribution:
      expect(profileData.user.orgCode, equals('ORG1001'));
      expect(profileData.user.role, equals('super_admin'));
      expect(profileData.organization.orgName, equals('Shoption'));
      expect(profileData.organization.status, equals('active'));

      // Verification of authenticated Bearer token on both requests (Scenario 14):
      expect(capturedMeAuthHeader, equals('Bearer test_token_abc123'));
      expect(capturedOrgAuthHeader, equals('Bearer test_token_abc123'));
    });

    // ─── Scenario 5: Missing or nullable fields handled safely ───────────────
    test('Scenario 5: Missing or nullable fields handled safely with fallback', () async {
      setupDependencies((request) async {
        if (request.url.path == '/auth/me') {
          // Missing org_code and role
          return http.Response(jsonEncode({}), 200);
        } else if (request.url.path == '/auth/organization') {
          // Missing org_name and status
          return http.Response(jsonEncode({}), 200);
        }
        return http.Response('Not Found', 404);
      });

      final profileData = await repository.getProfileData();

      expect(profileData.orgCode, equals('Not available'));
      expect(profileData.role, equals('Not available'));
      expect(profileData.orgName, equals('Not available'));
      expect(profileData.status, equals('Not available'));
    });

    // ─── Scenario 6: Network failure displays centralized error message ──────
    test('Scenario 6: Network failure throws NetworkError with centralized message', () async {
      setupDependencies((request) async {
        throw const SocketException('Connection lost');
      });

      await expectLater(
        () => repository.getProfileData(),
        throwsA(isA<NetworkError>().having(
          (e) => e.message,
          'message',
          equals(AppErrorMessages.networkError),
        )),
      );
    });

    // ─── Scenario 7: Server error displays appropriate user message ──────────
    test('Scenario 7: Server error (500) throws ServerUnavailableError', () async {
      setupDependencies((request) async {
        return http.Response('Internal Server Error', 500);
      });

      await expectLater(
        () => repository.getProfileData(),
        throwsA(isA<ServerUnavailableError>().having(
          (e) => e.message,
          'message',
          equals(AppErrorMessages.serverUnavailable),
        )),
      );
    });

    // ─── Scenario 8: HTTP 401 triggers session-expiration flow ───────────────
    test('Scenario 8: HTTP 401 triggers session expiration and clears stored session', () async {
      bool sessionExpiredNotified = false;

      mockHttpClient = MockClient((request) async {
        return http.Response('Unauthorized', 401);
      });

      apiClient = ApiClient(
        client: mockHttpClient,
        storage: mockStorage,
        baseUrl: 'http://test-server:8000',
        onSessionExpired: () {
          sessionExpiredNotified = true;
        },
      );
      apiClient.updateSession(testSession);
      remoteDataSource = HttpProfileRemoteDataSource(apiClient: apiClient);
      repository = EnterpriseProfileRepository(remoteDataSource: remoteDataSource);

      await expectLater(
        () => repository.getProfileData(),
        throwsA(isA<SessionExpiredError>()),
      );

      // Session must be cleared on 401
      expect(sessionExpiredNotified, isTrue);
      expect(mockStorage.session, isNull);
      expect(apiClient.currentSession, isNull);
    });

    // ─── Scenario 9: HTTP 403 does not automatically clear the session ───────
    test('Scenario 9: HTTP 403 throws ForbiddenError without wiping user session', () async {
      setupDependencies((request) async {
        return http.Response(jsonEncode({'detail': 'Forbidden'}), 403);
      });

      await expectLater(
        () => repository.getProfileData(),
        throwsA(isA<ForbiddenError>()),
      );

      // Session MUST be retained on 403
      expect(mockStorage.session, isNotNull);
      expect(apiClient.currentSession, isNotNull);
    });

    // ─── Scenario 10: Retry after failure succeeds ───────────────────────────
    test('Scenario 10: Retry after failure successfully loads profile', () async {
      int callCount = 0;

      setupDependencies((request) async {
        callCount++;
        if (callCount <= 2) {
          // Fail first attempt (both parallel calls fail)
          throw const SocketException('Transient network error');
        }

        if (request.url.path == '/auth/me') {
          return http.Response(
            jsonEncode({
              'user_id': '1',
              'org_code': 'ORG1001',
              'role': 'super_admin',
            }),
            200,
          );
        } else {
          return http.Response(
            jsonEncode({
              'org_code': 'ORG1001',
              'org_name': 'Shoption',
              'status': 'active',
            }),
            200,
          );
        }
      });

      // First call fails
      await expectLater(
        () => repository.getProfileData(),
        throwsA(isA<NetworkError>()),
      );

      // Second call (retry) succeeds
      final retriedData = await repository.getProfileData();
      expect(retriedData.orgCode, equals('ORG1001'));
      expect(retriedData.orgName, equals('Shoption'));
    });
  });
}
