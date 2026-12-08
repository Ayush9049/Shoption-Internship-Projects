import 'dialer_config.dart';

/// Calling window information returned by `/api/v1/autodialer/campaigns`
class CallingWindowInfo {
  final String callingHoursStart;
  final String callingHoursEnd;
  final String timezone;
  final bool isOpenNow;
  final int? opensInSeconds;
  final String? opensAt;

  const CallingWindowInfo({
    required this.callingHoursStart,
    required this.callingHoursEnd,
    required this.timezone,
    required this.isOpenNow,
    this.opensInSeconds,
    this.opensAt,
  });

  factory CallingWindowInfo.fromJson(Map<String, dynamic> json) {
    return CallingWindowInfo(
      callingHoursStart: json['calling_hours_start']?.toString() ?? '',
      callingHoursEnd: json['calling_hours_end']?.toString() ?? '',
      timezone: json['timezone']?.toString() ?? 'UTC',
      isOpenNow: json['is_open_now'] is bool ? json['is_open_now'] as bool : false,
      opensInSeconds: json['opens_in_seconds'] is int
          ? json['opens_in_seconds'] as int
          : int.tryParse(json['opens_in_seconds']?.toString() ?? ''),
      opensAt: json['opens_at']?.toString(),
    );
  }

  Map<String, dynamic> toJson() => {
        'calling_hours_start': callingHoursStart,
        'calling_hours_end': callingHoursEnd,
        'timezone': timezone,
        'is_open_now': isOpenNow,
        if (opensInSeconds != null) 'opens_in_seconds': opensInSeconds,
        if (opensAt != null) 'opens_at': opensAt,
      };
}

/// Agent-assigned lead counts breakdown
class LeadCountsSummary {
  final int total;
  final int pending;
  final int retryPending;
  final int completed;

  const LeadCountsSummary({
    this.total = 0,
    this.pending = 0,
    this.retryPending = 0,
    this.completed = 0,
  });

  factory LeadCountsSummary.fromJson(Map<String, dynamic> json) {
    return LeadCountsSummary(
      total: json['total'] is int ? json['total'] as int : int.tryParse(json['total']?.toString() ?? '') ?? 0,
      pending: json['pending'] is int ? json['pending'] as int : int.tryParse(json['pending']?.toString() ?? '') ?? 0,
      retryPending: json['retry_pending'] is int ? json['retry_pending'] as int : int.tryParse(json['retry_pending']?.toString() ?? '') ?? 0,
      completed: json['completed'] is int ? json['completed'] as int : int.tryParse(json['completed']?.toString() ?? '') ?? 0,
    );
  }

  Map<String, dynamic> toJson() => {
        'total': total,
        'pending': pending,
        'retry_pending': retryPending,
        'completed': completed,
      };
}

/// The 4 status categories for filtering campaigns
enum CampaignStatusFilter {
  upcoming(label: 'Upcoming'),
  ongoing(label: 'Ongoing'),
  completed(label: 'Completed'),
  deleted(label: 'Deleted');

  final String label;
  const CampaignStatusFilter({required this.label});

  /// Evaluates whether a [Campaign] belongs to this status category.
  bool matches(Campaign campaign) {
    final status = campaign.status.toLowerCase().trim();
    final isDeleted = campaign.deletedAt != null || status == 'deleted';

    switch (this) {
      case CampaignStatusFilter.upcoming:
        return !isDeleted && status == 'upcoming';
      case CampaignStatusFilter.ongoing:
        return !isDeleted && (status == 'ongoing' || status == 'active');
      case CampaignStatusFilter.completed:
        return !isDeleted && (status == 'completed' || status == 'done');
      case CampaignStatusFilter.deleted:
        return isDeleted;
    }
  }
}

/// Active or paused session summary attached to campaign
class CampaignSessionSummaryItem {
  final int sessionId;
  final String status;
  final DateTime startedAt;
  final DateTime? pausedAt;

  const CampaignSessionSummaryItem({
    required this.sessionId,
    required this.status,
    required this.startedAt,
    this.pausedAt,
  });

  factory CampaignSessionSummaryItem.fromJson(Map<String, dynamic> json) {
    return CampaignSessionSummaryItem(
      sessionId: json['session_id'] is int ? json['session_id'] as int : int.tryParse(json['session_id']?.toString() ?? '') ?? 0,
      status: json['status']?.toString() ?? 'running',
      startedAt: DateTime.tryParse(json['started_at']?.toString() ?? '') ?? DateTime.now(),
      pausedAt: json['paused_at'] != null ? DateTime.tryParse(json['paused_at'].toString()) : null,
    );
  }

  Map<String, dynamic> toJson() => {
        'session_id': sessionId,
        'status': status,
        'started_at': startedAt.toIso8601String(),
        if (pausedAt != null) 'paused_at': pausedAt?.toIso8601String(),
      };
}

