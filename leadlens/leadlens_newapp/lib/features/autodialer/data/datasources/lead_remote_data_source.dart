import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import '../../../../core/errors/app_error.dart';
import '../../../../core/network/api_client.dart';
import '../../domain/models/autodialer_api_models.dart';
import '../../domain/models/crm_stage_models.dart';
import '../../domain/models/lead_item.dart';

/// Abstract remote data source for Autodialer leads, stages, tags, remarks & timeline.
abstract interface class LeadRemoteDataSource {
  /// Fetches configured lead stages with settings
  Future<LeadStagesResponse> getLeadStages();

  /// Fetches lead counts grouped by stage for a campaign
  Future<LeadStageCountsResponse> getLeadStageCounts({int? campaignId});

  /// Fetches leads in Kanban board representation
  Future<LeadKanbanData> getKanbanLeads({required int campaignId});

  /// Fetches leads in paginated list representation with optional filters
  Future<LeadsListData> getListLeads({
    required int campaignId,
    String? stageId,
    int? tagId,
    String? search,
    String? status,
    int page = 1,
    int pageSize = 20,
  });

  /// Fetches full lead details, stage locking info and preview timeline
  Future<LeadDetailResponse> getLeadDetail({required int leadId});

  /// Transitions a lead to a new stage with optional remark or followup time
  Future<LeadItem> updateLeadStage({
    required int leadId,
    required int stageId,
    String? remark,
    DateTime? followupAt,
  });

  /// Searches active tags
  Future<List<LeadTag>> getTags({String? search, int limit = 50});

  /// Attaches a tag (by name or existing tag_id)
  Future<List<LeadTag>> attachTag({
    required int leadId,
    String? name,
    int? tagId,
  });

  /// Detaches a tag from a lead
  Future<bool> detachTag({
    required int leadId,
    required int tagId,
  });

  /// Adds a remark to a lead
  Future<LeadRemarkBrief> addRemark({
    required int leadId,
    required String body,
  });

  /// Fetches activity timeline for a lead
  Future<List<TimelineItem>> getTimeline({
    required int leadId,
    String? cursor,
    int limit = 20,
  });

  /// Logs a manual on-demand call outcome on a lead
  Future<LeadItem> logManualCall({
    required int leadId,
    String? phoneNumber,
    required String callCategory,
    String? callSubReason,
    int durationSeconds = 0,
    String? disposition,
    String? notes,
    DateTime? callbackRequestedAt,
    int? stageId,
  });

  /// Fetches missed incoming call logs from the backend
  Future<List<Map<String, dynamic>>> getMissedCallLogs();

  /// Fetches general synced call logs (GET /mobile/call-logs)
  Future<List<MobileCallLogItem>> getGeneralCallLogs({
    String? responseStatus,
    String? phoneNumber,
    int? userId,
    String? callSource,
    int limit = 20,
    int offset = 0,
  });
}

/// HTTP implementation using centralized ApiClient
class HttpLeadRemoteDataSource implements LeadRemoteDataSource {
  final ApiClient apiClient;

  static List<Map<String, dynamic>>? _cachedMissedLogs;
  static DateTime? _lastMissedFetch;

  const HttpLeadRemoteDataSource({required this.apiClient});

  @override
  Future<LeadStagesResponse> getLeadStages() async {
    final response = await apiClient.get('/api/v1/autodialer/lead-stages');
    final dynamic decoded = jsonDecode(response.body);
    if (decoded is! Map<String, dynamic>) {
      throw const MalformedResponseError(
        technicalDetails: 'Expected JSON object in /lead-stages',
      );
    }
    return LeadStagesResponse.fromJson(decoded);
  }

  @override
  Future<LeadStageCountsResponse> getLeadStageCounts({int? campaignId}) async {
    // 1. Try campaign-specific endpoint first if campaignId is present
    if (campaignId != null) {
      try {
        final response = await apiClient.get('/api/v1/autodialer/campaigns/$campaignId/lead-stage-counts');
        final dynamic decoded = jsonDecode(response.body);
        if (decoded is Map<String, dynamic>) {
          return LeadStageCountsResponse.fromJson(decoded);
        }
      } catch (_) {
        // Fall back to query param endpoint below
      }
    }

    // 2. Query param path
    final query = campaignId != null ? '?campaign_id=$campaignId' : '';
    final response = await apiClient.get('/api/v1/autodialer/lead-stage-counts$query');
    final dynamic decoded = jsonDecode(response.body);
    if (decoded is! Map<String, dynamic>) {
      throw const MalformedResponseError(
        technicalDetails: 'Expected JSON object in /lead-stage-counts',
      );
    }
    return LeadStageCountsResponse.fromJson(decoded);
  }

