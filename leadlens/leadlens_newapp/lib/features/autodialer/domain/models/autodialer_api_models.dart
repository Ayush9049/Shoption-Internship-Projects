import 'package:flutter/material.dart';
import 'lead_item.dart';

/// Dynamic pause reason from GET /api/v1/autodialer/pause-reasons
class PauseReason {
  final int id;
  final String name;
  final String slug;
  final String? description;
  final String colorHex;
  final String? icon;
  final int orderIndex;
  final bool isActive;
  final bool requiresNotes;
  final int? maxDurationMinutes;
  final bool isSystem;

  const PauseReason({
    required this.id,
    required this.name,
    required this.slug,
    this.description,
    this.colorHex = '#6B7280',
    this.icon,
    this.orderIndex = 0,
    this.isActive = true,
    this.requiresNotes = false,
    this.maxDurationMinutes,
    this.isSystem = false,
  });

  factory PauseReason.fromJson(Map<String, dynamic> json) {
    return PauseReason(
      id: json['id'] as int,
      name: json['name']?.toString() ?? '',
      slug: json['slug']?.toString() ?? '',
      description: json['description']?.toString(),
      colorHex: json['color_hex']?.toString() ?? '#6B7280',
      icon: json['icon']?.toString(),
      orderIndex: (json['order_index'] as num?)?.toInt() ?? 0,
      isActive: json['is_active'] == true,
      requiresNotes: json['requires_notes'] == true,
      maxDurationMinutes: (json['max_duration_minutes'] as num?)?.toInt(),
      isSystem: json['is_system'] == true,
    );
  }

  Color get color {
    try {
      final hex = colorHex.replaceAll('#', '');
      return Color(int.parse('FF$hex', radix: 16));
    } catch (_) {
      return const Color(0xFF6B7280);
    }
  }
}

/// User permissions returned in /me and /sessions
class AutodialerPermissions {
  final bool canStart;
  final bool canPause;
  final bool canResume;
  final bool canStop;

  const AutodialerPermissions({
    this.canStart = true,
    this.canPause = true,
    this.canResume = true,
    this.canStop = true,
  });

  factory AutodialerPermissions.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const AutodialerPermissions();
    return AutodialerPermissions(
      canStart: json['can_start'] ?? true,
      canPause: json['can_pause'] ?? true,
      canResume: json['can_resume'] ?? true,
      canStop: json['can_stop'] ?? true,
    );
  }

  Map<String, dynamic> toJson() => {
        'can_start': canStart,
        'can_pause': canPause,
        'can_resume': canResume,
        'can_stop': canStop,
      };
}

/// Dynamic server-governed autodialer configuration
class AutodialerConfigDetail {
  final int callGapSeconds;
  final int sessionDurationMinutes;
  final bool autoAdvance;
  final int maxRetries;
  final int retryGapMinutes;
  final int maxPausesPerDay;
  final int earlyStartMinutes;
  final String timezone;

  const AutodialerConfigDetail({
    this.callGapSeconds = 30,
    this.sessionDurationMinutes = 120,
    this.autoAdvance = true,
    this.maxRetries = 3,
    this.retryGapMinutes = 60,
    this.maxPausesPerDay = 0,
    this.earlyStartMinutes = 10,
    this.timezone = 'Asia/Kolkata',
  });

  factory AutodialerConfigDetail.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const AutodialerConfigDetail();
    return AutodialerConfigDetail(
      callGapSeconds: (json['call_gap_seconds'] as num?)?.toInt() ?? 30,
      sessionDurationMinutes: (json['session_duration_minutes'] as num?)?.toInt() ?? 120,
      autoAdvance: json['auto_advance'] ?? json['auto_advance_enabled'] ?? true,
      maxRetries: (json['max_retries'] as num?)?.toInt() ?? 3,
      retryGapMinutes: (json['retry_gap_minutes'] as num?)?.toInt() ?? 60,
      maxPausesPerDay: (json['max_pauses_per_day'] as num?)?.toInt() ?? 0,
      earlyStartMinutes: (json['early_start_minutes'] as num?)?.toInt() ?? 10,
      timezone: json['timezone']?.toString() ?? 'Asia/Kolkata',
    );
  }

  Map<String, dynamic> toJson() => {
        'call_gap_seconds': callGapSeconds,
        'session_duration_minutes': sessionDurationMinutes,
        'auto_advance': autoAdvance,
        'max_retries': maxRetries,
        'retry_gap_minutes': retryGapMinutes,
        'max_pauses_per_day': maxPausesPerDay,
        'early_start_minutes': earlyStartMinutes,
        'timezone': timezone,
      };
}

/// GET /api/v1/autodialer/me response
class AutodialerMeResponse {
  final bool eligible;
  final String? ineligibleCode;
  final AutodialerPermissions permissions;
  final AutodialerConfigDetail config;
  final List<String> pauseReasons;
  final List<String> stopReasons;
  final DateTime serverTime;

  AutodialerMeResponse({
    required this.eligible,
    this.ineligibleCode,
    this.permissions = const AutodialerPermissions(),
    this.config = const AutodialerConfigDetail(),
    this.pauseReasons = const [],
    this.stopReasons = const [],
    DateTime? serverTime,
  }) : serverTime = serverTime ?? DateTime.now();

