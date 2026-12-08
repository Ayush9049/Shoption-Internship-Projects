import 'package:flutter/material.dart';

/// Supported stage behaviors defined by the server.
enum StageBehavior {
  none,
  followup,
  stopDialing,
  doNotCall;

  static StageBehavior fromString(String? value) {
    switch (value?.toLowerCase().trim()) {
      case 'followup':
        return StageBehavior.followup;
      case 'stop_dialing':
      case 'stopdialing':
        return StageBehavior.stopDialing;
      case 'do_not_call':
      case 'donotcall':
        return StageBehavior.doNotCall;
      case 'none':
      default:
        return StageBehavior.none;
    }
  }

  String toApiString() {
    switch (this) {
      case StageBehavior.followup:
        return 'followup';
      case StageBehavior.stopDialing:
        return 'stop_dialing';
      case StageBehavior.doNotCall:
        return 'do_not_call';
      case StageBehavior.none:
        return 'none';
    }
  }
}

/// A configurable lead stage returned by `GET /lead-stages`
class LeadStage {
  final int id;
  final String name;
  final String colorHex;
  final StageBehavior behavior;
  final bool requiresRemark;
  final bool isDefault;
  final int sortOrder;

  const LeadStage({
    required this.id,
    required this.name,
    required this.colorHex,
    this.behavior = StageBehavior.none,
    this.requiresRemark = false,
    this.isDefault = false,
    this.sortOrder = 0,
  });

  factory LeadStage.fromJson(Map<String, dynamic> json) {
    final rawColor = json['color'] ?? json['color_hex'] ?? '#3B82F6';
    final rawBehavior = json['behavior']?.toString() ?? 'none';
    final rawOrder = json['sort_order'] ?? json['order_index'] ?? 0;

    return LeadStage(
      id: json['id'] is int ? json['id'] as int : int.tryParse(json['id']?.toString() ?? '') ?? 0,
      name: json['name']?.toString() ?? 'Stage',
      colorHex: rawColor.toString(),
      behavior: StageBehavior.fromString(rawBehavior),
      requiresRemark: json['requires_remark'] == true,
      isDefault: json['is_default'] == true,
      sortOrder: rawOrder is int ? rawOrder : int.tryParse(rawOrder.toString()) ?? 0,
    );
  }

  Color get color {
    try {
      final hex = colorHex.replaceAll('#', '').trim();
      if (hex.length == 6) {
        return Color(int.parse('FF$hex', radix: 16));
      } else if (hex.length == 8) {
        return Color(int.parse(hex, radix: 16));
      }
    } catch (_) {}
    return const Color(0xFF3B82F6);
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'color': colorHex,
        'behavior': behavior.toApiString(),
        'requires_remark': requiresRemark,
        'is_default': isDefault,
        'sort_order': sortOrder,
      };
}

/// Global settings accompanying stage definitions
class LeadStageSettings {
  final bool allowUserCreatedTags;

  const LeadStageSettings({
    this.allowUserCreatedTags = true,
  });

  factory LeadStageSettings.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const LeadStageSettings();
    return LeadStageSettings(
      allowUserCreatedTags: json['allow_user_created_tags'] != false,
    );
  }

  Map<String, dynamic> toJson() => {
        'allow_user_created_tags': allowUserCreatedTags,
      };
}

/// Response payload from `GET /lead-stages`
class LeadStagesResponse {
  final List<LeadStage> items;
  final LeadStageSettings settings;

  const LeadStagesResponse({
    required this.items,
    required this.settings,
  });

  factory LeadStagesResponse.fromJson(Map<String, dynamic> json) {
    final rawItems = json['items'] ?? json['data'] ?? [];
    final itemsList = (rawItems is List ? rawItems : [])
        .whereType<Map<String, dynamic>>()
        .map(LeadStage.fromJson)
        .toList();

    return LeadStagesResponse(
      items: itemsList,
      settings: LeadStageSettings.fromJson(json['settings'] as Map<String, dynamic>?),
    );
  }
}

/// Item count representation from `GET /lead-stage-counts?campaign_id=`
class LeadStageCountItem {
  final int? stageId;
  final int count;

  const LeadStageCountItem({
    required this.stageId,
    required this.count,
  });

  factory LeadStageCountItem.fromJson(Map<String, dynamic> json) {
    return LeadStageCountItem(
      stageId: json['stage_id'] != null ? int.tryParse(json['stage_id'].toString()) : null,
      count: json['count'] is int ? json['count'] as int : int.tryParse(json['count']?.toString() ?? '') ?? 0,
    );
  }
}

/// Stage counts payload
class LeadStageCountsResponse {
  final int total;
  final List<LeadStageCountItem> items;

  const LeadStageCountsResponse({
    required this.total,
    required this.items,
  });

