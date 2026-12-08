import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:leadlens_enterprise_app/core/network/api_client.dart';
import 'package:leadlens_enterprise_app/features/auth/data/datasources/auth_secure_storage.dart';
import 'package:leadlens_enterprise_app/features/auth/domain/models/auth_session.dart';
import 'package:leadlens_enterprise_app/features/autodialer/data/datasources/lead_remote_data_source.dart';
import 'package:leadlens_enterprise_app/features/autodialer/data/datasources/mock_lead_remote_data_source.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/autodialer_api_models.dart';

class MockHttpClient extends http.BaseClient {
  final Future<http.Response> Function(http.BaseRequest request) handler;

  MockHttpClient(this.handler);

  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) async {
    final response = await handler(request);
    return http.StreamedResponse(
      Stream.value(response.bodyBytes),
      response.statusCode,
      headers: response.headers,
    );
  }
}

class FakeStorage implements AuthStorageDataSource {
  AuthSession? session;

  FakeStorage([this.session]);

  @override
  Future<void> clearSession() async => session = null;

  @override
  Future<AuthSession?> readSession() async => session;

  @override
  Future<void> saveSession(AuthSession newSession) async => session = newSession;
}

void main() {
  const activeSession = AuthSession(
    accessToken: 'test_token',
    tokenType: 'bearer',
    orgCode: 'ORG1001',
    orgId: 1,
  );

  group('MobileCallLogItem Model Tests', () {
    test('MobileCallLogItem deserializes full json correctly with responded=true', () {
      final json = {
        'id': 980,
        'system_call_id': 'sync_12345',
        'user_id': 3,
        'phone_number': '+919988776655',
        'direction': 'incoming',
        'status': 'missed',
        'duration_seconds': 0,
        'call_timestamp': '2026-11-06T11:20:00+05:30',
        'recording_url': 'https://cdn.example.com/audio.mp3',
        'responded': true,
      };

      final item = MobileCallLogItem.fromJson(json);

      expect(item.id, equals(980));
      expect(item.systemCallId, equals('sync_12345'));
      expect(item.userId, equals(3));
      expect(item.phoneNumber, equals('+919988776655'));
      expect(item.direction, equals('incoming'));
      expect(item.status, equals('missed'));
      expect(item.durationSeconds, equals(0));
      expect(item.recordingUrl, equals('https://cdn.example.com/audio.mp3'));
      expect(item.responded, isTrue);
      expect(item.isResponded, isTrue);
      expect(item.isUnresponded, isFalse);
      expect(item.isMissed, isTrue);
    });

    test('MobileCallLogItem deserializes json with responded=false (unresponded)', () {
      final json = {
        'id': 981,
        'system_call_id': 'sync_12346',
        'user_id': 3,
        'phone_number': '+919876543210',
        'direction': 'incoming',
        'status': 'missed',
        'duration_seconds': 0,
        'call_timestamp': '2026-11-06T11:25:00+05:30',
        'recording_url': null,
        'responded': false,
      };

      final item = MobileCallLogItem.fromJson(json);

      expect(item.id, equals(981));
      expect(item.responded, isFalse);
      expect(item.isResponded, isFalse);
      expect(item.isUnresponded, isTrue);
      expect(item.isMissed, isTrue);
    });

    test('MobileCallLogItem toJson serializes correctly', () {
      final item = MobileCallLogItem(
        id: 982,
        systemCallId: 'sync_982',
        userId: 5,
        phoneNumber: '+919811223344',
        direction: 'incoming',
        status: 'missed',
        durationSeconds: 0,
        callTimestamp: DateTime.parse('2026-11-06T10:00:00Z'),
        recordingUrl: null,
        responded: false,
      );

      final json = item.toJson();

      expect(json['id'], equals(982));
      expect(json['system_call_id'], equals('sync_982'));
      expect(json['user_id'], equals(5));
      expect(json['phone_number'], equals('+919811223344'));
      expect(json['responded'], isFalse);
    });
  });

  group('HttpLeadRemoteDataSource getGeneralCallLogs Tests', () {
    test('passes response_status=unresponded query parameter and parses result', () async {
      String? capturedUrl;
      final mockClient = MockHttpClient((request) async {
        capturedUrl = request.url.toString();
        final body = jsonEncode([
          {
            'id': 980,
            'system_call_id': 'sync_12345',
            'user_id': 3,
            'phone_number': '+919988776655',
            'direction': 'incoming',
            'status': 'missed',
            'duration_seconds': 0,
            'call_timestamp': '2026-11-06T11:20:00+05:30',
            'recording_url': null,
            'responded': false,
          }
        ]);
        return http.Response(body, 200, headers: {'content-type': 'application/json'});
      });

      final apiClient = ApiClient(
        baseUrl: 'https://api.example.com',
        client: mockClient,
        storage: FakeStorage(activeSession),
      );

      final dataSource = HttpLeadRemoteDataSource(apiClient: apiClient);
      final logs = await dataSource.getGeneralCallLogs(
        responseStatus: 'unresponded',
        limit: 50,
      );

      expect(capturedUrl, contains('/mobile/call-logs'));
      expect(capturedUrl, contains('response_status=unresponded'));
      expect(capturedUrl, contains('limit=50'));
      expect(logs.length, equals(1));
      expect(logs.first.id, equals(980));
      expect(logs.first.responded, isFalse);
      expect(logs.first.isUnresponded, isTrue);
    });
  });

  group('MockLeadRemoteDataSource getGeneralCallLogs Tests', () {
    test('filters mock items by response_status=unresponded vs responded', () async {
      final mockSource = MockLeadRemoteDataSource();

      final unrespondedLogs = await mockSource.getGeneralCallLogs(
        responseStatus: 'unresponded',
      );
      for (final log in unrespondedLogs) {
        expect(log.responded, isFalse);
      }

      final respondedLogs = await mockSource.getGeneralCallLogs(
        responseStatus: 'responded',
      );
      for (final log in respondedLogs) {
        expect(log.responded, isTrue);
      }
    });
  });
}