  factory AutodialerMeResponse.fromJson(Map<String, dynamic> json) {
    return AutodialerMeResponse(
      eligible: json['eligible'] == true,
      ineligibleCode: json['ineligible_code']?.toString(),
      permissions: AutodialerPermissions.fromJson(json['permissions'] as Map<String, dynamic>?),
      config: AutodialerConfigDetail.fromJson(json['config'] as Map<String, dynamic>?),
      pauseReasons: (json['pause_reasons'] as List?)?.map((e) => e.toString()).toList() ??
          ['Lunch Break', 'Tea Break', 'Meeting', 'Phone or Network Problem', 'Personal', 'Other'],
      stopReasons: (json['stop_reasons'] as List?)?.map((e) => e.toString()).toList() ??
          ['End of Shift', 'Phone or Network Problem', 'Meeting', 'Personal', 'Other'],
      serverTime: DateTime.tryParse(json['server_time']?.toString() ?? '') ?? DateTime.now(),
    );
  }

  String? get humanIneligibleMessage {
    if (eligible) return null;
    switch (ineligibleCode) {
      case 'SUBSCRIPTION_INACTIVE':
        return 'Your organization subscription is inactive. Please contact your administrator to renew.';
      case 'FEATURE_NOT_IN_PLAN':
        return 'The Autodialer feature is not included in your organization’s subscription plan.';
      case 'AUTODIALING_DISABLED':
        return 'Autodialing is currently disabled for your account. Contact your administrator.';
      default:
        return 'You are currently not eligible to use the Autodialer.';
    }
  }
}

/// POST /api/v1/autodialer/sessions response
class SessionCreateResponse {
  final int sessionId;
  final String status;
  final int campaignId;
  final String? campaignName;
  final DateTime startedAt;
  final DateTime expiresAt;
  final DateTime? callingStartsAt;
  final AutodialerConfigDetail effectiveConfig;
  final AutodialerPermissions permissions;
  final String? message;

  const SessionCreateResponse({
    required this.sessionId,
    required this.status,
    required this.campaignId,
    this.campaignName,
    required this.startedAt,
    required this.expiresAt,
    this.callingStartsAt,
    required this.effectiveConfig,
    required this.permissions,
    this.message,
  });

  factory SessionCreateResponse.fromJson(Map<String, dynamic> json) {
    return SessionCreateResponse(
      sessionId: (json['session_id'] as num?)?.toInt() ?? 0,
      status: json['status']?.toString() ?? 'running',
      campaignId: (json['campaign_id'] as num?)?.toInt() ?? 0,
      campaignName: json['campaign_name']?.toString(),
      startedAt: DateTime.tryParse(json['started_at']?.toString() ?? '') ?? DateTime.now(),
      expiresAt: DateTime.tryParse(json['expires_at']?.toString() ?? '') ??
          DateTime.now().add(const Duration(hours: 2)),
      callingStartsAt: json['calling_starts_at'] != null
          ? DateTime.tryParse(json['calling_starts_at'].toString())
          : null,
      effectiveConfig:
          AutodialerConfigDetail.fromJson(json['effective_config'] as Map<String, dynamic>?),
      permissions: AutodialerPermissions.fromJson(json['permissions'] as Map<String, dynamic>?),
      message: json['message']?.toString(),
    );
  }
}

/// In-progress call or call-gap state inside active session
class ActiveSessionCallGap {
  final bool isInGap;
  final int waitSeconds;

  const ActiveSessionCallGap({
    required this.isInGap,
    required this.waitSeconds,
  });

  factory ActiveSessionCallGap.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const ActiveSessionCallGap(isInGap: false, waitSeconds: 0);
    return ActiveSessionCallGap(
      isInGap: json['is_in_gap'] == true,
      waitSeconds: (json['wait_seconds'] as num?)?.toInt() ?? 0,
    );
  }
}

class ActiveSessionInProgress {
  final LeadItem? currentLead;
  final ActiveSessionCallGap? callGap;

  const ActiveSessionInProgress({
    this.currentLead,
    this.callGap,
  });

  factory ActiveSessionInProgress.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const ActiveSessionInProgress();
    return ActiveSessionInProgress(
      currentLead: json['current_lead'] is Map<String, dynamic>
          ? LeadItem.fromJson(json['current_lead'] as Map<String, dynamic>)
          : null,
      callGap: json['call_gap'] is Map<String, dynamic>
          ? ActiveSessionCallGap.fromJson(json['call_gap'] as Map<String, dynamic>)
          : null,
    );
  }
}

class SessionPauseInfo {
  final DateTime pausedSince;
  final String? reason;
  final String? notes;

  const SessionPauseInfo({
    required this.pausedSince,
    this.reason,
    this.notes,
  });

  factory SessionPauseInfo.fromJson(Map<String, dynamic>? json) {
    if (json == null) return SessionPauseInfo(pausedSince: DateTime.now());
    return SessionPauseInfo(
      pausedSince: DateTime.tryParse(json['paused_since']?.toString() ?? '') ?? DateTime.now(),
      reason: json['reason']?.toString(),
      notes: json['notes']?.toString(),
    );
  }

  Map<String, dynamic> toJson() => {
        'paused_since': pausedSince.toIso8601String(),
        if (reason != null) 'reason': reason,
        if (notes != null) 'notes': notes,
      };
}

