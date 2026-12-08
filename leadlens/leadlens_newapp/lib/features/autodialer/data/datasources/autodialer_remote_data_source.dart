import 'dart:convert';
import 'package:flutter/foundation.dart';
import '../../../../core/network/api_client.dart';
import '../../domain/models/autodialer_api_models.dart';
import '../../domain/models/lead_item.dart';

abstract interface class AutodialerRemoteDataSource {
  Future<AutodialerMeResponse> getMeStatus({int? campaignId});
  Future<SessionCreateResponse> startSession(int campaignId);
  Future<ActiveSessionSyncResponse> getActiveSession({int? campaignId});
  Future<SessionActionResponse> performSessionAction({
    required int sessionId,
    required String action,
    String? reason,
    String? notes,
  });
  Future<NextLeadResponse> getNextLead(int sessionId);
  Future<CallLogResponse> logCallOutcome({
    required int sessionId,
    required CallLogCreateRequest request,
  });

  // Mobile Personal Stats (GET /mobile/stats/me?from&to)
  Future<MobileStatsResponse> getMobileStats({DateTime? from, DateTime? to});

  // Agent Report (GET /api/v1/autodialer/me/report?from&to)
  Future<AutodialerReportResponse> getReport({DateTime? from, DateTime? to});

  // Pending Dispositions (GET /api/v1/autodialer/me/pending-dispositions)
  Future<PendingDispositionsResponse> getPendingDispositions({
    int? campaignId,
    int page = 1,
    int pageSize = 20,
  });

  // Set Disposition (POST /api/v1/autodialer/call-logs/{id}/disposition)
  Future<Map<String, dynamic>> submitCallDisposition({
    required int callLogId,
    required String disposition,
    String? notes,
    DateTime? callbackRequestedAt,
  });

  // Pause Reasons (GET /api/v1/autodialer/pause-reasons)
  Future<List<PauseReason>> getPauseReasons();
}

class AutodialerRemoteDataSourceImpl implements AutodialerRemoteDataSource {
  final ApiClient apiClient;

  const AutodialerRemoteDataSourceImpl({required this.apiClient});

  @override
  Future<AutodialerMeResponse> getMeStatus({int? campaignId}) async {
    final query = campaignId != null ? '?campaign_id=$campaignId' : '';
    final response = await apiClient.get('/api/v1/autodialer/me$query');
    final Map<String, dynamic> data = jsonDecode(response.body);
    return AutodialerMeResponse.fromJson(data);
  }

  @override
  Future<SessionCreateResponse> startSession(int campaignId) async {
    final response = await apiClient.post(
      '/api/v1/autodialer/sessions',
      body: {'campaign_id': campaignId},
    );
    final Map<String, dynamic> data = jsonDecode(response.body);
    return SessionCreateResponse.fromJson(data);
  }

  @override
  Future<ActiveSessionSyncResponse> getActiveSession({int? campaignId}) async {
    final query = campaignId != null ? '?campaign_id=$campaignId' : '';
    final response = await apiClient.get('/api/v1/autodialer/sessions/active$query');
    final Map<String, dynamic> data = jsonDecode(response.body);
    return ActiveSessionSyncResponse.fromJson(data);
  }

  @override
  Future<SessionActionResponse> performSessionAction({
    required int sessionId,
    required String action,
    String? reason,
    String? notes,
  }) async {
    final response = await apiClient.post(
      '/api/v1/autodialer/sessions/$sessionId/action',
      body: {
        'action': action,
        'reason': ?reason,
        'notes': ?notes,
      },
    );
    final Map<String, dynamic> data = jsonDecode(response.body);
    return SessionActionResponse.fromJson(data);
  }

  @override
  Future<NextLeadResponse> getNextLead(int sessionId) async {
    debugPrint('[AutodialerRemoteDataSource] POST /api/v1/autodialer/sessions/$sessionId/next-lead');
    final response = await apiClient.post(
      '/api/v1/autodialer/sessions/$sessionId/next-lead',
      body: {},
    );
    debugPrint('[AutodialerRemoteDataSource] next-lead status: ${response.statusCode}, body: ${response.body}');
    final Map<String, dynamic> data = jsonDecode(response.body);
    return NextLeadResponse.fromJson(data);
  }