  @override
  Future<LeadKanbanData> getKanbanLeads({required int campaignId}) async {
    final queryParams = <String, String>{
      'campaign_id': campaignId.toString(),
      'view': 'kanban',
    };

    final uri = Uri(
      path: '/api/v1/autodialer/leads',
      queryParameters: queryParams,
    );

    final response = await apiClient.get(uri.toString());
    final dynamic decoded = jsonDecode(response.body);

    if (decoded is! Map<String, dynamic> || decoded['columns'] == null) {
      throw const MalformedResponseError(
        technicalDetails: 'Expected Kanban columns object in /api/v1/autodialer/leads response',
      );
    }

    return LeadKanbanData.fromJson(decoded);
  }

  @override
  Future<LeadsListData> getListLeads({
    required int campaignId,
    String? stageId,
    int? tagId,
    String? search,
    String? status,
    int page = 1,
    int pageSize = 20,
  }) async {
    final isMissedFilter = status != null && status.toLowerCase() == 'missed';
    final effectivePageSize = isMissedFilter ? (pageSize < 100 ? 100 : pageSize) : pageSize;

    final queryParams = <String, String>{
      'campaign_id': campaignId.toString(),
      'view': 'list',
      'page': page.toString(),
      'page_size': effectivePageSize.toString(),
      if (status != null && status.isNotEmpty && !isMissedFilter) 'status': status,
      if (stageId != null && stageId.isNotEmpty) 'stage_id': stageId,
      if (tagId != null) 'tag_id': tagId.toString(),
      if (search != null && search.trim().length >= 3) 'search': search.trim(),
    };

    final uri = Uri(
      path: '/api/v1/autodialer/leads',
      queryParameters: queryParams,
    );

    final response = await apiClient.get(uri.toString());
    final dynamic decoded = jsonDecode(response.body);

    if (decoded is! Map<String, dynamic> || decoded['items'] == null) {
      throw const MalformedResponseError(
        technicalDetails: 'Expected items array in /api/v1/autodialer/leads list response',
      );
    }

    return LeadsListData.fromJson(decoded);
  }

  @override
  Future<LeadDetailResponse> getLeadDetail({required int leadId}) async {
    final response = await apiClient.get('/api/v1/autodialer/leads/$leadId');
    final dynamic decoded = jsonDecode(response.body);
    if (decoded is! Map<String, dynamic>) {
      throw MalformedResponseError(
        technicalDetails: 'Expected JSON object in /leads/$leadId',
      );
    }
    return LeadDetailResponse.fromJson(decoded);
  }

