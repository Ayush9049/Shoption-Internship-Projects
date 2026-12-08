import 'dart:convert';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../../domain/models/autodialer_api_models.dart';

class QueuedCallLogItem {
  final String id;
  final int sessionId;
  final CallLogCreateRequest request;
  final int attempts;
  final DateTime queuedAt;

  const QueuedCallLogItem({
    required this.id,
    required this.sessionId,
    required this.request,
    this.attempts = 0,
    required this.queuedAt,
  });

  QueuedCallLogItem copyWith({int? attempts}) {
    return QueuedCallLogItem(
      id: id,
      sessionId: sessionId,
      request: request,
      attempts: attempts ?? this.attempts,
      queuedAt: queuedAt,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'session_id': sessionId,
        'request': request.toJson(),
        'attempts': attempts,
        'queued_at': queuedAt.toIso8601String(),
      };

  factory QueuedCallLogItem.fromJson(Map<String, dynamic> json) {
    return QueuedCallLogItem(
      id: json['id']?.toString() ?? '',
      sessionId: (json['session_id'] as num?)?.toInt() ?? 0,
      request: CallLogCreateRequest.fromJson(json['request'] as Map<String, dynamic>),
      attempts: (json['attempts'] as num?)?.toInt() ?? 0,
      queuedAt: DateTime.tryParse(json['queued_at']?.toString() ?? '') ?? DateTime.now(),
    );
  }
}

class QueuedStopActionItem {
  final int sessionId;
  final String? reason;
  final String? notes;
  final DateTime queuedAt;

  const QueuedStopActionItem({
    required this.sessionId,
    this.reason,
    this.notes,
    required this.queuedAt,
  });

  Map<String, dynamic> toJson() => {
        'session_id': sessionId,
        'reason': reason,
        'notes': notes,
        'queued_at': queuedAt.toIso8601String(),
      };

  factory QueuedStopActionItem.fromJson(Map<String, dynamic> json) {
    return QueuedStopActionItem(
      sessionId: (json['session_id'] as num?)?.toInt() ?? 0,
      reason: json['reason']?.toString(),
      notes: json['notes']?.toString(),
      queuedAt: DateTime.tryParse(json['queued_at']?.toString() ?? '') ?? DateTime.now(),
    );
  }
}

abstract interface class OfflineQueueStorage {
  Future<void> enqueueCallLog(int sessionId, CallLogCreateRequest request);
  Future<List<QueuedCallLogItem>> getQueuedCallLogs();
  Future<void> removeQueuedCallLog(String id);
  Future<void> updateQueuedCallLog(QueuedCallLogItem item);

  Future<void> enqueueStopAction(int sessionId, {String? reason, String? notes});
  Future<List<QueuedStopActionItem>> getQueuedStopActions();
  Future<void> removeQueuedStopAction(int sessionId);

  Future<void> clearAll();
}

class SecureOfflineQueueStorage implements OfflineQueueStorage {
  final FlutterSecureStorage _storage;
  final String storageKeyPrefix;

  SecureOfflineQueueStorage({
    FlutterSecureStorage? storage,
    this.storageKeyPrefix = 'leadlens_dialer_offline',
  }) : _storage = storage ?? const FlutterSecureStorage();

  String get _callLogsKey => '${storageKeyPrefix}_call_logs';
  String get _stopActionsKey => '${storageKeyPrefix}_stop_actions';

  @override
  Future<void> enqueueCallLog(int sessionId, CallLogCreateRequest request) async {
    final list = await getQueuedCallLogs();
    final item = QueuedCallLogItem(
      id: '${request.reservationId}_${DateTime.now().millisecondsSinceEpoch}',
      sessionId: sessionId,
      request: request,
      attempts: 0,
      queuedAt: DateTime.now(),
    );
    list.add(item);
    await _saveCallLogs(list);
  }

  @override
  Future<List<QueuedCallLogItem>> getQueuedCallLogs() async {
    try {
      final raw = await _storage.read(key: _callLogsKey);
      if (raw == null || raw.isEmpty) return [];
      final decoded = jsonDecode(raw) as List;
      return decoded.whereType<Map<String, dynamic>>().map(QueuedCallLogItem.fromJson).toList();
    } catch (_) {
      return [];
    }
  }

  @override
  Future<void> removeQueuedCallLog(String id) async {
    final list = await getQueuedCallLogs();
    list.removeWhere((item) => item.id == id);
    await _saveCallLogs(list);
  }

  @override
  Future<void> updateQueuedCallLog(QueuedCallLogItem item) async {
    final list = await getQueuedCallLogs();
    final index = list.indexWhere((x) => x.id == item.id);
    if (index >= 0) {
      list[index] = item;
      await _saveCallLogs(list);
    }
  }

  @override
  Future<void> enqueueStopAction(int sessionId, {String? reason, String? notes}) async {
    final list = await getQueuedStopActions();
    list.removeWhere((s) => s.sessionId == sessionId);
    list.add(QueuedStopActionItem(
      sessionId: sessionId,
      reason: reason,
      notes: notes,
      queuedAt: DateTime.now(),
    ));
    await _saveStopActions(list);
  }

  @override
  Future<List<QueuedStopActionItem>> getQueuedStopActions() async {
    try {
      final raw = await _storage.read(key: _stopActionsKey);
      if (raw == null || raw.isEmpty) return [];
      final decoded = jsonDecode(raw) as List;
      return decoded.whereType<Map<String, dynamic>>().map(QueuedStopActionItem.fromJson).toList();
    } catch (_) {
      return [];
    }
  }

  @override
  Future<void> removeQueuedStopAction(int sessionId) async {
    final list = await getQueuedStopActions();
    list.removeWhere((s) => s.sessionId == sessionId);
    await _saveStopActions(list);
  }

  @override
  Future<void> clearAll() async {
    await _storage.delete(key: _callLogsKey);
    await _storage.delete(key: _stopActionsKey);
  }

  Future<void> _saveCallLogs(List<QueuedCallLogItem> list) async {
    final encoded = jsonEncode(list.map((e) => e.toJson()).toList());
    await _storage.write(key: _callLogsKey, value: encoded);
  }

  Future<void> _saveStopActions(List<QueuedStopActionItem> list) async {
    final encoded = jsonEncode(list.map((e) => e.toJson()).toList());
    await _storage.write(key: _stopActionsKey, value: encoded);
  }
}
