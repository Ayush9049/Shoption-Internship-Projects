import 'crm_stage_models.dart';
import 'missed_calls_registry.dart';

/// Individual Lead item model from `GET /api/v1/autodialer/leads`
class LeadItem {
  final int id;
  final String firstName;
  final String? lastName;
  final String phone;
  final String? city;
  final String? company;
  final String? notes;
  final int? campaignId;
  final String? campaignName;
  final int? assignedUserId;
  final String? assignedUserName;
  final String status;
  final int attemptCount;
  final DateTime? lastCalledAt;
  final String? lastCallOutcome;
  final String? lastCallSubReason;
  final String? disposition;
  final String? dispositionNotes;
  final DateTime? retryAfter;

  // ─── CRM Stage, Tags & Remarks Attributes ───
  final LeadStageBrief? stage;
  final List<LeadTag> tags;
  final int remarksCount;
  final LeadRemarkBrief? lastRemark;
  final bool dialerBlocked;
  final List<CustomColumnItem> customColumns;
  final bool canChangeStage;
  final String? stageLockedReason;

  const LeadItem({
    required this.id,
    required this.firstName,
    this.lastName,
    required this.phone,
    this.city,
    this.company,
    this.notes,
    this.campaignId,
    this.campaignName,
    this.assignedUserId,
    this.assignedUserName,
    required this.status,
    this.attemptCount = 0,
    this.lastCalledAt,
    this.lastCallOutcome,
    this.lastCallSubReason,
    this.disposition,
    this.dispositionNotes,
    this.retryAfter,
    this.stage,
    this.tags = const [],
    this.remarksCount = 0,
    this.lastRemark,
    this.dialerBlocked = false,
    this.customColumns = const [],
    this.canChangeStage = true,
    this.stageLockedReason,
  });