  factory LeadStageCountsResponse.fromJson(Map<String, dynamic> json) {
    final rawItems = json['items'] ?? json['stages'] ?? [];
    final list = (rawItems is List ? rawItems : [])
        .whereType<Map<String, dynamic>>()
        .map(LeadStageCountItem.fromJson)
        .toList();

    final parsedTotal = json['total'] is int
        ? json['total'] as int
        : int.tryParse(json['total']?.toString() ?? '');
    final total = parsedTotal ?? list.fold<int>(0, (acc, item) => acc + item.count);

    return LeadStageCountsResponse(
      total: total,
      items: list,
    );
  }

  int countForStage(int? stageId) {
    if (stageId == null) {
      // Return total or null-stage count
      final found = items.where((it) => it.stageId == null).firstOrNull;
      return found?.count ?? total;
    }
    final found = items.where((it) => it.stageId == stageId).firstOrNull;
    return found?.count ?? 0;
  }
}

/// Tag item representation
class LeadTag {
  final int id;
  final String name;
  final String colorHex;
  final bool isArchived;

  const LeadTag({
    required this.id,
    required this.name,
    this.colorHex = '#2F80ED',
    this.isArchived = false,
  });

  factory LeadTag.fromJson(Map<String, dynamic> json) {
    return LeadTag(
      id: json['id'] is int ? json['id'] as int : int.tryParse(json['id']?.toString() ?? '') ?? 0,
      name: json['name']?.toString() ?? 'Tag',
      colorHex: json['color']?.toString() ?? json['color_hex']?.toString() ?? '#2F80ED',
      isArchived: json['is_archived'] == true,
    );
  }

  Color get color {
    try {
      final hex = colorHex.replaceAll('#', '').trim();
      if (hex.length == 6) {
        return Color(int.parse('FF$hex', radix: 16));
      } else if (hex.length == 8) {
        return Color(int.parse(hex, radix: 16));
      }
    } catch (_) {}
    return const Color(0xFF2F80ED);
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'color': colorHex,
        'is_archived': isArchived,
      };
}

/// Brief representation of a lead stage attached to a lead item
class LeadStageBrief {
  final int id;
  final String name;
  final String colorHex;
  final StageBehavior behavior;

  const LeadStageBrief({
    required this.id,
    required this.name,
    required this.colorHex,
    this.behavior = StageBehavior.none,
  });

  factory LeadStageBrief.fromJson(Map<String, dynamic> json) {
    return LeadStageBrief(
      id: json['id'] is int ? json['id'] as int : int.tryParse(json['id']?.toString() ?? '') ?? 0,
      name: json['name']?.toString() ?? 'Stage',
      colorHex: json['color']?.toString() ?? json['color_hex']?.toString() ?? '#3B82F6',
      behavior: StageBehavior.fromString(json['behavior']?.toString()),
    );
  }

  Color get color {
    try {
      final hex = colorHex.replaceAll('#', '').trim();
      if (hex.length == 6) {
        return Color(int.parse('FF$hex', radix: 16));
      } else if (hex.length == 8) {
        return Color(int.parse(hex, radix: 16));
      }
    } catch (_) {}
    return const Color(0xFF3B82F6);
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'color': colorHex,
        'behavior': behavior.toApiString(),
      };
}

/// Last remark brief representation attached to a lead card
class LeadRemarkBrief {
  final String body;
  final String? authorName;
  final DateTime? createdAt;

  const LeadRemarkBrief({
    required this.body,
    this.authorName,
    this.createdAt,
  });

  factory LeadRemarkBrief.fromJson(Map<String, dynamic> json) {
    return LeadRemarkBrief(
      body: json['body']?.toString() ?? json['remark']?.toString() ?? '',
      authorName: json['author_name']?.toString() ?? json['user_name']?.toString(),
      createdAt: json['created_at'] != null ? DateTime.tryParse(json['created_at'].toString()) : null,
    );
  }

  Map<String, dynamic> toJson() => {
        'body': body,
        if (authorName != null) 'author_name': authorName,
        if (createdAt != null) 'created_at': createdAt?.toIso8601String(),
      };
}

/// Custom column representation
class CustomColumnItem {
  final String key;
  final String label;
  final String value;
  final bool isVisible;

  const CustomColumnItem({
    required this.key,
    required this.label,
    required this.value,
    this.isVisible = true,
  });

  factory CustomColumnItem.fromEntry(String key, dynamic value) {
    final label = _formatKeyToLabel(key);
    return CustomColumnItem(
      key: key,
      label: label,
      value: value?.toString() ?? 'N/A',
      isVisible: true,
    );
  }

  static String _formatKeyToLabel(String key) {
    return key
        .replaceAll('_', ' ')
        .split(' ')
        .map((w) => w.isNotEmpty ? w[0].toUpperCase() + w.substring(1) : '')
        .join(' ');
  }
}