  @override
  Future<CallLogResponse> logCallOutcome({
    required int sessionId,
    required CallLogCreateRequest request,
  }) async {
    debugPrint('[AutodialerRemoteDataSource] POST /api/v1/autodialer/sessions/$sessionId/call-log with body: ${jsonEncode(request.toJson())}');
    final response = await apiClient.post(
      '/api/v1/autodialer/sessions/$sessionId/call-log',
      body: request.toJson(),
    );
    debugPrint('[AutodialerRemoteDataSource] call-log status: ${response.statusCode}, body: ${response.body}');
    final Map<String, dynamic> data = jsonDecode(response.body);
    return CallLogResponse.fromJson(data);
  }

  @override
  Future<MobileStatsResponse> getMobileStats({DateTime? from, DateTime? to}) async {
    final queryParams = <String>[];
    if (from != null) {
      queryParams.add('from=${from.toIso8601String().split('T').first}');
    }
    if (to != null) {
      queryParams.add('to=${to.toIso8601String().split('T').first}');
    }
    final qs = queryParams.isNotEmpty ? '?${queryParams.join('&')}' : '';
    debugPrint('[AutodialerRemoteDataSource] GET /mobile/stats/me$qs');
    final response = await apiClient.get('/mobile/stats/me$qs');
    final Map<String, dynamic> data = jsonDecode(response.body);
    return MobileStatsResponse.fromJson(data);
  }

  @override
  Future<AutodialerReportResponse> getReport({DateTime? from, DateTime? to}) async {
    final queryParams = <String>[];
    if (from != null) {
      queryParams.add('from=${from.toIso8601String().split('T').first}');
    }
    if (to != null) {
      queryParams.add('to=${to.toIso8601String().split('T').first}');
    }
    final qs = queryParams.isNotEmpty ? '?${queryParams.join('&')}' : '';
    debugPrint('[AutodialerRemoteDataSource] GET /api/v1/autodialer/me/report$qs');
    final response = await apiClient.get('/api/v1/autodialer/me/report$qs');
    final Map<String, dynamic> data = jsonDecode(response.body);
    return AutodialerReportResponse.fromJson(data);
  }

  @override
  Future<PendingDispositionsResponse> getPendingDispositions({
    int? campaignId,
    int page = 1,
    int pageSize = 20,
  }) async {
    final queryParams = <String>[
      'page=$page',
      'page_size=$pageSize',
    ];
    if (campaignId != null) {
      queryParams.add('campaign_id=$campaignId');
    }
    final qs = '?${queryParams.join('&')}';
    debugPrint('[AutodialerRemoteDataSource] GET /api/v1/autodialer/me/pending-dispositions$qs');
    final response = await apiClient.get('/api/v1/autodialer/me/pending-dispositions$qs');
    final Map<String, dynamic> data = jsonDecode(response.body);
    return PendingDispositionsResponse.fromJson(data);
  }

  @override
  Future<Map<String, dynamic>> submitCallDisposition({
    required int callLogId,
    required String disposition,
    String? notes,
    DateTime? callbackRequestedAt,
  }) async {
    final body = <String, dynamic>{
      'disposition': disposition,
      if (notes != null && notes.trim().isNotEmpty) 'notes': notes.trim(),
      if (callbackRequestedAt != null)
        'callback_requested_at': callbackRequestedAt.toUtc().toIso8601String(),
    };
    debugPrint('[AutodialerRemoteDataSource] POST /api/v1/autodialer/call-logs/$callLogId/disposition with body: ${jsonEncode(body)}');
    final response = await apiClient.post(
      '/api/v1/autodialer/call-logs/$callLogId/disposition',
      body: body,
    );
    debugPrint('[AutodialerRemoteDataSource] disposition status: ${response.statusCode}, body: ${response.body}');
    return jsonDecode(response.body) as Map<String, dynamic>;
  }

  @override
  Future<List<PauseReason>> getPauseReasons() async {
    final response = await apiClient.get('/api/v1/autodialer/pause-reasons');
    final data = jsonDecode(response.body) as Map<String, dynamic>;
    final list = data['pause_reasons'] as List? ?? [];
    return list
        .whereType<Map<String, dynamic>>()
        .map(PauseReason.fromJson)
        .where((r) => r.isActive)
        .toList()
      ..sort((a, b) => a.orderIndex.compareTo(b.orderIndex));
  }
}

/// In-memory mock data source for emulator execution without a SIM and offline tests
class MockAutodialerRemoteDataSource implements AutodialerRemoteDataSource {
  final bool simulateLatency;
  bool isEligible;
  String? ineligibleCode;
  bool canStart;
  bool canPause;
  bool canResume;
  bool canStop;