class ActiveSessionDetail {
  final int sessionId;
  final String status;
  final int campaignId;
  final String? campaignName;
  final DateTime? startedAt;
  final DateTime expiresAt;
  final DateTime? lastHeartbeatAt;
  final bool extensionOnline;
  final SessionPauseInfo? pause;
  final int totalPausedSeconds;
  final int pauseCount;
  final String? windowStartLocal;
  final String? windowEndLocal;
  final double pendingProgress;
  final double completedProgress;
  final double overallProgress;
  final int secondsUntilExpiry;
  final AutodialerConfigDetail effectiveConfig;
  final AutodialerPermissions permissions;
  final ActiveSessionInProgress? inProgress;
  final int totalLeads;
  final int completedLeads;
  final int pendingLeads;
  final int retryPendingLeads;
  final int callsMade;
  final int connectedCalls;
  final int notConnectedCalls;

  ActiveSessionDetail({
    required this.sessionId,
    required this.status,
    required this.campaignId,
    this.campaignName,
    this.startedAt,
    DateTime? expiresAt,
    this.lastHeartbeatAt,
    this.extensionOnline = false,
    this.pause,
    this.totalPausedSeconds = 0,
    this.pauseCount = 0,
    this.windowStartLocal,
    this.windowEndLocal,
    this.pendingProgress = 0.0,
    this.completedProgress = 0.0,
    this.overallProgress = 0.0,
    this.secondsUntilExpiry = 3600,
    this.effectiveConfig = const AutodialerConfigDetail(),
    this.permissions = const AutodialerPermissions(),
    this.inProgress,
    this.totalLeads = 0,
    this.completedLeads = 0,
    this.pendingLeads = 0,
    this.retryPendingLeads = 0,
    this.callsMade = 0,
    this.connectedCalls = 0,
    this.notConnectedCalls = 0,
  }) : expiresAt = expiresAt ?? DateTime.now().add(const Duration(hours: 2));

  factory ActiveSessionDetail.fromJson(Map<String, dynamic> json) {
    final pauseJson = json['pause'] as Map<String, dynamic>?;
    return ActiveSessionDetail(
      sessionId: (json['session_id'] as num?)?.toInt() ?? 0,
      status: json['status']?.toString() ?? 'running',
      campaignId: (json['campaign_id'] as num?)?.toInt() ?? 0,
      campaignName: json['campaign_name']?.toString(),
      startedAt: json['started_at'] != null ? DateTime.tryParse(json['started_at'].toString()) : null,
      expiresAt: DateTime.tryParse(json['expires_at']?.toString() ?? '') ??
          DateTime.now().add(const Duration(hours: 2)),
      lastHeartbeatAt: json['last_heartbeat_at'] != null
          ? DateTime.tryParse(json['last_heartbeat_at'].toString())
          : null,
      extensionOnline: json['extension_online'] == true,
      pause: pauseJson != null ? SessionPauseInfo.fromJson(pauseJson) : null,
      totalPausedSeconds: (json['total_paused_seconds'] as num?)?.toInt() ?? 0,
      pauseCount: (json['pause_count'] as num?)?.toInt() ?? 0,
      windowStartLocal: json['window_start_local']?.toString(),
      windowEndLocal: json['window_end_local']?.toString(),
      pendingProgress: (json['pending_progress'] as num?)?.toDouble() ?? 0.0,
      completedProgress: (json['completed_progress'] as num?)?.toDouble() ?? 0.0,
      overallProgress: (json['overall_progress'] as num?)?.toDouble() ?? 0.0,
      secondsUntilExpiry: (json['seconds_until_expiry'] as num?)?.toInt() ?? 0,
      effectiveConfig:
          AutodialerConfigDetail.fromJson(json['effective_config'] as Map<String, dynamic>?),
      permissions: AutodialerPermissions.fromJson(json['permissions'] as Map<String, dynamic>?),
      inProgress: json['in_progress'] is Map<String, dynamic>
          ? ActiveSessionInProgress.fromJson(json['in_progress'] as Map<String, dynamic>)
          : null,
      totalLeads: (json['total_leads'] as num?)?.toInt() ?? 0,
      completedLeads: (json['completed_leads'] as num?)?.toInt() ?? 0,
      pendingLeads: (json['pending_leads'] as num?)?.toInt() ?? 0,
      retryPendingLeads: (json['retry_pending_leads'] as num?)?.toInt() ?? 0,
      callsMade: (json['calls_made'] as num?)?.toInt() ?? 0,
      connectedCalls: (json['connected_calls'] as num?)?.toInt() ?? 0,
      notConnectedCalls: (json['not_connected_calls'] as num?)?.toInt() ?? 0,
    );
  }
}

/// GET /api/v1/autodialer/sessions/active response
class ActiveSessionSyncResponse {
  final bool hasActiveSession;
  final String? notice;
  final ActiveSessionDetail? session;

  const ActiveSessionSyncResponse({
    required this.hasActiveSession,
    this.notice,
    this.session,
  });

  factory ActiveSessionSyncResponse.fromJson(Map<String, dynamic> json) {
    return ActiveSessionSyncResponse(
      hasActiveSession: json['has_active_session'] == true,
      notice: json['notice']?.toString(),
      session: json['session'] is Map<String, dynamic>
          ? ActiveSessionDetail.fromJson(json['session'] as Map<String, dynamic>)
          : null,
    );
  }
}

/// POST /api/v1/autodialer/sessions/{id}/action response
class SessionActionResponse {
  final int sessionId;
  final String action;
  final String status;
  final String message;
  final String? reason;
  final String? notes;
  final String? timestamp;
  final int? pauseCountToday;
  final Map<String, dynamic>? finalSummary;

