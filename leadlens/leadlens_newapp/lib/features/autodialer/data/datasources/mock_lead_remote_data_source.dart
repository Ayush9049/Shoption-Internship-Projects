import '../../../../core/errors/app_error.dart';
import '../../domain/models/autodialer_api_models.dart';
import '../../domain/models/crm_stage_models.dart';
import '../../domain/models/lead_item.dart';
import 'lead_remote_data_source.dart';

/// In-memory Mock Data Source for CRM Stages, Tags, Remarks and Timelines.
/// Enables comprehensive offline testing and validation before the backend is deployed.
class MockLeadRemoteDataSource implements LeadRemoteDataSource {
  // Configured stages covering all behaviors
  final List<LeadStage> _stages = [
    const LeadStage(
      id: 1,
      name: 'Pending',
      colorHex: '#3B82F6',
      behavior: StageBehavior.none,
      isDefault: true,
      sortOrder: 0,
    ),
    const LeadStage(
      id: 2,
      name: 'Call Done',
      colorHex: '#10B981',
      behavior: StageBehavior.none,
      sortOrder: 1,
    ),
    const LeadStage(
      id: 3,
      name: 'Call Scheduled',
      colorHex: '#8B5CF6',
      behavior: StageBehavior.followup,
      requiresRemark: false,
      sortOrder: 2,
    ),
    const LeadStage(
      id: 4,
      name: 'Requires Remark',
      colorHex: '#F59E0B',
      behavior: StageBehavior.none,
      requiresRemark: true,
      sortOrder: 3,
    ),
    const LeadStage(
      id: 5,
      name: 'Stop Dialing',
      colorHex: '#64748B',
      behavior: StageBehavior.stopDialing,
      sortOrder: 4,
    ),
    const LeadStage(
      id: 6,
      name: 'Do Not Call',
      colorHex: '#EF4444',
      behavior: StageBehavior.doNotCall,
      sortOrder: 5,
    ),
  ];

  LeadStageSettings _settings = const LeadStageSettings(
    allowUserCreatedTags: true,
  );

  final List<LeadTag> _tags = [
    const LeadTag(id: 1, name: 'VIP Lead', colorHex: '#F59E0B'),
    const LeadTag(id: 2, name: 'High Value', colorHex: '#10B981'),
    const LeadTag(id: 3, name: 'Urgent', colorHex: '#EF4444'),
    const LeadTag(id: 4, name: 'Enterprise', colorHex: '#2F80ED'),
    const LeadTag(id: 5, name: 'Hot Prospect', colorHex: '#EC4899'),
    const LeadTag(id: 6, name: 'Follow-up Needed', colorHex: '#8B5CF6'),
  ];

  int _nextTagId = 1000;

  late final Map<int, LeadItem> _mockLeads;
  late final Map<int, List<TimelineItem>> _mockTimelines;

