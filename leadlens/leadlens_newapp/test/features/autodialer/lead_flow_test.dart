import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:leadlens_enterprise_app/core/errors/app_error.dart';
import 'package:leadlens_enterprise_app/core/network/api_client.dart';
import 'package:leadlens_enterprise_app/features/auth/data/datasources/auth_secure_storage.dart';
import 'package:leadlens_enterprise_app/features/auth/domain/models/auth_session.dart';
import 'package:leadlens_enterprise_app/features/autodialer/data/datasources/lead_remote_data_source.dart';
import 'package:leadlens_enterprise_app/features/autodialer/data/repositories/lead_repository.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/lead_item.dart';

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
    accessToken: 'test_leads_jwt_token',
    tokenType: 'bearer',
    orgCode: 'ORG1001',
    orgId: 1,
  );

  group('Lead Remote DataSource & Repository Tests', () {
    test('successfully fetches and parses Kanban response (view=kanban)', () async {
      final jsonResponse = {
        "view": "kanban",
        "campaign_id": 1,
        "campaign_name": "Outbound Sales Q4",
        "columns": {
          "assigned": {
            "count": 1,
            "leads": [
              {
                "id": 101,
                "first_name": "Rajesh",
                "last_name": "Kumar",
                "phone": "+919876543210",
                "city": "Mumbai",
                "notes": "Followup urgently",
                "campaign_id": 1,
                "campaign_name": "Outbound Sales Q4",
                "status": "assigned",
                "attempt_count": 0,
                "last_called_at": null,
                "last_call_outcome": null,
                "last_call_sub_reason": null,
                "disposition": null,
                "disposition_notes": null,
                "retry_after": null
              }
            ]
          },
          "retry_pending": {
            "count": 1,
            "leads": [
              {
                "id": 102,
                "first_name": "Anita",
                "last_name": "Sharma",
                "phone": "+919811223344",
                "city": "Delhi",
                "notes": null,
                "campaign_id": 1,
                "campaign_name": "Outbound Sales Q4",
                "status": "retry_pending",
                "attempt_count": 2,
                "last_called_at": "2026-10-13T14:30:00+05:30",
                "last_call_outcome": "not_connected",
                "last_call_sub_reason": "busy",
                "retry_after": "2026-10-13T15:30:00+05:30"
              }
            ]
          },
          "call_done": {
            "count": 0,
            "leads": []
          },
          "failed": {
            "count": 0,
            "leads": []
          }
        }
      };

      final client = MockClient((request) async {
        expect(request.url.path, '/api/v1/autodialer/leads');
        expect(request.url.queryParameters['campaign_id'], '1');
        expect(request.url.queryParameters['view'], 'kanban');
        expect(request.headers['authorization'], 'Bearer test_leads_jwt_token');

        return http.Response(
          jsonEncode(jsonResponse),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      final apiClient = ApiClient(client: client, storage: FakeStorage(activeSession));
      final dataSource = HttpLeadRemoteDataSource(apiClient: apiClient);
      final repo = EnterpriseLeadRepository(remoteDataSource: dataSource);

      final kanbanData = await repo.getKanbanLeads(campaignId: 1);

      expect(kanbanData.campaignId, 1);
      expect(kanbanData.campaignName, 'Outbound Sales Q4');
      expect(kanbanData.totalCount, 2);

      // Assigned column
      expect(kanbanData.assignedColumn.count, 1);
      expect(kanbanData.assignedColumn.leads.first.fullName, 'Rajesh Kumar');
      expect(kanbanData.assignedColumn.leads.first.city, 'Mumbai');
      expect(kanbanData.assignedColumn.leads.first.displayStatus, 'Assigned');

      // Retry Pending column
      expect(kanbanData.retryPendingColumn.count, 1);
      final retryLead = kanbanData.retryPendingColumn.leads.first;
      expect(retryLead.fullName, 'Anita Sharma');
      expect(retryLead.attemptCount, 2);
      expect(retryLead.displaySubReason, 'Busy');
      expect(retryLead.displayRetryTime, isNotNull);
    });

    test('successfully fetches and parses List view response (view=list)', () async {
      final jsonResponse = {
        "agent_id": 5,
        "agent_name": "Amit Verma",
        "campaign_id": 1,
        "campaign_name": "Outbound Sales Q4",
        "campaign_status": "ongoing",
        "total_count": 42,
        "page": 1,
        "page_size": 20,
        "summary": {
          "assigned": 12,
          "retry_pending": 3,
          "call_done": 25,
          "failed": 2
        },
        "items": [
          {
            "id": 101,
            "first_name": "Rajesh",
            "last_name": "Kumar",
            "phone": "+919876543210",
            "status": "assigned",
            "attempt_count": 0
          }
        ]
      };

      final client = MockClient((request) async {
        expect(request.url.path, '/api/v1/autodialer/leads');
        expect(request.url.queryParameters['campaign_id'], '1');
        expect(request.url.queryParameters['view'], 'list');
        expect(request.url.queryParameters['page'], '1');
        expect(request.url.queryParameters['page_size'], '20');

        return http.Response(
          jsonEncode(jsonResponse),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      final apiClient = ApiClient(client: client, storage: FakeStorage(activeSession));
      final dataSource = HttpLeadRemoteDataSource(apiClient: apiClient);
      final listData = await dataSource.getListLeads(campaignId: 1, page: 1, pageSize: 20);

      expect(listData.totalCount, 42);
      expect(listData.page, 1);
      expect(listData.totalPages, 3);
      expect(listData.hasNextPage, isTrue);
      expect(listData.hasPreviousPage, isFalse);
      expect(listData.summary['call_done'], 25);
      expect(listData.items.length, 1);
    });

    test('LeadItem model helper methods behave correctly', () {
      final lead = LeadItem(
        id: 1,
        firstName: 'John',
        lastName: 'Doe',
        phone: '12345',
        status: 'retry_pending',
        lastCallSubReason: 'switched_off',
        retryAfter: DateTime.parse('2026-10-13T15:30:00Z'),
      );

      expect(lead.fullName, 'John Doe');
      expect(lead.displayStatus, 'Retry Pending');
      expect(lead.displaySubReason, 'Switched Off');
      expect(lead.displayRetryTime, contains('Retry at'));

      final singleNameLead = const LeadItem(
        id: 2,
        firstName: 'Madonna',
        phone: '99999',
        status: 'assigned',
      );
      expect(singleNameLead.fullName, 'Madonna');
      expect(singleNameLead.displayRetryTime, isNull);
      expect(singleNameLead.displaySubReason, isNull);
    });

    test('throws MalformedResponseError when response is invalid format', () async {
      final client = MockClient((request) async {
        return http.Response(jsonEncode({"unexpected": 123}), 200);
      });

      final apiClient = ApiClient(client: client, storage: FakeStorage(activeSession));
      final dataSource = HttpLeadRemoteDataSource(apiClient: apiClient);

      expect(() => dataSource.getKanbanLeads(campaignId: 1), throwsA(isA<MalformedResponseError>()));
      expect(() => dataSource.getListLeads(campaignId: 1), throwsA(isA<MalformedResponseError>()));
    });

    test('propagates HTTP 401 SessionExpiredError', () async {
      final client = MockClient((request) async {
        return http.Response(jsonEncode({"detail": "Token expired"}), 401);
      });

      final apiClient = ApiClient(client: client, storage: FakeStorage(activeSession));
      final dataSource = HttpLeadRemoteDataSource(apiClient: apiClient);

      expect(() => dataSource.getKanbanLeads(campaignId: 1), throwsA(isA<SessionExpiredError>()));
    });

    test('propagates HTTP 500 ServerUnavailableError', () async {
      final client = MockClient((request) async {
        return http.Response('Server Error', 500);
      });

      final apiClient = ApiClient(client: client, storage: FakeStorage(activeSession));
      final dataSource = HttpLeadRemoteDataSource(apiClient: apiClient);

      expect(() => dataSource.getKanbanLeads(campaignId: 1), throwsA(isA<ServerUnavailableError>()));
    });
  });
}