  const SessionActionResponse({
    required this.sessionId,
    required this.action,
    required this.status,
    required this.message,
    this.reason,
    this.notes,
    this.timestamp,
    this.pauseCountToday,
    this.finalSummary,
  });

  factory SessionActionResponse.fromJson(Map<String, dynamic> json) {
    return SessionActionResponse(
      sessionId: (json['session_id'] as num?)?.toInt() ?? 0,
      action: json['action']?.toString() ?? '',
      status: json['status']?.toString() ?? '',
      message: json['message']?.toString() ?? '',
      reason: json['reason']?.toString(),
      notes: json['notes']?.toString(),
      timestamp: json['timestamp']?.toString(),
      pauseCountToday: (json['pause_count_today'] as num?)?.toInt(),
      finalSummary: json['final_summary'] is Map<String, dynamic>
          ? json['final_summary'] as Map<String, dynamic>
          : null,
    );
  }
}

/// Lead checkout reservation model
class LeadReservationDto {
  final String reservationId;
  final DateTime expiresAt;
  final DateTime? reservedAt;

  const LeadReservationDto({
    required this.reservationId,
    required this.expiresAt,
    this.reservedAt,
  });

  factory LeadReservationDto.fromJson(Map<String, dynamic> json) {
    return LeadReservationDto(
      reservationId: json['reservation_id']?.toString() ?? '',
      expiresAt: DateTime.tryParse(json['expires_at']?.toString() ?? '') ??
          DateTime.now().add(const Duration(minutes: 5)),
      reservedAt: json['reserved_at'] != null ? DateTime.tryParse(json['reserved_at'].toString()) : null,
    );
  }

  Map<String, dynamic> toJson() => {
        'reservation_id': reservationId,
        'expires_at': expiresAt.toIso8601String(),
        if (reservedAt != null) 'reserved_at': reservedAt?.toIso8601String(),
      };
}

/// POST /api/v1/autodialer/sessions/{id}/next-lead response
class NextLeadResponse {
  final bool hasLead;
  final LeadItem? lead;
  final LeadReservationDto? reservation;
  final String? reason;
  final String? message;
  final int? waitSeconds;
  final DateTime? retryLeadsAvailableAt;
  final Map<String, dynamic>? queueInfo;

  const NextLeadResponse({
    required this.hasLead,
    this.lead,
    this.reservation,
    this.reason,
    this.message,
    this.waitSeconds,
    this.retryLeadsAvailableAt,
    this.queueInfo,
  });

  factory NextLeadResponse.fromJson(Map<String, dynamic> json) {
    return NextLeadResponse(
      hasLead: json['has_lead'] == true,
      lead: json['lead'] is Map<String, dynamic>
          ? LeadItem.fromJson(json['lead'] as Map<String, dynamic>)
          : null,
      reservation: json['reservation'] is Map<String, dynamic>
          ? LeadReservationDto.fromJson(json['reservation'] as Map<String, dynamic>)
          : null,
      reason: json['reason']?.toString(),
      message: json['message']?.toString(),
      waitSeconds: (json['wait_seconds'] as num?)?.toInt(),
      retryLeadsAvailableAt: json['retry_leads_available_at'] != null
          ? DateTime.tryParse(json['retry_leads_available_at'].toString())
          : null,
      queueInfo: json['queue_info'] is Map<String, dynamic>
          ? json['queue_info'] as Map<String, dynamic>
          : null,
    );
  }
}

/// POST /api/v1/autodialer/sessions/{id}/call-log request
class CallLogCreateRequest {
  final int leadId;
  final String reservationId;
  final String callCategory;
  final String? callSubReason;
  final int durationSeconds;
  final String durationSource;
  final DateTime? callStartedAt;
  final DateTime? callEndedAt;
  final String? disposition;
  final String? notes;
  final DateTime? callbackRequestedAt;

  const CallLogCreateRequest({
    required this.leadId,
    required this.reservationId,
    required this.callCategory,
    this.callSubReason,
    this.durationSeconds = 0,
    this.durationSource = 'app_timer',
    this.callStartedAt,
    this.callEndedAt,
    this.disposition,
    this.notes,
    this.callbackRequestedAt,
  });

  Map<String, dynamic> toJson() => {
        'lead_id': leadId,
        'reservation_id': reservationId,
        'call_category': callCategory,
        if (callSubReason != null) 'call_sub_reason': callSubReason,
        'duration_seconds': durationSeconds,
        'duration_source': durationSource,
        if (callStartedAt != null) 'call_started_at': callStartedAt?.toUtc().toIso8601String(),
        if (callEndedAt != null) 'call_ended_at': callEndedAt?.toUtc().toIso8601String(),
        if (disposition != null) 'disposition': disposition,
        if (notes != null && notes!.trim().isNotEmpty) 'notes': notes!.trim(),
        if (callbackRequestedAt != null)
          'callback_requested_at': callbackRequestedAt?.toUtc().toIso8601String(),
      };