  MockLeadRemoteDataSource() {
    _mockLeads = {
      101: LeadItem(
        id: 101,
        firstName: 'Ayyalapu bhasker reddy',
        lastName: '',
        phone: '9603713723',
        city: 'Hyderabad',
        company: 'Unknown Company',
        campaignId: 1,
        campaignName: 'B2C Auto Order (new)',
        status: 'assigned',
        stage: const LeadStageBrief(
          id: 1,
          name: 'Pending',
          colorHex: '#3B82F6',
          behavior: StageBehavior.none,
        ),
        tags: [
          const LeadTag(id: 1, name: 'VIP Lead', colorHex: '#F59E0B'),
          const LeadTag(id: 2, name: 'High Value', colorHex: '#10B981'),
        ],
        remarksCount: 3,
        lastRemark: LeadRemarkBrief(
          body: 'Customer requested a callback regarding bulk discount pricing.',
          authorName: 'Priya',
          createdAt: DateTime.now().subtract(const Duration(hours: 2)),
        ),
        dialerBlocked: false,
        customColumns: const [
          CustomColumnItem(key: 'lead_type', label: 'Lead Type', value: 'Farmer', isVisible: true),
          CustomColumnItem(key: 'market_place', label: 'Market place', value: 'N/A', isVisible: true),
          CustomColumnItem(key: 'turnover', label: 'Turnover', value: '0.0', isVisible: true),
          CustomColumnItem(key: 'crop_type', label: 'Crop Type', value: 'Cotton', isVisible: true),
          CustomColumnItem(key: 'acres', label: 'Acres', value: '15', isVisible: true),
        ],
        canChangeStage: true,
      ),
      102: LeadItem(
        id: 102,
        firstName: 'Rahul Sharma',
        lastName: '',
        phone: '9876543210',
        city: 'Mumbai',
        company: 'Apex Retailers Pvt Ltd',
        campaignId: 1,
        campaignName: 'B2C Auto Order (new)',
        status: 'retry_pending',
        stage: const LeadStageBrief(
          id: 3,
          name: 'Call Scheduled',
          colorHex: '#8B5CF6',
          behavior: StageBehavior.followup,
        ),
        tags: [
          const LeadTag(id: 4, name: 'Enterprise', colorHex: '#2F80ED'),
        ],
        remarksCount: 1,
        lastRemark: LeadRemarkBrief(
          body: 'Scheduled demo for tomorrow 11:00 AM.',
          authorName: 'Amit Kumar',
          createdAt: DateTime.now().subtract(const Duration(days: 1)),
        ),
        dialerBlocked: false,
        customColumns: const [
          CustomColumnItem(key: 'tier', label: 'Tier', value: 'Gold', isVisible: true),
          CustomColumnItem(key: 'industry', label: 'Industry', value: 'Retail', isVisible: true),
          CustomColumnItem(key: 'gst_registered', label: 'GST', value: 'Yes', isVisible: true),
        ],
        canChangeStage: true,
      ),
      103: LeadItem(
        id: 103,
        firstName: 'Suresh Patel (Locked)',
        lastName: '',
        phone: '9123456780',
        city: 'Ahmedabad',
        company: 'Gujarat Agro Services',
        campaignId: 1,
        campaignName: 'B2C Auto Order (new)',
        status: 'call_done',
        stage: const LeadStageBrief(
          id: 2,
          name: 'Call Done',
          colorHex: '#10B981',
          behavior: StageBehavior.none,
        ),
        tags: const [],
        remarksCount: 0,
        dialerBlocked: true,
        customColumns: const [
          CustomColumnItem(key: 'region', label: 'Region', value: 'West', isVisible: true),
          CustomColumnItem(key: 'deal_size', label: 'Deal Size', value: '5,00,000', isVisible: true),
        ],
        canChangeStage: false,
        stageLockedReason: 'Only a manager can change this stage.',
      ),
      104: LeadItem(
        id: 104,
        firstName: 'Vikramaditya Rao',
        lastName: '',
        phone: '9849012345',
        city: 'Bengaluru',
        company: 'Deccan Solar Technologies',
        campaignId: 1,
        campaignName: 'B2C Auto Order (new)',
        status: 'missed',
        lastCallOutcome: 'missed',
        lastCallSubReason: 'no_answer',
        stage: const LeadStageBrief(
          id: 1,
          name: 'Pending',
          colorHex: '#3B82F6',
          behavior: StageBehavior.none,
        ),
        tags: [
          const LeadTag(id: 10, name: 'Missed Call', colorHex: '#EF4444'),
          const LeadTag(id: 3, name: 'Urgent', colorHex: '#EF4444'),
        ],
        remarksCount: 1,
        lastRemark: LeadRemarkBrief(
          body: 'Missed incoming call received on device. Needs urgent callback.',
          authorName: 'Phone System',
          createdAt: DateTime.now().subtract(const Duration(minutes: 15)),
        ),
        dialerBlocked: false,
        customColumns: const [
          CustomColumnItem(key: 'lead_source', label: 'Source', value: 'Phone Inbound', isVisible: true),
          CustomColumnItem(key: 'priority', label: 'Priority', value: 'High', isVisible: true),
        ],
        canChangeStage: true,
      ),
      105: LeadItem(
        id: 105,
        firstName: 'Ananya Sharma',
        lastName: '',
        phone: '9876543210',
        city: 'Mumbai',
        company: 'Apex Supply Chain Solutions',
        campaignId: 1,
        campaignName: 'B2C Auto Order (new)',
        status: 'missed',
        lastCallOutcome: 'missed',
        lastCallSubReason: 'no_answer',
        stage: const LeadStageBrief(
          id: 1,
          name: 'Pending',
          colorHex: '#3B82F6',
          behavior: StageBehavior.none,
        ),
        tags: [
          const LeadTag(id: 10, name: 'Missed Call', colorHex: '#EF4444'),
          const LeadTag(id: 5, name: 'Inbound', colorHex: '#10B981'),
        ],
        remarksCount: 1,
        lastRemark: LeadRemarkBrief(
          body: 'Client called while agent was on another call. Callback requested.',
          authorName: 'Phone System',
          createdAt: DateTime.now().subtract(const Duration(minutes: 5)),
        ),
        dialerBlocked: false,
        customColumns: const [
          CustomColumnItem(key: 'lead_source', label: 'Source', value: 'Phone Inbound', isVisible: true),
          CustomColumnItem(key: 'priority', label: 'Priority', value: 'Urgent', isVisible: true),
        ],
        canChangeStage: true,
      ),
    };

    _mockTimelines = {
      101: [
        TimelineItem(
          type: TimelineItemType.remark,
          id: 1,
          body: 'Spoke with the lead. Very interested in our enterprise distribution plan.',
          authorId: 12,
          authorName: 'Priya Sharma',
          createdAt: DateTime.now().subtract(const Duration(minutes: 45)),
          stageAtTime: 'Pending',
        ),
        TimelineItem(
          type: TimelineItemType.stageChange,
          id: 2,
          fromStage: 'Uploaded',
          toStage: 'Pending',
          changedBy: 'Priya Sharma',
          changedAt: DateTime.now().subtract(const Duration(hours: 3)),
          source: 'manual',
        ),
        TimelineItem(
          type: TimelineItemType.remark,
          id: 3,
          body: 'Initial lead import from Meta Ads Campaign.',
          authorId: 1,
          authorName: 'System',
          createdAt: DateTime.now().subtract(const Duration(days: 2)),
          stageAtTime: 'Uploaded',
        ),
      ],
      102: [
        TimelineItem(
          type: TimelineItemType.stageChange,
          id: 10,
          fromStage: 'Pending',
          toStage: 'Call Scheduled',
          changedBy: 'Amit Kumar',
          changedAt: DateTime.now().subtract(const Duration(hours: 4)),
          followupAt: DateTime.now().add(const Duration(days: 1)),
          source: 'manual',
        ),
        TimelineItem(
          type: TimelineItemType.remark,
          id: 11,
          body: 'Lead asked to call back during morning hours.',
          authorId: 15,
          authorName: 'Amit Kumar',
          createdAt: DateTime.now().subtract(const Duration(hours: 5)),
          stageAtTime: 'Pending',
        ),
      ],
    };
  }