/// Unified timeline item: can be either remark or stage_change
enum TimelineItemType {
  remark,
  stageChange;

  static TimelineItemType fromString(String? type) {
    if (type == 'stage_change' || type == 'stage_changed') {
      return TimelineItemType.stageChange;
    }
    return TimelineItemType.remark;
  }
}

class TimelineItem {
  final TimelineItemType type;
  final dynamic id;
  final String? body;
  final int? authorId;
  final String? authorName;
  final DateTime? createdAt;
  final String? stageAtTime;

  // Stage change fields
  final String? fromStage;
  final String? toStage;
  final String? changedBy;
  final DateTime? changedAt;
  final DateTime? followupAt;
  final String? source;

  const TimelineItem({
    required this.type,
    required this.id,
    this.body,
    this.authorId,
    this.authorName,
    this.createdAt,
    this.stageAtTime,
    this.fromStage,
    this.toStage,
    this.changedBy,
    this.changedAt,
    this.followupAt,
    this.source,
  });

  factory TimelineItem.fromJson(Map<String, dynamic> json) {
    final rawType = json['type'] ?? json['event_type'];
    final type = TimelineItemType.fromString(rawType?.toString());

    // Author extraction
    String? author;
    int? authorId;
    if (json['author'] is Map) {
      author = json['author']['name']?.toString();
      authorId = json['author']['id'] is int ? json['author']['id'] as int : null;
    } else {
      author = json['author_name']?.toString() ?? json['actor_name']?.toString() ?? json['user_name']?.toString();
      authorId = json['actor_id'] is int ? json['actor_id'] as int : null;
    }

    // Detail dictionary extraction if from /timeline endpoint
    final details = json['details'] as Map<String, dynamic>? ?? {};

    return TimelineItem(
      type: type,
      id: json['id'] ?? details['id'],
      body: json['body']?.toString() ??
          json['remark']?.toString() ??
          details['remark']?.toString() ??
          details['notes']?.toString(),
      authorId: authorId,
      authorName: author,
      createdAt: json['created_at'] != null
          ? DateTime.tryParse(json['created_at'].toString())
          : (json['timestamp'] != null ? DateTime.tryParse(json['timestamp'].toString()) : null),
      stageAtTime: json['stage_at_time']?.toString() ?? details['stage']?.toString(),
      fromStage: json['from_stage']?.toString() ??
          details['from_stage_name']?.toString() ??
          details['from_stage']?.toString(),
      toStage: json['to_stage']?.toString() ??
          details['to_stage_name']?.toString() ??
          details['to_stage']?.toString(),
      changedBy: json['changed_by']?.toString() ?? details['changed_by_name']?.toString() ?? author,
      changedAt: json['changed_at'] != null
          ? DateTime.tryParse(json['changed_at'].toString())
          : (json['timestamp'] != null ? DateTime.tryParse(json['timestamp'].toString()) : null),
      followupAt: json['followup_at'] != null
          ? DateTime.tryParse(json['followup_at'].toString())
          : (details['callback_at'] != null ? DateTime.tryParse(details['callback_at'].toString()) : null),
      source: json['source']?.toString() ?? 'manual',
    );
  }

  /// Formatted text for a stage change activity (e.g. "Priya moved this from Pending to Call Scheduled")
  String get displayStageChangeText {
    final actor = changedBy != null && changedBy!.trim().isNotEmpty ? changedBy!.trim() : 'Agent';
    final from = fromStage != null && fromStage!.trim().isNotEmpty ? fromStage!.trim() : 'Previous Stage';
    final to = toStage != null && toStage!.trim().isNotEmpty ? toStage!.trim() : 'New Stage';
    return '$actor moved this from $from to $to';
  }
}

/// Detailed Lead View response payload from `GET /leads/{lead_id}`
class LeadDetailResponse {
  final Map<String, dynamic> rawLead;
  final bool canChangeStage;
  final String? stageLockedReason;
  final List<TimelineItem> timelinePreview;

  const LeadDetailResponse({
    required this.rawLead,
    this.canChangeStage = true,
    this.stageLockedReason,
    this.timelinePreview = const [],
  });

  factory LeadDetailResponse.fromJson(Map<String, dynamic> json) {
    final leadMap = (json['lead'] ?? json['data'] ?? json) as Map<String, dynamic>;
    final canChange = json['can_change_stage'] != false;
    final lockedReason = json['stage_locked_reason']?.toString();

    final rawTimeline = json['timeline_preview'] ?? json['timeline'] ?? [];
    final preview = (rawTimeline is List ? rawTimeline : [])
        .whereType<Map<String, dynamic>>()
        .map(TimelineItem.fromJson)
        .toList();

    return LeadDetailResponse(
      rawLead: leadMap,
      canChangeStage: canChange,
      stageLockedReason: lockedReason,
      timelinePreview: preview,
    );
  }
}