  factory LeadItem.fromJson(Map<String, dynamic> json) {
    // Parse stage
    LeadStageBrief? parsedStage;
    if (json['stage'] is Map<String, dynamic>) {
      parsedStage = LeadStageBrief.fromJson(json['stage'] as Map<String, dynamic>);
    } else if (json['stage_name'] != null || json['stage_id'] != null) {
      parsedStage = LeadStageBrief(
        id: json['stage_id'] is int ? json['stage_id'] as int : int.tryParse(json['stage_id']?.toString() ?? '') ?? 0,
        name: json['stage_name']?.toString() ?? 'Stage',
        colorHex: json['stage_color']?.toString() ?? '#3B82F6',
        behavior: StageBehavior.fromString(json['stage_behavior']?.toString()),
      );
    }

    // Parse tags
    final tagsList = <LeadTag>[];
    if (json['tags'] is List) {
      for (final t in json['tags'] as List) {
        if (t is Map<String, dynamic>) {
          tagsList.add(LeadTag.fromJson(t));
        } else if (t is String && t.trim().isNotEmpty) {
          tagsList.add(LeadTag(id: t.hashCode, name: t.trim()));
        }
      }
    }

    // Parse remarks count & last remark
    final remarksCount = json['remarks_count'] is int
        ? json['remarks_count'] as int
        : int.tryParse(json['remarks_count']?.toString() ?? '') ?? 0;

    LeadRemarkBrief? lastRemark;
    if (json['last_remark'] is Map<String, dynamic>) {
      lastRemark = LeadRemarkBrief.fromJson(json['last_remark'] as Map<String, dynamic>);
    }

    // Parse dialer blocked / DNC
    final dialerBlocked = json['dialer_blocked'] == true || json['dnc_flagged'] == true;

    // Parse company / organization
    final company = json['company']?.toString() ?? json['company_name']?.toString() ?? json['organization']?.toString();

    // Parse custom columns
    final parsedColumns = <CustomColumnItem>[];
    if (json['custom_columns'] is List) {
      for (final col in json['custom_columns'] as List) {
        if (col is Map<String, dynamic>) {
          final key = col['key']?.toString() ?? col['name']?.toString() ?? '';
          final label = col['label']?.toString() ?? key;
          final val = col['value']?.toString() ?? '';
          final visible = col['is_visible'] != false;
          if (key.isNotEmpty && visible) {
            parsedColumns.add(CustomColumnItem(key: key, label: label, value: val, isVisible: true));
          }
        }
      }
    } else if (json['custom_data'] is Map<String, dynamic>) {
      final cd = json['custom_data'] as Map<String, dynamic>;
      cd.forEach((k, v) {
        if (v != null && v.toString().trim().isNotEmpty) {
          parsedColumns.add(CustomColumnItem.fromEntry(k, v));
        }
      });
    }

    return LeadItem(
      id: json['id'] is int ? json['id'] as int : int.tryParse(json['id']?.toString() ?? '') ?? 0,
      firstName: json['first_name']?.toString() ?? '',
      lastName: json['last_name']?.toString(),
      phone: json['phone']?.toString() ?? '',
      city: json['city']?.toString(),
      company: company,
      notes: json['notes']?.toString(),
      campaignId: json['campaign_id'] is int
          ? json['campaign_id'] as int
          : int.tryParse(json['campaign_id']?.toString() ?? ''),
      campaignName: json['campaign_name']?.toString(),
      assignedUserId: json['assigned_user_id'] is int
          ? json['assigned_user_id'] as int
          : int.tryParse(json['assigned_user_id']?.toString() ?? ''),
      assignedUserName: json['assigned_user_name']?.toString(),
      status: json['status']?.toString() ?? 'assigned',
      attemptCount: json['attempt_count'] is int
          ? json['attempt_count'] as int
          : int.tryParse(json['attempt_count']?.toString() ?? '') ?? 0,
      lastCalledAt: json['last_called_at'] != null ? DateTime.tryParse(json['last_called_at'].toString()) : null,
      lastCallOutcome: json['last_call_outcome']?.toString(),
      lastCallSubReason: json['last_call_sub_reason']?.toString(),
      disposition: json['disposition']?.toString(),
      dispositionNotes: json['disposition_notes']?.toString(),
      retryAfter: json['retry_after'] != null ? DateTime.tryParse(json['retry_after'].toString()) : null,
      stage: parsedStage,
      tags: tagsList,
      remarksCount: remarksCount,
      lastRemark: lastRemark,
      dialerBlocked: dialerBlocked,
      customColumns: parsedColumns,
      canChangeStage: json['can_change_stage'] != false,
      stageLockedReason: json['stage_locked_reason']?.toString(),
    );
  }

  /// Combined full name of the lead
  String get fullName {
    final first = firstName.trim();
    final last = (lastName ?? '').trim();
    final isFirstNull = first.isEmpty || first.toLowerCase() == 'null';
    final isLastNull = last.isEmpty || last.toLowerCase() == 'null';
    if (!isFirstNull && !isLastNull) return '$first $last';
    if (!isFirstNull) return first;
    if (!isLastNull) return last;
    return 'Upcoming Lead';
  }

  /// Capitalized display status
  String get displayStatus {
    switch (status.toLowerCase().trim()) {
      case 'assigned':
        return 'Assigned';
      case 'retry_pending':
        return 'Retry Pending';
      case 'missed':
        return 'Missed';
      case 'call_done':
        return 'Call Done';
      case 'failed':
        return 'Failed';
      default:
        if (status.isEmpty) return 'Unknown';
        return status[0].toUpperCase() + status.substring(1).toLowerCase();
    }
  }

  /// Whether this lead represents a missed call
  bool get isMissed {
    if (isCalledBack) return false;
    return status.toLowerCase().trim() == 'missed' ||
        lastCallOutcome?.toLowerCase().trim() == 'missed' ||
        lastCallOutcome?.toLowerCase().trim() == 'no_answer' ||
        lastCallSubReason?.toLowerCase().trim() == 'no_answer' ||
        tags.any((t) => t.name.toLowerCase().contains('missed')) ||
        MissedCallsRegistry.instance.isPhoneMissed(phone);
  }