  void setAllowUserCreatedTags(bool allow) {
    _settings = LeadStageSettings(allowUserCreatedTags: allow);
  }

  @override
  Future<LeadStagesResponse> getLeadStages() async {
    return LeadStagesResponse(
      items: _stages,
      settings: _settings,
    );
  }

  @override
  Future<LeadStageCountsResponse> getLeadStageCounts({int? campaignId}) async {
    final counts = <int?, int>{};
    for (final s in _stages) {
      counts[s.id] = 0;
    }

    for (final l in _mockLeads.values) {
      final sId = l.stage?.id;
      counts[sId] = (counts[sId] ?? 0) + 1;
    }

    return LeadStageCountsResponse(
      total: _mockLeads.length,
      items: counts.entries
          .map((e) => LeadStageCountItem(stageId: e.key, count: e.value))
          .toList(),
    );
  }

  @override
  Future<LeadKanbanData> getKanbanLeads({required int campaignId}) async {
    return LeadKanbanData(
      campaignId: campaignId,
      campaignName: 'B2C Auto Order (new)',
      columns: {
        'assigned': LeadKanbanColumn(count: _mockLeads.length, leads: _mockLeads.values.toList()),
      },
    );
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
    var leads = _mockLeads.values.toList();

    // Stage filter
    if (stageId != null && stageId.isNotEmpty && stageId != 'all') {
      if (stageId == 'none') {
        leads = leads.where((l) => l.stage == null).toList();
      } else {
        final parsed = int.tryParse(stageId);
        if (parsed != null) {
          leads = leads.where((l) => l.stage?.id == parsed).toList();
        }
      }
    }

    // Tag filter
    if (tagId != null) {
      leads = leads.where((l) => l.tags.any((t) => t.id == tagId)).toList();
    }

    // Search filter
    if (search != null && search.trim().length >= 3) {
      final q = search.trim().toLowerCase();
      leads = leads.where((l) {
        return l.fullName.toLowerCase().contains(q) || l.phone.contains(q);
      }).toList();
    }

    // Status filter
    if (status != null && status.isNotEmpty && status != 'all') {
      if (status == 'missed') {
        leads = leads.where((l) => l.isMissed && !l.isCalledBack).toList();
      } else if (status == 'call_done') {
        leads = leads.where((l) => l.status.toLowerCase() == 'call_done' || l.isCalledBack).toList();
      } else {
        leads = leads.where((l) => l.status.toLowerCase() == status.toLowerCase()).toList();
      }
    }

    final summary = <String, int>{
      'total': _mockLeads.length,
      'assigned': _mockLeads.values.where((l) => l.status == 'assigned').length,
      'retry_pending': _mockLeads.values.where((l) => l.status == 'retry_pending').length,
      'missed': _mockLeads.values.where((l) => l.isMissed && !l.isCalledBack).length,
      'call_done': _mockLeads.values.where((l) => l.status == 'call_done' || l.isCalledBack).length,
      'failed': _mockLeads.values.where((l) => l.status == 'failed').length,
    };

    return LeadsListData(
      agentId: 1,
      agentName: 'Agent',
      campaignId: campaignId,
      campaignName: 'B2C Auto Order (new)',
      totalCount: leads.length,
      page: page,
      pageSize: pageSize,
      summary: summary,
      items: leads,
    );
  }

