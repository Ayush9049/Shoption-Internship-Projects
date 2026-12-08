import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/features/autodialer/data/datasources/autodialer_remote_data_source.dart';
import 'package:leadlens_enterprise_app/features/autodialer/data/datasources/offline_queue_storage.dart';
import 'package:leadlens_enterprise_app/features/autodialer/data/repositories/autodialer_repository.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/autodialer_api_models.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/autodialer_enums.dart';

class InMemorySecureStorage implements FlutterSecureStorage {
  final Map<String, String> _data = {};

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);

  @override
  Future<String?> read({
    required String key,
    AndroidOptions? aOptions,
    AppleOptions? iOptions,
    LinuxOptions? lOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
    WebOptions? webOptions,
  }) async =>
      _data[key];

  @override
  Future<void> write({
    required String key,
    required String? value,
    AndroidOptions? aOptions,
    AppleOptions? iOptions,
    LinuxOptions? lOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
    WebOptions? webOptions,
  }) async {
    if (value != null) {
      _data[key] = value;
    } else {
      _data.remove(key);
    }
  }

  @override
  Future<void> delete({
    required String key,
    AndroidOptions? aOptions,
    AppleOptions? iOptions,
    LinuxOptions? lOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
    WebOptions? webOptions,
  }) async {
    _data.remove(key);
  }
}

class FakeRemoteDataSource extends Fake implements AutodialerRemoteDataSource {
  final List<CallLogCreateRequest> loggedCalls = [];
  final List<String> sessionActions = [];
  bool shouldFailCallLog = false;
  bool shouldFailStopAction = false;

  @override
  Future<CallLogResponse> logCallOutcome({
    required int sessionId,
    required CallLogCreateRequest request,
  }) async {
    if (shouldFailCallLog) {
      throw Exception('Network connection timed out');
    }
    loggedCalls.add(request);
    return const CallLogResponse(
      callLogId: 999,
      leadStatusUpdatedTo: 'completed',
      nextAction: CallLogNextAction(waitSeconds: 5),
    );
  }

  @override
  Future<SessionActionResponse> performSessionAction({
    required int sessionId,
    required String action,
    String? reason,
    String? notes,
  }) async {
    if (action == 'stop' && shouldFailStopAction) {
      throw Exception('Network connection timed out');
    }
    sessionActions.add('$sessionId:$action');
    return SessionActionResponse(
      sessionId: sessionId,
      action: action,
      status: action == 'stop' ? 'stopped' : 'running',
      message: 'Action $action performed',
    );
  }
}