  int callGapSeconds;
  int sessionDurationMinutes;
  bool autoAdvance;

  MockAutodialerRemoteDataSource({
    this.simulateLatency = false,
    this.isEligible = true,
    this.ineligibleCode,
    this.canStart = true,
    this.canPause = true,
    this.canResume = true,
    this.canStop = true,
    this.callGapSeconds = 5,
    this.sessionDurationMinutes = 60,
    this.autoAdvance = true,
  });

  int _sessionIdCounter = 101;
  int _callLogIdCounter = 501;

  ActiveSessionDetail? currentMockSession;
  final List<LeadItem> _mockQueue = [
    const LeadItem(
      id: 1001,
      firstName: 'Rajesh',
      lastName: 'Sharma',
      phone: '+919876543210',
      city: 'Mumbai',
      notes: 'Interested in enterprise cloud telephone solution',
      status: 'assigned',
      attemptCount: 0,
    ),
    const LeadItem(
      id: 1002,
      firstName: 'Priya',
      lastName: 'Patel',
      phone: '+919823456789',
      city: 'Ahmedabad',
      notes: 'Requested product demo for 50 agents',
      status: 'assigned',
      attemptCount: 1,
    ),
    const LeadItem(
      id: 1003,
      firstName: 'Amit',
      lastName: 'Verma',
      phone: '+919712345678',
      city: 'Delhi',
      notes: 'Follow-up on pricing quote',
      status: 'assigned',
      attemptCount: 0,
    ),
  ];

  int _queueIndex = 0;

  Future<void> _delay(int ms) async {
    if (simulateLatency) {
      await Future.delayed(Duration(milliseconds: ms));
    }
  }

  @override
  Future<AutodialerMeResponse> getMeStatus({int? campaignId}) async {
    await _delay(150);
    return AutodialerMeResponse(
      eligible: isEligible,
      ineligibleCode: ineligibleCode,
      permissions: AutodialerPermissions(
        canStart: canStart,
        canPause: canPause,
        canResume: canResume,
        canStop: canStop,
      ),
      config: AutodialerConfigDetail(
        callGapSeconds: callGapSeconds,
        sessionDurationMinutes: sessionDurationMinutes,
        autoAdvance: autoAdvance,
        maxRetries: 3,
        retryGapMinutes: 60,
        maxPausesPerDay: 5,
        earlyStartMinutes: 10,
        timezone: 'Asia/Kolkata',
      ),
      pauseReasons: const [
        'Lunch Break',
        'Tea Break',
        'Meeting',
        'Phone or Network Problem',
        'Personal',
        'Other',
      ],
      stopReasons: const [
        'End of Shift',
        'Phone or Network Problem',
        'Meeting',
        'Personal',
        'Other',
      ],
      serverTime: DateTime.now(),
    );
  }

  @override
  Future<SessionCreateResponse> startSession(int campaignId) async {
    await _delay(200);
    final id = _sessionIdCounter++;
    final exp = DateTime.now().add(Duration(minutes: sessionDurationMinutes));

    currentMockSession = ActiveSessionDetail(
      sessionId: id,
      status: 'running',
      campaignId: campaignId,
      expiresAt: exp,
      secondsUntilExpiry: sessionDurationMinutes * 60,
      effectiveConfig: AutodialerConfigDetail(
        callGapSeconds: callGapSeconds,
        sessionDurationMinutes: sessionDurationMinutes,
        autoAdvance: autoAdvance,
      ),
      permissions: AutodialerPermissions(
        canStart: canStart,
        canPause: canPause,
        canResume: canResume,
        canStop: canStop,
      ),
      totalLeads: _mockQueue.length,
      pendingLeads: _mockQueue.length,
    );

    return SessionCreateResponse(
      sessionId: id,
      status: 'running',
      campaignId: campaignId,
      campaignName: 'Enterprise Sales Q4',
      startedAt: DateTime.now(),
      expiresAt: exp,
      effectiveConfig: currentMockSession!.effectiveConfig,
      permissions: currentMockSession!.permissions,
      message: 'Session created successfully',
    );
  }

  @override
  Future<ActiveSessionSyncResponse> getActiveSession({int? campaignId}) async {
    await _delay(150);
    if (currentMockSession == null) {
      return const ActiveSessionSyncResponse(hasActiveSession: false);
    }
    return ActiveSessionSyncResponse(
      hasActiveSession: true,
      session: currentMockSession,
    );
  }