  @override
  Future<LeadDetailResponse> getLeadDetail({required int leadId}) async {
    final lead = _mockLeads[leadId];
    if (lead == null) {
      throw const BackendApiError(
        message: 'Lead not found.',
        code: 'NOT_FOUND',
        statusCode: 404,
      );
    }

    return LeadDetailResponse(
      rawLead: lead.toJson(),
      canChangeStage: lead.canChangeStage,
      stageLockedReason: lead.stageLockedReason,
      timelinePreview: _mockTimelines[leadId] ?? [],
    );
  }

  @override
  Future<LeadItem> updateLeadStage({
    required int leadId,
    required int stageId,
    String? remark,
    DateTime? followupAt,
  }) async {
    final lead = _mockLeads[leadId];
    if (lead == null) {
      throw const BackendApiError(message: 'Lead not found.', code: 'NOT_FOUND', statusCode: 404);
    }

    if (!lead.canChangeStage) {
      throw const BackendApiError(
        message: 'Stage is locked. Only a manager can change it.',
        code: 'STAGE_LOCKED',
        statusCode: 403,
      );
    }

    final targetStage = _stages.where((s) => s.id == stageId).firstOrNull;
    if (targetStage == null) {
      throw const BackendApiError(message: 'Stage archived or not found.', code: 'STAGE_ARCHIVED', statusCode: 404);
    }

    // Validation rules
    if (targetStage.requiresRemark && (remark == null || remark.trim().isEmpty)) {
      throw const BackendApiError(
        message: 'A remark is required when changing to this stage.',
        code: 'REMARK_REQUIRED',
        statusCode: 422,
      );
    }

    if (targetStage.behavior == StageBehavior.followup) {
      if (followupAt == null) {
        throw const BackendApiError(
          message: 'Follow-up time is required for this stage.',
          code: 'FOLLOWUP_REQUIRED',
          statusCode: 422,
        );
      }
      if (followupAt.isBefore(DateTime.now())) {
        throw const BackendApiError(
          message: 'Follow-up time must be in the future.',
          code: 'FOLLOWUP_IN_PAST',
          statusCode: 422,
        );
      }
    }

    final previousStageName = lead.stage?.name ?? 'Previous Stage';
    final updatedStageBrief = LeadStageBrief(
      id: targetStage.id,
      name: targetStage.name,
      colorHex: targetStage.colorHex,
      behavior: targetStage.behavior,
    );

    final updatedLead = lead.copyWith(
      stage: updatedStageBrief,
      dialerBlocked: targetStage.behavior == StageBehavior.doNotCall || targetStage.behavior == StageBehavior.stopDialing,
    );
    _mockLeads[leadId] = updatedLead;

    // Append stage change event to timeline
    final timeline = _mockTimelines.putIfAbsent(leadId, () => []);
    timeline.insert(
      0,
      TimelineItem(
        type: TimelineItemType.stageChange,
        id: DateTime.now().millisecondsSinceEpoch,
        fromStage: previousStageName,
        toStage: targetStage.name,
        changedBy: 'Current User',
        changedAt: DateTime.now(),
        followupAt: followupAt,
      ),
    );

    return updatedLead;
  }