  factory CallLogCreateRequest.fromJson(Map<String, dynamic> json) {
    return CallLogCreateRequest(
      leadId: (json['lead_id'] as num?)?.toInt() ?? 0,
      reservationId: json['reservation_id']?.toString() ?? '',
      callCategory: json['call_category']?.toString() ?? 'not_connected',
      callSubReason: json['call_sub_reason']?.toString(),
      durationSeconds: (json['duration_seconds'] as num?)?.toInt() ?? 0,
      durationSource: json['duration_source']?.toString() ?? 'app_timer',
      callStartedAt: json['call_started_at'] != null ? DateTime.tryParse(json['call_started_at'].toString()) : null,
      callEndedAt: json['call_ended_at'] != null ? DateTime.tryParse(json['call_ended_at'].toString()) : null,
      disposition: json['disposition']?.toString(),
      notes: json['notes']?.toString(),
      callbackRequestedAt: json['callback_requested_at'] != null ? DateTime.tryParse(json['callback_requested_at'].toString()) : null,
    );
  }
}

/// Call-log next action response
class CallLogNextAction {
  final int waitSeconds;
  final DateTime? nextLeadAvailableAt;

  const CallLogNextAction({
    this.waitSeconds = 0,
    this.nextLeadAvailableAt,
  });

  factory CallLogNextAction.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const CallLogNextAction();
    return CallLogNextAction(
      waitSeconds: (json['wait_seconds'] as num?)?.toInt() ?? 0,
      nextLeadAvailableAt: json['next_lead_available_at'] != null
          ? DateTime.tryParse(json['next_lead_available_at'].toString())
          : null,
    );
  }
}

/// POST /api/v1/autodialer/sessions/{id}/call-log response
class CallLogResponse {
  final int callLogId;
  final String leadStatusUpdatedTo;
  final DateTime? retryScheduledAt;
  final bool dncFlagged;
  final CallLogNextAction nextAction;

  const CallLogResponse({
    required this.callLogId,
    required this.leadStatusUpdatedTo,
    this.retryScheduledAt,
    this.dncFlagged = false,
    required this.nextAction,
  });

  factory CallLogResponse.fromJson(Map<String, dynamic> json) {
    return CallLogResponse(
      callLogId: (json['call_log_id'] as num?)?.toInt() ?? 0,
      leadStatusUpdatedTo: json['lead_status_updated_to']?.toString() ?? '',
      retryScheduledAt: json['retry_scheduled_at'] != null
          ? DateTime.tryParse(json['retry_scheduled_at'].toString())
          : null,
      dncFlagged: json['dnc_flagged'] == true,
      nextAction: CallLogNextAction.fromJson(json['next_action'] as Map<String, dynamic>?),
    );
  }
}

// ─── Mobile Personal Stats Models (GET /mobile/stats/me?from&to) ─────────────

class MobileStatsTotals {
  final int totalCalls;
  final int outgoing;
  final int incoming;
  final int answered;
  final int missed;
  final int respondedCalls;
  final int unrespondedCalls;
  final int talkTimeSeconds;
  final double avgDurationSeconds;

  const MobileStatsTotals({
    this.totalCalls = 0,
    this.outgoing = 0,
    this.incoming = 0,
    this.answered = 0,
    this.missed = 0,
    this.respondedCalls = 0,
    this.unrespondedCalls = 0,
    this.talkTimeSeconds = 0,
    this.avgDurationSeconds = 0.0,
  });

  factory MobileStatsTotals.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const MobileStatsTotals();
    final total = (json['total_calls'] as num?)?.toInt() ?? 0;
    final out = ((json['outgoing_calls'] ?? json['outgoing']) as num?)?.toInt() ?? 0;
    final inc = ((json['incoming_calls'] ?? json['incoming']) as num?)?.toInt() ?? 0;
    final ans = ((json['connected_calls'] ?? json['answered']) as num?)?.toInt() ?? 0;
    final mis = ((json['missed_calls'] ?? json['missed']) as num?)?.toInt() ?? 0;
    final talk = ((json['total_talk_time_seconds'] ?? json['talk_time_seconds']) as num?)?.toInt() ?? 0;
    final rawAvg = json['avg_duration_seconds'];
    final avg = rawAvg != null
        ? (rawAvg as num).toDouble()
        : (ans > 0 ? (talk / ans).toDouble() : 0.0);

    return MobileStatsTotals(
      totalCalls: total,
      outgoing: out,
      incoming: inc,
      answered: ans,
      missed: mis,
      respondedCalls: (json['responded_calls'] as num?)?.toInt() ?? 0,
      unrespondedCalls: (json['unresponded_calls'] as num?)?.toInt() ?? 0,
      talkTimeSeconds: talk,
      avgDurationSeconds: avg,
    );
  }

  Map<String, dynamic> toJson() => {
        'total_calls': totalCalls,
        'outgoing': outgoing,
        'outgoing_calls': outgoing,
        'incoming': incoming,
        'incoming_calls': incoming,
        'answered': answered,
        'connected_calls': answered,
        'missed': missed,
        'missed_calls': missed,
        'responded_calls': respondedCalls,
        'unresponded_calls': unrespondedCalls,
        'talk_time_seconds': talkTimeSeconds,
        'total_talk_time_seconds': talkTimeSeconds,
        'avg_duration_seconds': avgDurationSeconds,
      };
}

class MobileDialerTotals {
  final int totalSessions;
  final int callsPlaced;

  const MobileDialerTotals({
    this.totalSessions = 0,
    this.callsPlaced = 0,
  });