void main() {
  late InMemorySecureStorage storage;
  late SecureOfflineQueueStorage queueStorage;
  late FakeRemoteDataSource remoteDataSource;
  late AutodialerRepositoryImpl repo;

  final sampleRequest1 = CallLogCreateRequest(
    leadId: 1,
    reservationId: 'res_abc_1',
    callCategory: CallCategory.connected.value,
    disposition: CallDisposition.interested.value,
    durationSeconds: 45,
    durationSource: 'app_timer',
    callStartedAt: DateTime.utc(2026, 10, 14, 10, 0, 0),
    callEndedAt: DateTime.utc(2026, 10, 14, 10, 0, 45),
  );

  final sampleRequest2 = CallLogCreateRequest(
    leadId: 2,
    reservationId: 'res_abc_2',
    callCategory: CallCategory.notConnected.value,
    callSubReason: NotConnectedSubReason.busy.value,
    durationSeconds: 0,
    durationSource: 'app_timer',
    callStartedAt: DateTime.utc(2026, 10, 14, 10, 5, 0),
    callEndedAt: DateTime.utc(2026, 10, 14, 10, 5, 10),
  );

  setUp(() {
    storage = InMemorySecureStorage();
    queueStorage = SecureOfflineQueueStorage(storage: storage);
    remoteDataSource = FakeRemoteDataSource();
    repo = AutodialerRepositoryImpl(
      remoteDataSource: remoteDataSource,
      offlineQueueStorage: queueStorage,
    );
  });

  group('OfflineQueueStorage FIFO & ordering', () {
    test('enqueues items in FIFO order and stores them', () async {
      await queueStorage.enqueueCallLog(10, sampleRequest1);
      await queueStorage.enqueueCallLog(10, sampleRequest2);

      final queue = await queueStorage.getQueuedCallLogs();
      expect(queue.length, 2);
      expect(queue[0].request.reservationId, 'res_abc_1');
      expect(queue[1].request.reservationId, 'res_abc_2');
      expect(queue[0].attempts, 0);
    });

    test('updates attempts count when updating item', () async {
      await queueStorage.enqueueCallLog(10, sampleRequest1);
      final queue = await queueStorage.getQueuedCallLogs();
      final item = queue.first;

      final updated = item.copyWith(attempts: 3);
      await queueStorage.updateQueuedCallLog(updated);

      final refreshed = await queueStorage.getQueuedCallLogs();
      expect(refreshed.first.attempts, 3);
    });

    test('removes item by ID cleanly', () async {
      await queueStorage.enqueueCallLog(10, sampleRequest1);
      final queue = await queueStorage.getQueuedCallLogs();
      expect(queue.length, 1);

      await queueStorage.removeQueuedCallLog(queue.first.id);
      final refreshed = await queueStorage.getQueuedCallLogs();
      expect(refreshed, isEmpty);
    });
  });

  group('AutodialerRepositoryImpl Offline Handling & Queue Drain', () {
    test('enqueues call log on remote network failure with identical reservation_id', () async {
      remoteDataSource.shouldFailCallLog = true;

      try {
        await repo.logCallOutcome(sessionId: 10, request: sampleRequest1);
        fail('Should have thrown network exception');
      } catch (_) {}

      final count = await repo.getPendingQueueCount();
      expect(count, 1);

      final queued = await queueStorage.getQueuedCallLogs();
      expect(queued.first.request.reservationId, 'res_abc_1');
      expect(queued.first.sessionId, 10);
    });

    test('drains queue FIFO with identical reservation_id when network restores', () async {
      // 1. Enqueue 2 requests while offline
      remoteDataSource.shouldFailCallLog = true;
      try {
        await repo.logCallOutcome(sessionId: 10, request: sampleRequest1);
      } catch (_) {}
      try {
        await repo.logCallOutcome(sessionId: 10, request: sampleRequest2);
      } catch (_) {}

      expect(await repo.getPendingQueueCount(), 2);

      // 2. Network restores
      remoteDataSource.shouldFailCallLog = false;
      await repo.drainOfflineQueue();

      // All items drained
      expect(await repo.getPendingQueueCount(), 0);
      expect(remoteDataSource.loggedCalls.length, 2);
      expect(remoteDataSource.loggedCalls[0].reservationId, 'res_abc_1');
      expect(remoteDataSource.loggedCalls[1].reservationId, 'res_abc_2');
    });

    test('queue drain stops at first failure to preserve strict FIFO ordering', () async {
      // Enqueue 2 requests
      await queueStorage.enqueueCallLog(10, sampleRequest1);
      await queueStorage.enqueueCallLog(10, sampleRequest2);

      // Fail attempts
      remoteDataSource.shouldFailCallLog = true;
      await repo.drainOfflineQueue();

      // Count is still 2 because first item failed, and second was NOT attempted out of order
      expect(await repo.getPendingQueueCount(), 2);
      final items = await queueStorage.getQueuedCallLogs();
      expect(items[0].attempts, 1);
      expect(items[1].attempts, 0); // Not attempted out of order!
    });

    test('offline stop action is enqueued on failure and drains when online', () async {
      remoteDataSource.shouldFailStopAction = true;

      final res = await repo.sendSessionAction(
        sessionId: 42,
        action: 'stop',
        reason: 'Shift ended',
      );
      expect(res.status, 'stopped');

      final queuedStops = await queueStorage.getQueuedStopActions();
      expect(queuedStops.length, 1);
      expect(queuedStops.first.sessionId, 42);
      expect(queuedStops.first.reason, 'Shift ended');

      // Now drain when network works
      remoteDataSource.shouldFailStopAction = false;
      await repo.drainOfflineQueue();

      final refreshedStops = await queueStorage.getQueuedStopActions();
      expect(refreshedStops, isEmpty);
      expect(remoteDataSource.sessionActions, contains('42:stop'));
    });
  });
}