  /// Whether this lead has been called back from missed status
  bool get isCalledBack =>
      tags.any((t) =>
          t.name.toLowerCase().trim() == 'called back' ||
          t.name.toLowerCase().trim() == 'callback' ||
          t.name.toLowerCase().trim() == 'calledback');

  /// Formatted retry timestamp display (e.g., "Retry at 03:30 PM")
  String? get displayRetryTime {
    if (retryAfter == null) return null;
    final local = retryAfter!.toLocal();
    final hour = local.hour > 12 ? local.hour - 12 : (local.hour == 0 ? 12 : local.hour);
    final period = local.hour >= 12 ? 'PM' : 'AM';
    final minute = local.minute.toString().padLeft(2, '0');
    return 'Retry at ${hour.toString().padLeft(2, '0')}:$minute $period';
  }

  /// Clean title-cased sub-reason string (e.g., "Switched Off", "Busy")
  String? get displaySubReason {
    if (lastCallSubReason == null || lastCallSubReason!.trim().isEmpty) return null;
    return lastCallSubReason!
        .replaceAll('_', ' ')
        .split(' ')
        .map((w) => w.isNotEmpty ? w[0].toUpperCase() + w.substring(1).toLowerCase() : '')
        .join(' ');
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'first_name': firstName,
        if (lastName != null) 'last_name': lastName,
        'phone': phone,
        if (city != null) 'city': city,
        if (company != null) 'company': company,
        if (notes != null) 'notes': notes,
        if (campaignId != null) 'campaign_id': campaignId,
        if (campaignName != null) 'campaign_name': campaignName,
        if (assignedUserId != null) 'assigned_user_id': assignedUserId,
        if (assignedUserName != null) 'assigned_user_name': assignedUserName,
        'status': status,
        'attempt_count': attemptCount,
        if (lastCalledAt != null) 'last_called_at': lastCalledAt?.toIso8601String(),
        if (lastCallOutcome != null) 'last_call_outcome': lastCallOutcome,
        if (lastCallSubReason != null) 'last_call_sub_reason': lastCallSubReason,
        if (disposition != null) 'disposition': disposition,
        if (retryAfter != null) 'retry_after': retryAfter?.toIso8601String(),
        if (stage != null) 'stage': stage!.toJson(),
        'tags': tags.map((t) => t.toJson()).toList(),
        'remarks_count': remarksCount,
        if (lastRemark != null) 'last_remark': lastRemark!.toJson(),
        'dialer_blocked': dialerBlocked,
        'can_change_stage': canChangeStage,
        if (stageLockedReason != null) 'stage_locked_reason': stageLockedReason,
        'custom_columns': customColumns
            .map((c) => {
                  'key': c.key,
                  'label': c.label,
                  'value': c.value,
                  'is_visible': c.isVisible,
                })
            .toList(),
      };