  @override
  Future<List<LeadTag>> getTags({String? search, int limit = 50}) async {
    if (search != null && search.trim().isNotEmpty) {
      final q = search.trim().toLowerCase();
      return _tags.where((t) => t.name.toLowerCase().contains(q)).toList();
    }
    return _tags;
  }

  @override
  Future<List<LeadTag>> attachTag({
    required int leadId,
    String? name,
    int? tagId,
  }) async {
    final lead = _mockLeads[leadId];
    if (lead == null) {
      throw const BackendApiError(message: 'Lead not found.', code: 'NOT_FOUND', statusCode: 404);
    }

    if (lead.tags.length >= 10) {
      throw const BackendApiError(
        message: 'Cannot attach more than 10 tags per lead.',
        code: 'TAG_LIMIT_PER_LEAD',
        statusCode: 422,
      );
    }

    LeadTag? tagToAttach;
    if (tagId != null) {
      tagToAttach = _tags.where((t) => t.id == tagId).firstOrNull;
    } else if (name != null && name.trim().isNotEmpty) {
      if (!_settings.allowUserCreatedTags) {
        throw const BackendApiError(
          message: 'Creating new tags is disabled for this organization.',
          code: 'TAG_CREATION_DISABLED',
          statusCode: 403,
        );
      }
      final clean = name.trim();
      tagToAttach = _tags.where((t) => t.name.toLowerCase() == clean.toLowerCase()).firstOrNull;
      if (tagToAttach == null) {
        tagToAttach = LeadTag(id: _nextTagId++, name: clean);
        _tags.add(tagToAttach);
      }
    }

    if (tagToAttach == null) {
      throw const BackendApiError(message: 'Tag invalid.', code: 'TAG_INVALID', statusCode: 400);
    }

    final newTags = List<LeadTag>.from(lead.tags);
    if (!newTags.any((t) => t.id == tagToAttach!.id)) {
      newTags.add(tagToAttach);
    }

    _mockLeads[leadId] = lead.copyWith(tags: newTags);
    return newTags;
  }

  @override
  Future<bool> detachTag({
    required int leadId,
    required int tagId,
  }) async {
    final lead = _mockLeads[leadId];
    if (lead == null) return false;
    final newTags = lead.tags.where((t) => t.id != tagId).toList();
    _mockLeads[leadId] = lead.copyWith(tags: newTags);
    return true;
  }