  @override
  Future<SessionActionResponse> performSessionAction({
    required int sessionId,
    required String action,
    String? reason,
    String? notes,
  }) async {
    await _delay(180);
    if (action == 'stop') {
      currentMockSession = null;
      return SessionActionResponse(
        sessionId: sessionId,
        action: 'stop',
        status: 'stopped',
        message: 'Session stopped',
        finalSummary: {
          'calls_made': _queueIndex,
          'connected': _queueIndex > 0 ? 1 : 0,
          'not_connected': _queueIndex > 1 ? _queueIndex - 1 : 0,
        },
      );
    } else if (action == 'pause') {
      return SessionActionResponse(
        sessionId: sessionId,
        action: 'pause',
        status: 'paused',
        message: 'Session paused: $reason',
        pauseCountToday: 1,
      );
    } else {
      return SessionActionResponse(
        sessionId: sessionId,
        action: 'resume',
        status: 'running',
        message: 'Session resumed',
      );
    }
  }

  @override
  Future<NextLeadResponse> getNextLead(int sessionId) async {
    await _delay(250);
    if (_queueIndex >= _mockQueue.length) {
      return const NextLeadResponse(
        hasLead: false,
        reason: 'NO_PENDING_LEADS',
        message: 'All assigned leads have been dialed.',
      );
    }

    final lead = _mockQueue[_queueIndex];
    final reservation = LeadReservationDto(
      reservationId: 'res_${lead.id}_${DateTime.now().millisecondsSinceEpoch}',
      expiresAt: DateTime.now().add(const Duration(minutes: 5)),
      reservedAt: DateTime.now(),
    );

    return NextLeadResponse(
      hasLead: true,
      lead: lead,
      reservation: reservation,
    );
  }

  @override
  Future<CallLogResponse> logCallOutcome({
    required int sessionId,
    required CallLogCreateRequest request,
  }) async {
    await _delay(200);
    _queueIndex++;
    return CallLogResponse(
      callLogId: _callLogIdCounter++,
      leadStatusUpdatedTo: request.callCategory == 'connected' ? 'connected' : 'not_connected',
      nextAction: CallLogNextAction(
        waitSeconds: callGapSeconds,
        nextLeadAvailableAt: DateTime.now().add(Duration(seconds: callGapSeconds)),
      ),
    );
  }

  // ─── Mock Pending Dispositions List ─────────────────────────────────────────
  final List<PendingDispositionItem> _mockPendingDispositions = [
    PendingDispositionItem(
      callLogId: 801,
      leadId: 1001,
      firstName: 'Rahul',
      lastName: 'Sharma',
      phone: '+919876543210',
      city: 'Mumbai',
      notes: 'Interested in annual subscription. Requested follow-up.',
      campaignName: 'Q4 Enterprise Inbound',
      calledAt: DateTime.now().subtract(const Duration(minutes: 18)),
      durationSeconds: 142,
    ),
    PendingDispositionItem(
      callLogId: 802,
      leadId: 1002,
      firstName: 'Sneha',
      lastName: 'Reddy',
      phone: '+919823456789',
      city: 'Bengaluru',
      notes: 'Product inquiry for 25 agent seats.',
      campaignName: 'Tech Startups 2026',
      calledAt: DateTime.now().subtract(const Duration(minutes: 42)),
      durationSeconds: 88,
    ),
  ];

  @override
  Future<MobileStatsResponse> getMobileStats({DateTime? from, DateTime? to}) async {
    await _delay(150);
    final now = DateTime.now();
    return MobileStatsResponse(
      range: {
        'from': from?.toIso8601String().split('T').first ?? now.toIso8601String().split('T').first,
        'to': to?.toIso8601String().split('T').first ?? now.toIso8601String().split('T').first,
      },
      totals: const MobileStatsTotals(
        totalCalls: 48,
        outgoing: 38,
        incoming: 10,
        answered: 36,
        missed: 12,
        respondedCalls: 8,
        unrespondedCalls: 4,
        talkTimeSeconds: 6840,
        avgDurationSeconds: 190.0,
      ),
      dialerTotals: const MobileDialerTotals(
        totalSessions: 2,
        callsPlaced: 20,
      ),
      bySource: const {
        'auto_dialer': MobileStatsSourceItem(calls: 38, answered: 30, talkTimeSeconds: 5700),
        'manual': MobileStatsSourceItem(calls: 10, answered: 6, talkTimeSeconds: 1140),
      },
      byDay: List.generate(7, (i) {
        final d = now.subtract(Duration(days: 6 - i));
        return MobileStatsByDayItem(
          date: d.toIso8601String().split('T').first,
          totalCalls: 6 + (i * 2),
          answered: 4 + (i * 2),
          talkTimeSeconds: (4 + (i * 2)) * 180,
        );
      }),
    );
  }