  LeadItem copyWith({
    int? id,
    String? firstName,
    String? lastName,
    String? phone,
    String? city,
    String? company,
    String? notes,
    int? campaignId,
    String? campaignName,
    int? assignedUserId,
    String? assignedUserName,
    String? status,
    int? attemptCount,
    DateTime? lastCalledAt,
    String? lastCallOutcome,
    String? lastCallSubReason,
    String? disposition,
    String? dispositionNotes,
    DateTime? retryAfter,
    LeadStageBrief? stage,
    List<LeadTag>? tags,
    int? remarksCount,
    LeadRemarkBrief? lastRemark,
    bool? dialerBlocked,
    List<CustomColumnItem>? customColumns,
    bool? canChangeStage,
    String? stageLockedReason,
  }) {
    return LeadItem(
      id: id ?? this.id,
      firstName: firstName ?? this.firstName,
      lastName: lastName ?? this.lastName,
      phone: phone ?? this.phone,
      city: city ?? this.city,
      company: company ?? this.company,
      notes: notes ?? this.notes,
      campaignId: campaignId ?? this.campaignId,
      campaignName: campaignName ?? this.campaignName,
      assignedUserId: assignedUserId ?? this.assignedUserId,
      assignedUserName: assignedUserName ?? this.assignedUserName,
      status: status ?? this.status,
      attemptCount: attemptCount ?? this.attemptCount,
      lastCalledAt: lastCalledAt ?? this.lastCalledAt,
      lastCallOutcome: lastCallOutcome ?? this.lastCallOutcome,
      lastCallSubReason: lastCallSubReason ?? this.lastCallSubReason,
      disposition: disposition ?? this.disposition,
      dispositionNotes: dispositionNotes ?? this.dispositionNotes,
      retryAfter: retryAfter ?? this.retryAfter,
      stage: stage ?? this.stage,
      tags: tags ?? this.tags,
      remarksCount: remarksCount ?? this.remarksCount,
      lastRemark: lastRemark ?? this.lastRemark,
      dialerBlocked: dialerBlocked ?? this.dialerBlocked,
      customColumns: customColumns ?? this.customColumns,
      canChangeStage: canChangeStage ?? this.canChangeStage,
      stageLockedReason: stageLockedReason ?? this.stageLockedReason,
    );
  }
}

/// Represents one column inside a Kanban response
class LeadKanbanColumn {
  final int count;
  final List<LeadItem> leads;

  const LeadKanbanColumn({
    required this.count,
    required this.leads,
  });

  factory LeadKanbanColumn.fromJson(Map<String, dynamic> json) {
    return LeadKanbanColumn(
      count: json['count'] is int ? json['count'] as int : int.tryParse(json['count']?.toString() ?? '') ?? 0,
      leads: (json['leads'] as List? ?? [])
          .whereType<Map<String, dynamic>>()
          .map(LeadItem.fromJson)
          .toList(),
    );
  }

  Map<String, dynamic> toJson() => {
        'count': count,
        'leads': leads.map((l) => l.toJson()).toList(),
      };
}

/// Domain response when `view=kanban`
class LeadKanbanData {
  final int campaignId;
  final String campaignName;
  final Map<String, LeadKanbanColumn> columns;

  const LeadKanbanData({
    required this.campaignId,
    required this.campaignName,
    required this.columns,
  });

  factory LeadKanbanData.fromJson(Map<String, dynamic> json) {
    final colsMap = <String, LeadKanbanColumn>{};
    if (json['columns'] is Map<String, dynamic>) {
      final rawCols = json['columns'] as Map<String, dynamic>;
      rawCols.forEach((key, val) {
        if (val is Map<String, dynamic>) {
          colsMap[key] = LeadKanbanColumn.fromJson(val);
        }
      });
    }

    return LeadKanbanData(
      campaignId: json['campaign_id'] is int
          ? json['campaign_id'] as int
          : int.tryParse(json['campaign_id']?.toString() ?? '') ?? 0,
      campaignName: json['campaign_name']?.toString() ?? '',
      columns: colsMap,
    );
  }

  LeadKanbanColumn get assignedColumn =>
      columns['assigned'] ?? const LeadKanbanColumn(count: 0, leads: []);

  LeadKanbanColumn get retryPendingColumn =>
      columns['retry_pending'] ?? const LeadKanbanColumn(count: 0, leads: []);

  LeadKanbanColumn get missedColumn =>
      columns['missed'] ?? const LeadKanbanColumn(count: 0, leads: []);

  LeadKanbanColumn get callDoneColumn =>
      columns['call_done'] ?? const LeadKanbanColumn(count: 0, leads: []);

  LeadKanbanColumn get failedColumn =>
      columns['failed'] ?? const LeadKanbanColumn(count: 0, leads: []);