  factory MobileDialerTotals.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const MobileDialerTotals();
    return MobileDialerTotals(
      totalSessions: (json['total_sessions'] as num?)?.toInt() ?? 0,
      callsPlaced: (json['calls_placed'] as num?)?.toInt() ?? 0,
    );
  }

  Map<String, dynamic> toJson() => {
        'total_sessions': totalSessions,
        'calls_placed': callsPlaced,
      };
}

class MobileStatsSourceItem {
  final int calls;
  final int answered;
  final int talkTimeSeconds;

  const MobileStatsSourceItem({
    this.calls = 0,
    this.answered = 0,
    this.talkTimeSeconds = 0,
  });

  factory MobileStatsSourceItem.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const MobileStatsSourceItem();
    return MobileStatsSourceItem(
      calls: (json['calls'] as num?)?.toInt() ?? 0,
      answered: (json['answered'] as num?)?.toInt() ?? 0,
      talkTimeSeconds: (json['talk_time_seconds'] as num?)?.toInt() ?? 0,
    );
  }
}

class MobileStatsByDayItem {
  final String date;
  final int totalCalls;
  final int answered;
  final int talkTimeSeconds;

  const MobileStatsByDayItem({
    required this.date,
    this.totalCalls = 0,
    this.answered = 0,
    this.talkTimeSeconds = 0,
  });

  factory MobileStatsByDayItem.fromJson(Map<String, dynamic> json) {
    return MobileStatsByDayItem(
      date: json['date']?.toString() ?? '',
      totalCalls: (json['total_calls'] as num?)?.toInt() ?? 0,
      answered: (json['answered'] as num?)?.toInt() ?? 0,
      talkTimeSeconds: (json['talk_time_seconds'] as num?)?.toInt() ?? 0,
    );
  }
}

class MobileStatsResponse {
  final Map<String, String> range;
  final MobileStatsTotals totals;
  final MobileDialerTotals dialerTotals;
  final Map<String, MobileStatsSourceItem> bySource;
  final List<MobileStatsByDayItem> byDay;

  const MobileStatsResponse({
    this.range = const {},
    required this.totals,
    this.dialerTotals = const MobileDialerTotals(),
    this.bySource = const {},
    this.byDay = const [],
  });

  factory MobileStatsResponse.fromJson(Map<String, dynamic> json) {
    final rangeMap = (json['range'] as Map<String, dynamic>?)?.map(
          (k, v) => MapEntry(k, v.toString()),
        ) ??
        {};

    final bySourceMap = <String, MobileStatsSourceItem>{};
    if (json['by_source'] is Map<String, dynamic>) {
      (json['by_source'] as Map<String, dynamic>).forEach((k, v) {
        if (v is Map<String, dynamic>) {
          bySourceMap[k] = MobileStatsSourceItem.fromJson(v);
        }
      });
    }

    final byDayList = (json['by_day'] as List?)
            ?.map((e) => MobileStatsByDayItem.fromJson(e as Map<String, dynamic>))
            .toList() ??
        [];

    return MobileStatsResponse(
      range: rangeMap,
      totals: MobileStatsTotals.fromJson(json['totals'] as Map<String, dynamic>?),
      dialerTotals: MobileDialerTotals.fromJson(json['dialer_totals'] as Map<String, dynamic>?),
      bySource: bySourceMap,
      byDay: byDayList,
    );
  }
}

// ─── Pending Dispositions Models (GET /me/pending-dispositions) ──────────────

class PendingDispositionItem {
  final int callLogId;
  final int leadId;
  final String firstName;
  final String? lastName;
  final String phone;
  final String? city;
  final String? notes;
  final String campaignName;
  final DateTime calledAt;
  final int durationSeconds;
  final String? recordingUrl;

  const PendingDispositionItem({
    required this.callLogId,
    required this.leadId,
    required this.firstName,
    this.lastName,
    required this.phone,
    this.city,
    this.notes,
    required this.campaignName,
    required this.calledAt,
    required this.durationSeconds,
    this.recordingUrl,
  });

  String get fullName => '$firstName ${lastName ?? ''}'.trim();
  String get leadName => fullName;

  factory PendingDispositionItem.fromJson(Map<String, dynamic> json) {
    return PendingDispositionItem(
      callLogId: (json['call_log_id'] as num?)?.toInt() ?? 0,
      leadId: (json['lead_id'] as num?)?.toInt() ?? 0,
      firstName: json['first_name']?.toString() ?? '',
      lastName: json['last_name']?.toString(),
      phone: json['phone']?.toString() ?? '',
      city: json['city']?.toString(),
      notes: json['notes']?.toString(),
      campaignName: json['campaign_name']?.toString() ?? 'Campaign',
      calledAt: DateTime.tryParse(json['called_at']?.toString() ?? '') ?? DateTime.now(),
      durationSeconds: (json['duration_seconds'] as num?)?.toInt() ?? 0,
      recordingUrl: json['recording_url']?.toString(),
    );
  }
}

class PendingDispositionsResponse {
  final int totalCount;
  final List<PendingDispositionItem> items;

  const PendingDispositionsResponse({
    this.totalCount = 0,
    required this.items,
  });

  factory PendingDispositionsResponse.fromJson(Map<String, dynamic> json) {
    return PendingDispositionsResponse(
      totalCount: (json['total_count'] as num?)?.toInt() ?? 0,
      items: (json['items'] as List?)
              ?.map((e) => PendingDispositionItem.fromJson(e as Map<String, dynamic>))
              .toList() ??
          [],
    );
  }
}