  @override
  Future<LeadItem> updateLeadStage({
    required int leadId,
    required int stageId,
    String? remark,
    DateTime? followupAt,
  }) async {
    final body = <String, dynamic>{
      'stage_id': stageId,
      if (remark != null && remark.trim().isNotEmpty) ...{
        'remark': remark.trim(),
        'notes': remark.trim(),
      },
      if (followupAt != null) ...{
        'callback_at': followupAt.toUtc().toIso8601String(),
        'followup_at': followupAt.toUtc().toIso8601String(),
      },
    };

    final candidateEndpoints = [
      '/api/v1/crm/leads/$leadId/stage',
      '/api/v1/autodialer/leads/$leadId/stage',
    ];

    http.Response? response;
    dynamic lastError;

    for (final path in candidateEndpoints) {
      try {
        final res = await apiClient.patch(path, body: body);
        if (res.statusCode >= 200 && res.statusCode < 300) {
          response = res;
          break;
        }
      } catch (e) {
        lastError = e;
      }
    }

    if (response == null) {
      if (lastError != null) throw lastError;
      throw const ServerUnavailableError(
        technicalDetails: 'Failed to update lead stage across all candidate endpoints',
      );
    }

    final dynamic decoded = jsonDecode(response.body);

    if (decoded is Map<String, dynamic>) {
      if (decoded['lead'] is Map<String, dynamic>) {
        return LeadItem.fromJson(decoded['lead'] as Map<String, dynamic>);
      }
      if (decoded['data'] is Map<String, dynamic> && decoded['data']['first_name'] != null) {
        return LeadItem.fromJson(decoded['data'] as Map<String, dynamic>);
      }
      if (decoded['first_name'] != null) {
        return LeadItem.fromJson(decoded);
      }
      // LeadStageTransitionResponse format
      if (decoded['new_stage_id'] != null || (decoded['data'] is Map && decoded['data']['new_stage_id'] != null)) {
        try {
          final detail = await getLeadDetail(leadId: leadId);
          return LeadItem.fromJson(detail.rawLead);
        } catch (_) {
          final data = (decoded['data'] is Map ? decoded['data'] : decoded) as Map<String, dynamic>;
          final newStageId = data['new_stage_id'] is int
              ? data['new_stage_id'] as int
              : int.tryParse(data['new_stage_id']?.toString() ?? '') ?? stageId;
          final newStageName = data['new_stage_name']?.toString() ?? 'Stage';
          final behaviorStr = data['behavior']?.toString() ?? 'none';

          return LeadItem(
            id: leadId,
            firstName: '',
            phone: '',
            status: 'in_progress',
            stage: LeadStageBrief(
              id: newStageId,
              name: newStageName,
              colorHex: '#2F80ED',
              behavior: StageBehavior.fromString(behaviorStr),
            ),
          );
        }
      }
    }

    throw MalformedResponseError(
      technicalDetails: 'Expected updated lead object in PATCH /leads/$leadId/stage response',
    );
  }

  @override
  Future<List<LeadTag>> getTags({String? search, int limit = 50}) async {
    final queryParams = <String, String>{
      'limit': limit.toString(),
      'include_archived': 'false',
      if (search != null && search.trim().isNotEmpty) 'search': search.trim(),
    };

    final candidatePaths = [
      '/api/v1/admin/tags',
      '/api/v1/crm/tags',
      '/api/v1/autodialer/tags',
    ];

    for (final path in candidatePaths) {
      try {
        final uri = Uri(
          path: path,
          queryParameters: queryParams,
        );

        final response = await apiClient.get(uri.toString());
        if (response.statusCode >= 200 && response.statusCode < 300) {
          final dynamic decoded = jsonDecode(response.body);

          final rawList = decoded is Map<String, dynamic>
              ? (decoded['data'] ?? decoded['items'] ?? [])
              : (decoded is List ? decoded : []);

          final tags = (rawList is List ? rawList : [])
              .whereType<Map<String, dynamic>>()
              .map(LeadTag.fromJson)
              .where((t) => !t.isArchived)
              .toList();

          if (search != null && search.trim().isNotEmpty) {
            final query = search.trim().toLowerCase();
            return tags.where((t) => t.name.toLowerCase().contains(query)).toList();
          }
          return tags;
        }
      } catch (_) {
        // Fallback to next candidate endpoint
      }
    }

    return [];
  }

  @override
  Future<List<LeadTag>> attachTag({
    required int leadId,
    String? name,
    int? tagId,
  }) async {
    final body = <String, dynamic>{};
    if (tagId != null) {
      body['tag_ids'] = [tagId];
      body['tag_id'] = tagId;
    }
    if (name != null) {
      body['tag_names'] = [name];
      body['name'] = name;
    }

    final response = await apiClient.post(
      '/api/v1/autodialer/leads/$leadId/tags',
      body: body,
    );

    final dynamic decoded = jsonDecode(response.body);
    final rawTags = decoded is Map<String, dynamic>
        ? (decoded['tags'] ?? decoded['data'] ?? decoded['items'] ?? [])
        : [];

    return (rawTags is List ? rawTags : [])
        .whereType<Map<String, dynamic>>()
        .map(LeadTag.fromJson)
        .toList();
  }

  @override
  Future<bool> detachTag({
    required int leadId,
    required int tagId,
  }) async {
    final response = await apiClient.delete('/api/v1/autodialer/leads/$leadId/tags/$tagId');
    return response.statusCode >= 200 && response.statusCode < 300;
  }