  @override
  Future<LeadRemarkBrief> addRemark({
    required int leadId,
    required String body,
  }) async {
    final clean = body.trim();
    if (clean.isEmpty || clean.length > 2000) {
      throw const BackendApiError(
        message: 'Remarks must be between 1 and 2,000 characters.',
        code: 'VALIDATION_ERROR',
        statusCode: 422,
      );
    }

    final lead = _mockLeads[leadId];
    final remark = LeadRemarkBrief(
      body: clean,
      authorName: 'Current User',
      createdAt: DateTime.now(),
    );

    if (lead != null) {
      _mockLeads[leadId] = lead.copyWith(
        remarksCount: lead.remarksCount + 1,
        lastRemark: remark,
      );
    }

    final timeline = _mockTimelines.putIfAbsent(leadId, () => []);
    timeline.insert(
      0,
      TimelineItem(
        type: TimelineItemType.remark,
        id: DateTime.now().millisecondsSinceEpoch,
        body: clean,
        authorName: 'Current User',
        createdAt: DateTime.now(),
        stageAtTime: lead?.stage?.name,
      ),
    );

    return remark;
  }

  @override
  Future<List<TimelineItem>> getTimeline({
    required int leadId,
    String? cursor,
    int limit = 20,
  }) async {
    return _mockTimelines[leadId] ?? [];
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
    final existing = _mockLeads[leadId];
    LeadStage? matchedStage;
    if (stageId != null) {
      for (final s in _stages) {
        if (s.id == stageId) {
          matchedStage = s;
          break;
        }
      }
    }

    final updated = (existing ??
            LeadItem(
              id: leadId,
              firstName: 'Lead',
              phone: '+919999999999',
              status: 'assigned',
            ))
        .copyWith(
      attemptCount: (existing?.attemptCount ?? 0) + 1,
      lastCalledAt: DateTime.now(),
      lastCallOutcome: callCategory,
      lastCallSubReason: callSubReason,
      disposition: disposition,
      dispositionNotes: notes,
      status: callCategory == 'connected' ? 'call_done' : 'retry_pending',
      stage: matchedStage != null
          ? LeadStageBrief(
              id: matchedStage.id,
              name: matchedStage.name,
              colorHex: matchedStage.colorHex,
              behavior: matchedStage.behavior,
            )
          : existing?.stage,
    );
    _mockLeads[leadId] = updated;

    final timeline = _mockTimelines.putIfAbsent(leadId, () => []);
    if (notes != null && notes.isNotEmpty) {
      timeline.insert(
        0,
        TimelineItem(
          type: TimelineItemType.remark,
          id: DateTime.now().millisecondsSinceEpoch,
          authorName: 'Current User',
          createdAt: DateTime.now(),
          body: notes,
        ),
      );
    }

    return updated;
  }

  @override
  Future<List<Map<String, dynamic>>> getMissedCallLogs() async {
    return _mockLeads.values
        .where((l) => l.isMissed && !l.isCalledBack)
        .map((l) => {
              'id': l.id,
              'phone_number': l.phone,
              'direction': 'incoming',
              'status': 'missed',
              'duration_seconds': 0,
              'call_timestamp': DateTime.now().toIso8601String(),
              'caller_name': l.fullName,
              'responded': false,
            })
        .toList();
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
    var logs = _mockLeads.values.map((l) {
      final isMissed = l.isMissed;
      final responded = l.isCalledBack ? true : (isMissed ? false : null);
      return MobileCallLogItem(
        id: l.id,
        systemCallId: 'sync_${l.id}',
        userId: userId ?? 1,
        phoneNumber: l.phone,
        direction: isMissed ? 'incoming' : 'outgoing',
        status: isMissed ? 'missed' : 'completed',
        durationSeconds: isMissed ? 0 : 45,
        callTimestamp: DateTime.now().subtract(Duration(minutes: l.id * 10)),
        recordingUrl: null,
        responded: responded,
      );
    }).toList();

    if (responseStatus == 'responded') {
      logs = logs.where((e) => e.responded == true).toList();
    } else if (responseStatus == 'unresponded') {
      logs = logs.where((e) => e.responded == false).toList();
    }

    if (phoneNumber != null && phoneNumber.isNotEmpty) {
      logs = logs.where((e) => e.phoneNumber.contains(phoneNumber)).toList();
    }

    return logs.skip(offset).take(limit).toList();
  }
}