// ─── General Synced Call Logs Models (GET /mobile/call-logs) ──────────────────

class MobileCallLogItem {
  final int id;
  final String systemCallId;
  final int? userId;
  final String phoneNumber;
  final String direction;
  final String status;
  final int durationSeconds;
  final DateTime callTimestamp;
  final String? recordingUrl;
  final bool? responded;

  const MobileCallLogItem({
    required this.id,
    required this.systemCallId,
    this.userId,
    required this.phoneNumber,
    required this.direction,
    required this.status,
    this.durationSeconds = 0,
    required this.callTimestamp,
    this.recordingUrl,
    this.responded,
  });

  bool get isResponded => responded == true;
  bool get isUnresponded => responded == false;
  bool get isMissed =>
      direction == 'incoming' &&
      (status == 'missed' || status == 'no_answer' || durationSeconds == 0);

  factory MobileCallLogItem.fromJson(Map<String, dynamic> json) {
    return MobileCallLogItem(
      id: (json['id'] as num?)?.toInt() ?? 0,
      systemCallId: json['system_call_id']?.toString() ?? '',
      userId: (json['user_id'] as num?)?.toInt(),
      phoneNumber: json['phone_number']?.toString() ?? '',
      direction: (json['direction']?.toString() ?? '').toLowerCase().trim(),
      status: (json['status']?.toString() ?? '').toLowerCase().trim(),
      durationSeconds: (json['duration_seconds'] as num?)?.toInt() ?? 0,
      callTimestamp: DateTime.tryParse(json['call_timestamp']?.toString() ?? '') ??
          DateTime.now(),
      recordingUrl: json['recording_url']?.toString(),
      responded: json['responded'] as bool?,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'system_call_id': systemCallId,
      if (userId != null) 'user_id': userId,
      'phone_number': phoneNumber,
      'direction': direction,
      'status': status,
      'duration_seconds': durationSeconds,
      'call_timestamp': callTimestamp.toIso8601String(),
      'recording_url': recordingUrl,
      'responded': responded,
    };
  }
}

// ─── Autodialer Agent Report Models (GET /me/report?from&to) ─────────────────

class ReportTotals {
  final int callsMade;
  final int connected;
  final int dropped;
  final int notConnected;
  final int invalid;
  final int notPlaced;
  final int talkTimeSeconds;
  final double avgTalkSeconds;
  final int pendingDispositions;
  final int pauseCount;
  final int pausedSeconds;
  final int lateStartSeconds;
  final int sessionsCount;

  const ReportTotals({
    this.callsMade = 0,
    this.connected = 0,
    this.dropped = 0,
    this.notConnected = 0,
    this.invalid = 0,
    this.notPlaced = 0,
    this.talkTimeSeconds = 0,
    this.avgTalkSeconds = 0.0,
    this.pendingDispositions = 0,
    this.pauseCount = 0,
    this.pausedSeconds = 0,
    this.lateStartSeconds = 0,
    this.sessionsCount = 0,
  });

  factory ReportTotals.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const ReportTotals();
    return ReportTotals(
      callsMade: (json['calls_made'] as num?)?.toInt() ?? 0,
      connected: (json['connected'] as num?)?.toInt() ?? 0,
      dropped: (json['dropped'] as num?)?.toInt() ?? 0,
      notConnected: (json['not_connected'] as num?)?.toInt() ?? 0,
      invalid: (json['invalid'] as num?)?.toInt() ?? 0,
      notPlaced: (json['not_placed'] as num?)?.toInt() ?? 0,
      talkTimeSeconds: (json['talk_time_seconds'] as num?)?.toInt() ?? 0,
      avgTalkSeconds: (json['avg_talk_seconds'] as num?)?.toDouble() ?? 0.0,
      pendingDispositions: (json['pending_dispositions'] as num?)?.toInt() ?? 0,
      pauseCount: (json['pause_count'] as num?)?.toInt() ?? 0,
      pausedSeconds: (json['paused_seconds'] as num?)?.toInt() ?? 0,
      lateStartSeconds: (json['late_start_seconds'] as num?)?.toInt() ?? 0,
      sessionsCount: (json['sessions_count'] as num?)?.toInt() ?? 0,
    );
  }
}

class ReportByReason {
  final int busy;
  final int switchedOff;
  final int notAnswered;
  final int voicemail;
  final int unknown;
  final int invalidNumber;
  final int wrongNumber;
  final int numberDisconnected;

  const ReportByReason({
    this.busy = 0,
    this.switchedOff = 0,
    this.notAnswered = 0,
    this.voicemail = 0,
    this.unknown = 0,
    this.invalidNumber = 0,
    this.wrongNumber = 0,
    this.numberDisconnected = 0,
  });

  factory ReportByReason.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const ReportByReason();
    return ReportByReason(
      busy: (json['busy'] as num?)?.toInt() ?? 0,
      switchedOff: (json['switched_off'] as num?)?.toInt() ?? 0,
      notAnswered: (json['not_answered'] as num?)?.toInt() ?? 0,
      voicemail: (json['voicemail'] as num?)?.toInt() ?? 0,
      unknown: (json['unknown'] as num?)?.toInt() ?? 0,
      invalidNumber: (json['invalid_number'] as num?)?.toInt() ?? 0,
      wrongNumber: (json['wrong_number'] as num?)?.toInt() ?? 0,
      numberDisconnected: (json['number_disconnected'] as num?)?.toInt() ?? 0,
    );
  }
}