/// LeadLens Enterprise — Campaign Domain Model
///
/// Supports items returned by `GET /api/v1/autodialer/campaigns`.
class Campaign {
  final int id;
  final String name;
  final String? description;
  final String campaignType;
  final String status;
  final int? createdBy;
  final DateTime? startsAt;
  final DateTime? endsAt;
  final DateTime? createdAt;
  final CallingWindowInfo? callingWindow;
  final LeadCountsSummary? myLeads;
  final CampaignSessionSummaryItem? mySession;
  final String? campaignEndDate;
  final DateTime? deletedAt;
  final String? deletionReason;
  final DialerConfig? dialerConfig;

  const Campaign({
    required this.id,
    required this.name,
    this.description,
    this.campaignType = 'outbound',
    required this.status,
    this.createdBy,
    this.startsAt,
    this.endsAt,
    this.createdAt,
    this.callingWindow,
    this.myLeads,
    this.mySession,
    this.campaignEndDate,
    this.deletedAt,
    this.deletionReason,
    this.dialerConfig,
  });

  factory Campaign.fromJson(Map<String, dynamic> json) {
    return Campaign(
      id: json['id'] is int ? json['id'] as int : int.tryParse(json['id']?.toString() ?? '') ?? 0,
      name: json['name']?.toString() ?? 'Unnamed Campaign',
      description: json['description']?.toString(),
      campaignType: json['campaign_type']?.toString() ?? 'outbound',
      status: json['status']?.toString() ?? 'unknown',
      createdBy: json['created_by'] is int
          ? json['created_by'] as int
          : int.tryParse(json['created_by']?.toString() ?? ''),
      startsAt: json['starts_at'] != null ? DateTime.tryParse(json['starts_at'].toString()) : null,
      endsAt: json['ends_at'] != null ? DateTime.tryParse(json['ends_at'].toString()) : null,
      createdAt: json['created_at'] != null ? DateTime.tryParse(json['created_at'].toString()) : null,
      callingWindow: json['calling_window'] is Map<String, dynamic>
          ? CallingWindowInfo.fromJson(json['calling_window'] as Map<String, dynamic>)
          : null,
      myLeads: json['my_leads'] is Map<String, dynamic>
          ? LeadCountsSummary.fromJson(json['my_leads'] as Map<String, dynamic>)
          : null,
      mySession: json['my_session'] is Map<String, dynamic>
          ? CampaignSessionSummaryItem.fromJson(json['my_session'] as Map<String, dynamic>)
          : null,
      campaignEndDate: json['campaign_end_date']?.toString(),
      deletedAt: json['deleted_at'] != null ? DateTime.tryParse(json['deleted_at'].toString()) : null,
      deletionReason: json['deletion_reason']?.toString(),
      dialerConfig: json['dialer_config'] is Map<String, dynamic>
          ? DialerConfig.fromJson(json['dialer_config'] as Map<String, dynamic>)
          : null,
    );
  }

  /// Returns true if this campaign is a General Campaign (on-demand manual calling, no automated dialer loop)
  bool get isGeneral => campaignType.toLowerCase().trim() == 'general';

  /// Capitalized display presentation for Campaign Type (e.g., 'Outbound')
  String get displayType {
    if (isGeneral) return 'General (Manual)';
    if (campaignType.isEmpty) return 'Outbound';
    return campaignType[0].toUpperCase() + campaignType.substring(1).toLowerCase();
  }

  /// Capitalized display presentation for Campaign Status (e.g., 'Upcoming', 'Ongoing', 'Completed', 'Deleted')
  String get displayStatus {
    if (deletedAt != null || status.toLowerCase().trim() == 'deleted') {
      return 'Deleted';
    }
    final s = status.toLowerCase().trim();
    if (s == 'done' || s == 'completed') return 'Completed';
    if (s == 'ongoing' || s == 'active') return 'Ongoing';
    if (s == 'upcoming') return 'Upcoming';
    if (s.isEmpty) return 'Unknown';
    return s[0].toUpperCase() + s.substring(1);
  }

  /// Capitalized display presentation for Dialer Mode (e.g., 'Preview')
  String get displayDialerMode {
    final mode = dialerConfig?.dialerMode;
    if (mode == null || mode.isEmpty) return 'Not configured';
    return mode[0].toUpperCase() + mode.substring(1).toLowerCase();
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        if (description != null) 'description': description,
        'campaign_type': campaignType,
        'status': status,
        'created_by': createdBy,
        'starts_at': startsAt?.toIso8601String(),
        'ends_at': endsAt?.toIso8601String(),
        'created_at': createdAt?.toIso8601String(),
        if (callingWindow != null) 'calling_window': callingWindow?.toJson(),
        if (myLeads != null) 'my_leads': myLeads?.toJson(),
        if (campaignEndDate != null) 'campaign_end_date': campaignEndDate,
        if (deletedAt != null) 'deleted_at': deletedAt?.toIso8601String(),
        if (deletionReason != null) 'deletion_reason': deletionReason,
        if (dialerConfig != null) 'dialer_config': dialerConfig?.toJson(),
      };
}