  @override
  Future<LeadRemarkBrief> addRemark({
    required int leadId,
    required String body,
  }) async {
    final payload = <String, dynamic>{'body': body.trim(), 'remark': body.trim()};
    final response = await apiClient.post(
      '/api/v1/autodialer/leads/$leadId/remarks',
      body: payload,
    );

    final dynamic decoded = jsonDecode(response.body);
    if (decoded is! Map<String, dynamic>) {
      throw MalformedResponseError(
        technicalDetails: 'Expected JSON object in POST /leads/$leadId/remarks',
      );
    }

    final data = decoded['data'] is Map<String, dynamic> ? decoded['data'] as Map<String, dynamic> : decoded;
    return LeadRemarkBrief.fromJson(data);
  }

  @override
  Future<List<TimelineItem>> getTimeline({
    required int leadId,
    String? cursor,
    int limit = 20,
  }) async {
    final queryParams = <String, String>{
      'limit': limit.toString(),
      if (cursor != null && cursor.isNotEmpty) 'cursor': cursor,
    };
    final uri = Uri(
      path: '/api/v1/autodialer/leads/$leadId/timeline',
      queryParameters: queryParams,
    );

    final response = await apiClient.get(uri.toString());
    final dynamic decoded = jsonDecode(response.body);

    final rawList = decoded is Map<String, dynamic>
        ? (decoded['items'] ?? decoded['timeline'] ?? [])
        : (decoded is List ? decoded : []);

    return (rawList is List ? rawList : [])
        .whereType<Map<String, dynamic>>()
        .map(TimelineItem.fromJson)
        .toList();
  }

  @override
  Future<LeadItem> logManualCall({
    required int leadId,
    String? phoneNumber,
    required String callCategory,
    String? callSubReason,
    int durationSeconds = 0,
    String? disposition,
    String? notes,
    DateTime? callbackRequestedAt,
    int? stageId,
  }) async {
    // If this is an unrecognized or synthetic lead from an incoming missed call
    if (leadId <= 0 && phoneNumber != null && phoneNumber.trim().isNotEmpty) {
      final manualPayload = <String, dynamic>{
        'phone_number': phoneNumber.trim(),
        'call_category': callCategory,
        'call_sub_reason': ?callSubReason,
        'duration_seconds': durationSeconds,
        'disposition': ?disposition,
        if (notes != null && notes.trim().isNotEmpty) 'notes': notes.trim(),
        'callback_requested_at': ?callbackRequestedAt?.toIso8601String(),
        'stage_id': ?stageId,
        'call_source': 'manual',
      };
      try {
        await apiClient.post(
          '/mobile/call-logs/manual-outcome',
          body: manualPayload,
        );
      } catch (e) {
        debugPrint('[LeadRemoteDataSource] /mobile/call-logs/manual-outcome fallback: $e');
      }
      return LeadItem(
        id: leadId,
        firstName: 'Missed Call',
        phone: phoneNumber,
        status: 'call_done',
        lastCallOutcome: callCategory,
        notes: notes,
        tags: const [LeadTag(id: 999991, name: 'Called Back', colorHex: '#10B981')],
      );
    }

    final payload = <String, dynamic>{
      'call_category': callCategory,
      'call_sub_reason': ?callSubReason,
      'duration_seconds': durationSeconds,
      'disposition': ?disposition,
      if (notes != null && notes.trim().isNotEmpty) 'notes': notes.trim(),
      'callback_requested_at': ?callbackRequestedAt?.toIso8601String(),
      'stage_id': ?stageId,
    };

    final response = await apiClient.post(
      '/api/v1/autodialer/leads/$leadId/log-call',
      body: payload,
    );

    try {
      final detail = await getLeadDetail(leadId: leadId);
      return LeadItem.fromJson(detail.rawLead);
    } catch (_) {
      final dynamic decoded = jsonDecode(response.body);
      if (decoded is Map<String, dynamic>) {
        return LeadItem(
          id: leadId,
          firstName: '',
          phone: '',
          status: decoded['status']?.toString() ?? 'call_done',
          attemptCount: decoded['attempt_count'] is int ? decoded['attempt_count'] as int : 1,
        );
      }
      throw MalformedResponseError(
        technicalDetails: 'Expected JSON object in POST /leads/$leadId/log-call',
      );
    }
  }