class ReportByDayItem {
  final String date;
  final int callsMade;
  final int connected;
  final int notConnected;
  final int talkTimeSeconds;
  final int pausedSeconds;
  final int pauseCount;

  const ReportByDayItem({
    required this.date,
    this.callsMade = 0,
    this.connected = 0,
    this.notConnected = 0,
    this.talkTimeSeconds = 0,
    this.pausedSeconds = 0,
    this.pauseCount = 0,
  });

  factory ReportByDayItem.fromJson(Map<String, dynamic> json) {
    return ReportByDayItem(
      date: json['date']?.toString() ?? '',
      callsMade: (json['calls_made'] as num?)?.toInt() ?? 0,
      connected: (json['connected'] as num?)?.toInt() ?? 0,
      notConnected: (json['not_connected'] as num?)?.toInt() ?? 0,
      talkTimeSeconds: (json['talk_time_seconds'] as num?)?.toInt() ?? 0,
      pausedSeconds: (json['paused_seconds'] as num?)?.toInt() ?? 0,
      pauseCount: (json['pause_count'] as num?)?.toInt() ?? 0,
    );
  }
}

class ReportPauseItem {
  final int sessionId;
  final int campaignId;
  final String campaignName;
  final DateTime pausedAt;
  final DateTime? resumedAt;
  final int seconds;
  final String? reason;
  final String? notes;

  const ReportPauseItem({
    required this.sessionId,
    required this.campaignId,
    required this.campaignName,
    required this.pausedAt,
    this.resumedAt,
    required this.seconds,
    this.reason,
    this.notes,
  });

  factory ReportPauseItem.fromJson(Map<String, dynamic> json) {
    return ReportPauseItem(
      sessionId: (json['session_id'] as num?)?.toInt() ?? 0,
      campaignId: (json['campaign_id'] as num?)?.toInt() ?? 0,
      campaignName: json['campaign_name']?.toString() ?? 'Campaign',
      pausedAt: DateTime.tryParse(json['paused_at']?.toString() ?? '') ?? DateTime.now(),
      resumedAt: json['resumed_at'] != null ? DateTime.tryParse(json['resumed_at'].toString()) : null,
      seconds: (json['seconds'] as num?)?.toInt() ?? 0,
      reason: json['reason']?.toString(),
      notes: json['notes']?.toString(),
    );
  }
}

class ReportSessionItem {
  final int sessionId;
  final int campaignId;
  final String campaignName;
  final String date;
  final DateTime windowStart;
  final DateTime windowEnd;
  final DateTime startedAt;
  final DateTime? endedAt;
  final String status;
  final int lateStartSeconds;

  const ReportSessionItem({
    required this.sessionId,
    required this.campaignId,
    required this.campaignName,
    required this.date,
    required this.windowStart,
    required this.windowEnd,
    required this.startedAt,
    this.endedAt,
    required this.status,
    this.lateStartSeconds = 0,
  });

  factory ReportSessionItem.fromJson(Map<String, dynamic> json) {
    return ReportSessionItem(
      sessionId: (json['session_id'] as num?)?.toInt() ?? 0,
      campaignId: (json['campaign_id'] as num?)?.toInt() ?? 0,
      campaignName: json['campaign_name']?.toString() ?? 'Campaign',
      date: json['date']?.toString() ?? '',
      windowStart: DateTime.tryParse(json['window_start']?.toString() ?? '') ?? DateTime.now(),
      windowEnd: DateTime.tryParse(json['window_end']?.toString() ?? '') ?? DateTime.now(),
      startedAt: DateTime.tryParse(json['started_at']?.toString() ?? '') ?? DateTime.now(),
      endedAt: json['ended_at'] != null ? DateTime.tryParse(json['ended_at'].toString()) : null,
      status: json['status']?.toString() ?? 'completed',
      lateStartSeconds: (json['late_start_seconds'] as num?)?.toInt() ?? 0,
    );
  }
}

class AutodialerReportResponse {
  final Map<String, String> range;
  final ReportTotals totals;
  final ReportByReason byReason;
  final List<ReportByDayItem> byDay;
  final List<ReportPauseItem> pauses;
  final List<ReportSessionItem> sessions;

  const AutodialerReportResponse({
    required this.range,
    required this.totals,
    required this.byReason,
    required this.byDay,
    required this.pauses,
    required this.sessions,
  });

  factory AutodialerReportResponse.fromJson(Map<String, dynamic> json) {
    final rangeMap = (json['range'] as Map<String, dynamic>?)?.map(
          (k, v) => MapEntry(k, v.toString()),
        ) ??
        {};

    return AutodialerReportResponse(
      range: rangeMap,
      totals: ReportTotals.fromJson(json['totals'] as Map<String, dynamic>?),
      byReason: ReportByReason.fromJson(json['by_reason'] as Map<String, dynamic>?),
      byDay: (json['by_day'] as List?)
              ?.map((e) => ReportByDayItem.fromJson(e as Map<String, dynamic>))
              .toList() ??
          [],
      pauses: (json['pauses'] as List?)
              ?.map((e) => ReportPauseItem.fromJson(e as Map<String, dynamic>))
              .toList() ??
          [],
      sessions: (json['sessions'] as List?)
              ?.map((e) => ReportSessionItem.fromJson(e as Map<String, dynamic>))
              .toList() ??
          [],
    );
  }
}