  int get totalCount =>
      assignedColumn.count + retryPendingColumn.count + missedColumn.count + callDoneColumn.count + failedColumn.count;

  Map<String, dynamic> toJson() => {
        'view': 'kanban',
        'campaign_id': campaignId,
        'campaign_name': campaignName,
        'columns': columns.map((k, v) => MapEntry(k, v.toJson())),
      };
}

/// Domain response when `view=list`
class LeadsListData {
  final int agentId;
  final String agentName;
  final int? campaignId;
  final String? campaignName;
  final String? campaignStatus;
  final int totalCount;
  final int page;
  final int pageSize;
  final Map<String, int> summary;
  final List<LeadItem> items;

  const LeadsListData({
    required this.agentId,
    required this.agentName,
    this.campaignId,
    this.campaignName,
    this.campaignStatus,
    required this.totalCount,
    this.page = 1,
    this.pageSize = 20,
    required this.summary,
    required this.items,
  });

  factory LeadsListData.fromJson(Map<String, dynamic> json) {
    final sumMap = <String, int>{};
    if (json['summary'] is Map<String, dynamic>) {
      (json['summary'] as Map<String, dynamic>).forEach((k, v) {
        sumMap[k] = v is int ? v : int.tryParse(v?.toString() ?? '') ?? 0;
      });
    }

    return LeadsListData(
      agentId: json['agent_id'] is int
          ? json['agent_id'] as int
          : int.tryParse(json['agent_id']?.toString() ?? '') ?? 0,
      agentName: json['agent_name']?.toString() ?? '',
      campaignId: json['campaign_id'] is int
          ? json['campaign_id'] as int
          : int.tryParse(json['campaign_id']?.toString() ?? ''),
      campaignName: json['campaign_name']?.toString(),
      campaignStatus: json['campaign_status']?.toString(),
      totalCount: json['total_count'] is int
          ? json['total_count'] as int
          : int.tryParse(json['total_count']?.toString() ?? '') ?? 0,
      page: json['page'] is int ? json['page'] as int : int.tryParse(json['page']?.toString() ?? '') ?? 1,
      pageSize: json['page_size'] is int
          ? json['page_size'] as int
          : int.tryParse(json['page_size']?.toString() ?? '') ?? 20,
      summary: sumMap,
      items: (json['items'] as List? ?? [])
          .whereType<Map<String, dynamic>>()
          .map(LeadItem.fromJson)
          .toList(),
    );
  }

  int get assignedCount => summary['assigned'] ?? totalCount;
  int get totalPages => (totalCount / pageSize).ceil().clamp(1, 99999);
  bool get hasNextPage => page < totalPages;
  bool get hasPreviousPage => page > 1;

  Map<String, dynamic> toJson() => {
        'agent_id': agentId,
        'agent_name': agentName,
        if (campaignId != null) 'campaign_id': campaignId,
        if (campaignName != null) 'campaign_name': campaignName,
        if (campaignStatus != null) 'campaign_status': campaignStatus,
        'total_count': totalCount,
        'page': page,
        'page_size': pageSize,
        'summary': summary,
        'items': items.map((i) => i.toJson()).toList(),
      };
}

/// View mode toggle between Kanban Board and List View
enum LeadViewMode {
  kanban(label: 'Kanban Board'),
  list(label: 'List View');

  final String label;
  const LeadViewMode({required this.label});
}

/// Filter chips for List View
enum LeadStatusFilter {
  all(label: 'All', apiValue: null),
  assigned(label: 'Assigned', apiValue: 'assigned'),
  retryPending(label: 'Pending', apiValue: 'retry_pending'),
  missed(label: 'Missed', apiValue: 'missed'),
  callDone(label: 'Called', apiValue: 'call_done'),
  failed(label: 'Failed', apiValue: 'failed');

  final String label;
  final String? apiValue;
  const LeadStatusFilter({required this.label, required this.apiValue});
}
