import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:leadlens_enterprise_app/core/errors/app_error.dart';
import 'package:leadlens_enterprise_app/core/network/api_client.dart';
import 'package:leadlens_enterprise_app/features/auth/data/datasources/auth_secure_storage.dart';
import 'package:leadlens_enterprise_app/features/auth/domain/models/auth_session.dart';
import 'package:leadlens_enterprise_app/features/autodialer/data/datasources/campaign_remote_data_source.dart';
import 'package:leadlens_enterprise_app/features/autodialer/data/repositories/campaign_repository.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/campaign.dart';

class MockClient extends http.BaseClient {
  final Future<http.Response> Function(http.BaseRequest request) handler;

  MockClient(this.handler);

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
    accessToken: 'test_token_123',
    tokenType: 'bearer',
    orgCode: 'ORG1001',
    orgId: 1,
  );

  group('Campaign Remote DataSource & Repository Tests', () {
    test('successfully fetches campaigns from /api/v1/autodialer/campaigns with object response', () async {
      final jsonResponse = {
        "agent_id": 2,
        "agent_name": "Test Employee",
        "current_time": "2026-10-13T12:00:00Z",
        "campaigns": [
          {
            "id": 1,
            "name": "Q4 Outreach",
            "description": "Calling prospective leads",
            "status": "upcoming",
            "calling_window": {
              "calling_hours_start": "09:00",
              "calling_hours_end": "18:00",
              "timezone": "UTC",
              "is_open_now": false,
              "opens_at": "09:00 AM"
            },
            "my_leads": {
              "total": 50,
              "pending": 45,
              "retry_pending": 5,
              "completed": 0
            },
            "campaign_end_date": "2026-11-01"
          },
          {
            "id": 2,
            "name": "Active Direct Leads",
            "status": "ongoing",
            "calling_window": {
              "calling_hours_start": "10:00",
              "calling_hours_end": "19:00",
              "timezone": "UTC",
              "is_open_now": true
            },
            "my_leads": {
              "total": 30,
              "pending": 10,
              "retry_pending": 2,
              "completed": 18
            }
          }
        ]
      };

      final client = MockClient((request) async {
        expect(request.url.path, '/api/v1/autodialer/campaigns');
        expect(request.headers['authorization'], 'Bearer test_token_123');
        return http.Response(jsonEncode(jsonResponse), 200, headers: {'content-type': 'application/json'});
      });

      final apiClient = ApiClient(client: client, storage: FakeStorage(activeSession));
      final dataSource = HttpCampaignRemoteDataSource(apiClient: apiClient);
      final repository = EnterpriseCampaignRepository(remoteDataSource: dataSource);

      final campaigns = await repository.getCampaigns();

      expect(campaigns.length, 2);
      expect(campaigns[0].name, 'Q4 Outreach');
      expect(campaigns[0].status, 'upcoming');
      expect(campaigns[0].displayStatus, 'Upcoming');
      expect(campaigns[0].callingWindow?.isOpenNow, isFalse);
      expect(campaigns[0].myLeads?.total, 50);

      expect(campaigns[1].name, 'Active Direct Leads');
      expect(campaigns[1].status, 'ongoing');
      expect(campaigns[1].displayStatus, 'Ongoing');
      expect(campaigns[1].callingWindow?.isOpenNow, isTrue);
      expect(campaigns[1].myLeads?.completed, 18);
    });

    test('supports kanban structure format response', () async {
      final jsonResponse = {
        "view": "kanban",
        "columns": {
          "upcoming": {
            "count": 1,
            "campaigns": [
              {"id": 10, "name": "Upcoming 10", "status": "upcoming"}
            ]
          },
          "ongoing": {
            "count": 1,
            "campaigns": [
              {"id": 20, "name": "Ongoing 20", "status": "ongoing"}
            ]
          }
        }
      };

      final client = MockClient((request) async {
        return http.Response(jsonEncode(jsonResponse), 200, headers: {'content-type': 'application/json'});
      });

      final apiClient = ApiClient(client: client, storage: FakeStorage(activeSession));
      final dataSource = HttpCampaignRemoteDataSource(apiClient: apiClient);
      final campaigns = await dataSource.getCampaigns();

      expect(campaigns.length, 2);
      expect(campaigns.map((c) => c.name).toSet(), {'Upcoming 10', 'Ongoing 20'});
    });

    test('supports raw list response for backwards compatibility', () async {
      final jsonResponse = [
        {"id": 1, "name": "Direct Array Campaign", "status": "active"}
      ];

      final client = MockClient((request) async {
        return http.Response(jsonEncode(jsonResponse), 200, headers: {'content-type': 'application/json'});
      });

      final apiClient = ApiClient(client: client, storage: FakeStorage(activeSession));
      final dataSource = HttpCampaignRemoteDataSource(apiClient: apiClient);
      final campaigns = await dataSource.getCampaigns();

      expect(campaigns.length, 1);
      expect(campaigns.first.name, 'Direct Array Campaign');
    });

    test('CampaignStatusFilter accurately matches status values', () {
      final upcoming = const Campaign(id: 1, name: 'C1', status: 'upcoming');
      final ongoing = const Campaign(id: 2, name: 'C2', status: 'ongoing');
      final active = const Campaign(id: 3, name: 'C3', status: 'active');
      final done = const Campaign(id: 4, name: 'C4', status: 'done');
      final completed = const Campaign(id: 5, name: 'C5', status: 'completed');
      final deleted = const Campaign(id: 6, name: 'C6', status: 'deleted');
      final softDeleted = Campaign(id: 7, name: 'C7', status: 'ongoing', deletedAt: DateTime.now());

      expect(CampaignStatusFilter.upcoming.matches(upcoming), isTrue);
      expect(CampaignStatusFilter.upcoming.matches(ongoing), isFalse);

      expect(CampaignStatusFilter.ongoing.matches(ongoing), isTrue);
      expect(CampaignStatusFilter.ongoing.matches(active), isTrue);
      expect(CampaignStatusFilter.ongoing.matches(done), isFalse);

      expect(CampaignStatusFilter.completed.matches(done), isTrue);
      expect(CampaignStatusFilter.completed.matches(completed), isTrue);
      expect(CampaignStatusFilter.completed.matches(deleted), isFalse);

      expect(CampaignStatusFilter.deleted.matches(deleted), isTrue);
      expect(CampaignStatusFilter.deleted.matches(softDeleted), isTrue);
      expect(CampaignStatusFilter.ongoing.matches(softDeleted), isFalse);
    });

    test('throws MalformedResponseError when API returns unexpected structure', () async {
      final client = MockClient((request) async {
        return http.Response(jsonEncode({"unexpected_key": 123}), 200);
      });

      final apiClient = ApiClient(client: client, storage: FakeStorage(activeSession));
      final dataSource = HttpCampaignRemoteDataSource(apiClient: apiClient);

      expect(() => dataSource.getCampaigns(), throwsA(isA<MalformedResponseError>()));
    });

    test('propagates HTTP 401 SessionExpiredError', () async {
      final client = MockClient((request) async {
        return http.Response(jsonEncode({"detail": "Token expired"}), 401);
      });

      final apiClient = ApiClient(client: client, storage: FakeStorage(activeSession));
      final dataSource = HttpCampaignRemoteDataSource(apiClient: apiClient);

      expect(() => dataSource.getCampaigns(), throwsA(isA<SessionExpiredError>()));
    });

    test('propagates HTTP 500 ServerUnavailableError', () async {
      final client = MockClient((request) async {
        return http.Response('Internal Server Error', 500);
      });

      final apiClient = ApiClient(client: client, storage: FakeStorage(activeSession));
      final dataSource = HttpCampaignRemoteDataSource(apiClient: apiClient);

      expect(() => dataSource.getCampaigns(), throwsA(isA<ServerUnavailableError>()));
    });
  });
}
