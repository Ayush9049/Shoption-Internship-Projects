import '../../domain/models/crm_stage_models.dart';
import '../../domain/models/lead_item.dart';
import '../datasources/lead_remote_data_source.dart';

/// Abstract repository contract for Autodialer leads and CRM stages
abstract interface class LeadRepository {
  Future<LeadStagesResponse> getLeadStages();

  Future<LeadStageCountsResponse> getLeadStageCounts({int? campaignId});

  Future<LeadKanbanData> getKanbanLeads({required int campaignId});

  Future<LeadsListData> getListLeads({
    required int campaignId,
    String? stageId,
    int? tagId,
    String? search,
    String? status,
    int page = 1,
    int pageSize = 20,
  });

  Future<LeadDetailResponse> getLeadDetail({required int leadId});

  Future<LeadItem> updateLeadStage({
    required int leadId,
    required int stageId,
    String? remark,
    DateTime? followupAt,
  });

  Future<List<LeadTag>> getTags({String? search, int limit = 50});

  Future<List<LeadTag>> attachTag({
    required int leadId,
    String? name,
    int? tagId,
  });

  Future<bool> detachTag({
    required int leadId,
    required int tagId,
  });

  Future<LeadRemarkBrief> addRemark({
    required int leadId,
    required String body,
  });

  Future<List<TimelineItem>> getTimeline({
    required int leadId,
    String? cursor,
    int limit = 20,
  });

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
}

/// Enterprise repository implementation delegating to remote data source
class EnterpriseLeadRepository implements LeadRepository {
  final LeadRemoteDataSource remoteDataSource;

  const EnterpriseLeadRepository({required this.remoteDataSource});

  @override
  Future<LeadStagesResponse> getLeadStages() {
    return remoteDataSource.getLeadStages();
  }

  @override
  Future<LeadStageCountsResponse> getLeadStageCounts({int? campaignId}) {
    return remoteDataSource.getLeadStageCounts(campaignId: campaignId);
  }

  @override
  Future<LeadKanbanData> getKanbanLeads({required int campaignId}) {
    return remoteDataSource.getKanbanLeads(campaignId: campaignId);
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
  }) {
    return remoteDataSource.getListLeads(
      campaignId: campaignId,
      stageId: stageId,
      tagId: tagId,
      search: search,
      status: status,
      page: page,
      pageSize: pageSize,
    );
  }

  @override
  Future<LeadDetailResponse> getLeadDetail({required int leadId}) {
    return remoteDataSource.getLeadDetail(leadId: leadId);
  }

  @override
  Future<LeadItem> updateLeadStage({
    required int leadId,
    required int stageId,
    String? remark,
    DateTime? followupAt,
  }) {
    return remoteDataSource.updateLeadStage(
      leadId: leadId,
      stageId: stageId,
      remark: remark,
      followupAt: followupAt,
    );
  }

  @override
  Future<List<LeadTag>> getTags({String? search, int limit = 50}) {
    return remoteDataSource.getTags(search: search, limit: limit);
  }

  @override
  Future<List<LeadTag>> attachTag({
    required int leadId,
    String? name,
    int? tagId,
  }) {
    return remoteDataSource.attachTag(leadId: leadId, name: name, tagId: tagId);
  }

  @override
  Future<bool> detachTag({
    required int leadId,
    required int tagId,
  }) {
    return remoteDataSource.detachTag(leadId: leadId, tagId: tagId);
  }

  @override
  Future<LeadRemarkBrief> addRemark({
    required int leadId,
    required String body,
  }) {
    return remoteDataSource.addRemark(leadId: leadId, body: body);
  }

  @override
  Future<List<TimelineItem>> getTimeline({
    required int leadId,
    String? cursor,
    int limit = 20,
  }) {
    return remoteDataSource.getTimeline(leadId: leadId, cursor: cursor, limit: limit);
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
  }) {
    return remoteDataSource.logManualCall(
      leadId: leadId,
      phoneNumber: phoneNumber,
      callCategory: callCategory,
      callSubReason: callSubReason,
      durationSeconds: durationSeconds,
      disposition: disposition,
      notes: notes,
      callbackRequestedAt: callbackRequestedAt,
      stageId: stageId,
    );
  }

  @override
  Future<List<Map<String, dynamic>>> getMissedCallLogs() {
    return remoteDataSource.getMissedCallLogs();
  }
}