  @override
  Future<List<MobileCallLogItem>> getGeneralCallLogs({
    String? responseStatus,
    String? phoneNumber,
    int? userId,
    String? callSource,
    int limit = 20,
    int offset = 0,
  }) async {
    final queryParams = <String, String>{
      'limit': limit.toString(),
      'offset': offset.toString(),
      if (responseStatus != null && responseStatus.isNotEmpty)
        'response_status': responseStatus,
      if (phoneNumber != null && phoneNumber.isNotEmpty)
        'phone_number': phoneNumber,
      if (userId != null) 'user_id': userId.toString(),
      if (callSource != null && callSource.isNotEmpty)
        'call_source': callSource,
    };
    final uri = Uri(path: '/mobile/call-logs', queryParameters: queryParams);
    try {
      final response = await apiClient.get(uri.toString());
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final dynamic decoded = jsonDecode(response.body);
        if (decoded is List) {
          return decoded
              .whereType<Map<String, dynamic>>()
              .map((e) => MobileCallLogItem.fromJson(e))
              .toList();
        }
      }
    } catch (e) {
      debugPrint('[LeadRemoteDataSource] getGeneralCallLogs error: $e');
    }
    return [];
  }

  @override
  Future<List<Map<String, dynamic>>> getMissedCallLogs() async {
    final now = DateTime.now();
    if (_cachedMissedLogs != null &&
        _lastMissedFetch != null &&
        now.difference(_lastMissedFetch!) < const Duration(seconds: 20)) {
      return _cachedMissedLogs!;
    }

    final List<Map<String, dynamic>> missedLogs = [];
    final Set<String> seenIds = <String>{};

    try {
      final responses = await Future.wait([
        apiClient
            .get('/mobile/tracking/call-logs?range=all&filter=unresponded&page_size=100')
            .catchError((_) => apiClient.get('/mobile/tracking/call-logs?range=all&filter=missed&page_size=100'))
            .catchError((_) => http.Response('{}', 500)),
        apiClient
            .get('/mobile/call-logs?response_status=unresponded&limit=100')
            .catchError((_) => apiClient.get('/mobile/call-logs?limit=100'))
            .catchError((_) => http.Response('[]', 500)),
      ]);

      // 1. Process /mobile/tracking/call-logs
      final trackingRes = responses[0];
      if (trackingRes.statusCode >= 200 && trackingRes.statusCode < 300) {
        final dynamic decoded = jsonDecode(trackingRes.body);
        if (decoded is Map<String, dynamic> && decoded['items'] is List) {
          for (final item in (decoded['items'] as List)) {
            if (item is Map<String, dynamic>) {
              // Exclude already responded calls if flagged
              if (item['responded'] == true) continue;
              final idKey = '${item['id']}_${item['phone_number']}';
              if (seenIds.add(idKey)) {
                missedLogs.add(item);
              }
            }
          }
        }
      }

      // 2. Process /mobile/call-logs
      final callLogsRes = responses[1];
      if (callLogsRes.statusCode >= 200 && callLogsRes.statusCode < 300) {
        final dynamic decoded = jsonDecode(callLogsRes.body);
        if (decoded is List) {
          for (final item in decoded) {
            if (item is Map<String, dynamic>) {
              final direction = (item['direction'] ?? '').toString().toLowerCase().trim();
              final status = (item['status'] ?? '').toString().toLowerCase().trim();
              final duration = (item['duration_seconds'] as num?)?.toInt() ?? 0;
              final isMissed = (direction == 'incoming' &&
                  (status == 'missed' || status == 'no_answer' || (status != 'completed' && duration == 0)));
              final isResponded = item['responded'] == true;
              if (isMissed && !isResponded) {
                final idKey = '${item['id']}_${item['phone_number']}';
                if (seenIds.add(idKey)) {
                  missedLogs.add(item);
                }
              }
            }
          }
        }
      }

      _cachedMissedLogs = missedLogs;
      _lastMissedFetch = now;
    } catch (_) {}

    return missedLogs;
  }
}
