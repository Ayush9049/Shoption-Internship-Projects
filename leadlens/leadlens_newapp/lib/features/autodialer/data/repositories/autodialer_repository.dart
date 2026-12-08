import 'dart:async';
import 'package:flutter/foundation.dart';
import '../../domain/models/autodialer_api_models.dart';
import '../datasources/autodialer_remote_data_source.dart';
import '../datasources/offline_queue_storage.dart';

abstract interface class AutodialerRepository {
  Future<AutodialerMeResponse> getMeStatus({int? campaignId});
  Future<SessionCreateResponse> startSession(int campaignId);
  Future<ActiveSessionSyncResponse> syncActiveSession({int? campaignId});
  Future<SessionActionResponse> sendSessionAction({
    required int sessionId,
    required String action,
    String? reason,
    String? notes,
  });
  Future<NextLeadResponse> fetchNextLead(int sessionId);
  Future<CallLogResponse> logCallOutcome({
    required int sessionId,
    required CallLogCreateRequest request,
  });
  Future<MobileStatsResponse> getMobileStats({DateTime? from, DateTime? to});
  Future<AutodialerReportResponse> getReport({DateTime? from, DateTime? to});
  Future<PendingDispositionsResponse> getPendingDispositions({
    int? campaignId,
    int page = 1,
    int pageSize = 50,
  });
  Future<Map<String, dynamic>> submitCallDisposition({
    required int callLogId,
    required String disposition,
    String? notes,
    DateTime? callbackRequestedAt,
  });
  Future<void> drainOfflineQueue();
  Future<int> getPendingQueueCount();
  Future<List<PauseReason>> getPauseReasons();
}

class AutodialerRepositoryImpl implements AutodialerRepository {
  final AutodialerRemoteDataSource remoteDataSource;
  final OfflineQueueStorage offlineQueueStorage;

  AutodialerRepositoryImpl({
    required this.remoteDataSource,
    required this.offlineQueueStorage,
  });

  @override
  Future<AutodialerMeResponse> getMeStatus({int? campaignId}) {
    return remoteDataSource.getMeStatus(campaignId: campaignId);
  }

  @override
  Future<SessionCreateResponse> startSession(int campaignId) {
    return remoteDataSource.startSession(campaignId);
  }

  @override
  Future<ActiveSessionSyncResponse> syncActiveSession({int? campaignId}) {
    return remoteDataSource.getActiveSession(campaignId: campaignId);
  }

  @override
  Future<SessionActionResponse> sendSessionAction({
    required int sessionId,
    required String action,
    String? reason,
    String? notes,
  }) async {
    try {
      return await remoteDataSource.performSessionAction(
        sessionId: sessionId,
        action: action,
        reason: reason,
        notes: notes,
      );
    } catch (e) {
      if (action == 'stop') {
        await offlineQueueStorage.enqueueStopAction(
          sessionId,
          reason: reason,
          notes: notes,
        );
        return SessionActionResponse(
          sessionId: sessionId,
          action: 'stop',
          status: 'stopped',
          message: 'Stop action queued',
        );
      }
      rethrow;
    }
  }

  @override
  Future<MobileStatsResponse> getMobileStats({DateTime? from, DateTime? to}) {
    return remoteDataSource.getMobileStats(from: from, to: to);
  }

  @override
  Future<AutodialerReportResponse> getReport({DateTime? from, DateTime? to}) {
    return remoteDataSource.getReport(from: from, to: to);
  }

  @override
  Future<PendingDispositionsResponse> getPendingDispositions({
    int? campaignId,
    int page = 1,
    int pageSize = 50,
  }) {
    return remoteDataSource.getPendingDispositions(
      campaignId: campaignId,
      page: page,
      pageSize: pageSize,
    );
  }

  @override
  Future<Map<String, dynamic>> submitCallDisposition({
    required int callLogId,
    required String disposition,
    String? notes,
    DateTime? callbackRequestedAt,
  }) {
    return remoteDataSource.submitCallDisposition(
      callLogId: callLogId,
      disposition: disposition,
      notes: notes,
      callbackRequestedAt: callbackRequestedAt,
    );
  }

  @override
  Future<NextLeadResponse> fetchNextLead(int sessionId) async {
    return remoteDataSource.getNextLead(sessionId);
  }

  @override
  Future<CallLogResponse> logCallOutcome({
    required int sessionId,
    required CallLogCreateRequest request,
  }) async {
    try {
      final response = await remoteDataSource.logCallOutcome(
        sessionId: sessionId,
        request: request,
      );
      return response;
    } catch (e) {
      // Offline fallback: save to local queue FIFO with identical reservation_id
      await offlineQueueStorage.enqueueCallLog(sessionId, request);
      rethrow;
    }
  }

  @override
  Future<int> getPendingQueueCount() async {
    final callLogs = await offlineQueueStorage.getQueuedCallLogs();
    final stopActions = await offlineQueueStorage.getQueuedStopActions();
    return callLogs.length + stopActions.length;
  }

  @override
  Future<void> drainOfflineQueue() async {
    // 1. Drain Stop actions
    final stopActions = await offlineQueueStorage.getQueuedStopActions();
    for (final stopItem in stopActions) {
      try {
        await remoteDataSource.performSessionAction(
          sessionId: stopItem.sessionId,
          action: 'stop',
          reason: stopItem.reason,
          notes: stopItem.notes,
        );
        await offlineQueueStorage.removeQueuedStopAction(stopItem.sessionId);
      } catch (e) {
        debugPrint('Failed to sync offline stop action for session ${stopItem.sessionId}: $e');
        break; // retry on next interval
      }
    }

    // 2. Drain Call Logs FIFO
    final callLogs = await offlineQueueStorage.getQueuedCallLogs();
    for (final item in callLogs) {
      try {
        await remoteDataSource.logCallOutcome(
          sessionId: item.sessionId,
          request: item.request,
        );
        await offlineQueueStorage.removeQueuedCallLog(item.id);
      } catch (e) {
        // Bounded retry with exponential backoff
        final updated = item.copyWith(attempts: item.attempts + 1);
        await offlineQueueStorage.updateQueuedCallLog(updated);
        break; // Keep FIFO order: do not skip ahead to next lead log
      }
    }
  }

  @override
  Future<List<PauseReason>> getPauseReasons() {
    return remoteDataSource.getPauseReasons();
  }
}