  @override
  Future<AutodialerReportResponse> getReport({DateTime? from, DateTime? to}) async {
    await _delay(200);
    final now = DateTime.now();
    return AutodialerReportResponse(
      range: {
        'from': from?.toIso8601String().split('T').first ?? now.toIso8601String().split('T').first,
        'to': to?.toIso8601String().split('T').first ?? now.toIso8601String().split('T').first,
      },
      totals: const ReportTotals(
        callsMade: 38,
        connected: 30,
        dropped: 1,
        notConnected: 6,
        invalid: 1,
        notPlaced: 0,
        talkTimeSeconds: 5700,
        avgTalkSeconds: 190.0,
        pendingDispositions: 2,
        pauseCount: 2,
        pausedSeconds: 1800,
        lateStartSeconds: 0,
        sessionsCount: 1,
      ),
      byReason: const ReportByReason(
        busy: 3,
        switchedOff: 1,
        notAnswered: 2,
        voicemail: 0,
        unknown: 0,
        invalidNumber: 1,
        wrongNumber: 0,
        numberDisconnected: 0,
      ),
      byDay: List.generate(7, (i) {
        final d = now.subtract(Duration(days: 6 - i));
        return ReportByDayItem(
          date: d.toIso8601String().split('T').first,
          callsMade: 5 + i,
          connected: 4 + i,
          notConnected: 1,
          talkTimeSeconds: (4 + i) * 190,
          pausedSeconds: i == 6 ? 1800 : 900,
          pauseCount: i == 6 ? 2 : 1,
        );
      }),
      pauses: [
        ReportPauseItem(
          sessionId: 101,
          campaignId: 1,
          campaignName: 'Q4 Enterprise Inbound',
          pausedAt: now.subtract(const Duration(hours: 3)),
          resumedAt: now.subtract(const Duration(hours: 2, minutes: 30)),
          seconds: 1800,
          reason: 'Lunch Break',
          notes: null,
        ),
      ],
      sessions: [
        ReportSessionItem(
          sessionId: 101,
          campaignId: 1,
          campaignName: 'Q4 Enterprise Inbound',
          date: now.toIso8601String().split('T').first,
          windowStart: now.subtract(const Duration(hours: 4)),
          windowEnd: now.add(const Duration(hours: 4)),
          startedAt: now.subtract(const Duration(hours: 3, minutes: 55)),
          endedAt: null,
          status: 'running',
          lateStartSeconds: 300,
        ),
      ],
    );
  }

  @override
  Future<PendingDispositionsResponse> getPendingDispositions({
    int? campaignId,
    int page = 1,
    int pageSize = 20,
  }) async {
    await _delay(150);
    return PendingDispositionsResponse(
      totalCount: _mockPendingDispositions.length,
      items: List.from(_mockPendingDispositions),
    );
  }

  @override
  Future<Map<String, dynamic>> submitCallDisposition({
    required int callLogId,
    required String disposition,
    String? notes,
    DateTime? callbackRequestedAt,
  }) async {
    await _delay(150);
    _mockPendingDispositions.removeWhere((item) => item.callLogId == callLogId);
    return {
      'call_log_id': callLogId,
      'disposition': disposition,
      'status': 'updated',
      'message': 'Disposition recorded successfully',
    };
  }

  @override
  Future<List<PauseReason>> getPauseReasons() async {
    await _delay(150);
    return const [
      PauseReason(id: 1, name: 'Tea Break', slug: 'tea-break', colorHex: '#F59E0B', orderIndex: 1, maxDurationMinutes: 15),
      PauseReason(id: 2, name: 'Lunch Break', slug: 'lunch-break', colorHex: '#3B82F6', orderIndex: 2, maxDurationMinutes: 60),
      PauseReason(id: 3, name: 'Other', slug: 'other', colorHex: '#6B7280', orderIndex: 3, requiresNotes: true),
    ];
  }
}
