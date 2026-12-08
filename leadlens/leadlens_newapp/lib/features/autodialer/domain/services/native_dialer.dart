import 'dart:async';
import 'package:flutter/services.dart';

/// Information about an active SIM card on the device.
class SimCardInfo {
  final int subscriptionId;
  final int simSlotIndex;
  final String displayName;
  final String carrierName;

  const SimCardInfo({
    required this.subscriptionId,
    required this.simSlotIndex,
    required this.displayName,
    required this.carrierName,
  });

  factory SimCardInfo.fromMap(Map<dynamic, dynamic> map) {
    return SimCardInfo(
      subscriptionId: map['subscriptionId'] is int
          ? map['subscriptionId'] as int
          : int.tryParse(map['subscriptionId']?.toString() ?? '') ?? 0,
      simSlotIndex: map['simSlotIndex'] is int
          ? map['simSlotIndex'] as int
          : int.tryParse(map['simSlotIndex']?.toString() ?? '') ?? 0,
      displayName: map['displayName']?.toString() ?? 'SIM',
      carrierName: map['carrierName']?.toString() ?? 'Carrier',
    );
  }
}

/// Call state lifecycle event emitted from native telephony listener.
sealed class CallStateEvent {
  const CallStateEvent();
}

class CallStartedEvent extends CallStateEvent {
  final int timestamp;
  const CallStartedEvent({required this.timestamp});
}

class CallEndedEvent extends CallStateEvent {
  final int startedAt;
  final int endedAt;
  final int durationSeconds;
  const CallEndedEvent({
    required this.startedAt,
    required this.endedAt,
    required this.durationSeconds,
  });
}

class CallDidNotStartEvent extends CallStateEvent {
  final String reason;
  const CallDidNotStartEvent({required this.reason});
}

/// Abstract contract for platform-specific telephony and dialer interactions.
abstract class NativeDialer {
  Stream<CallStateEvent> get callStateStream;
  Future<bool> placeCall(String number, {int? simSubscriptionId});
  Future<bool> openDialer(String number);
  Future<List<SimCardInfo>> getSimCards();
  Future<void> startForegroundService({String? title, String? content});
  Future<void> stopForegroundService();
  Future<bool> bringToFront({String? title, String? message});
  Future<void> openBatterySettings();
  Future<void> openExactAlarmSettings();
  Future<String> getDeviceBrand();
  void dispose();
}

/// Production Android Native Dialer implementation using MethodChannel and EventChannel.
class AndroidNativeDialer implements NativeDialer {
  static const MethodChannel _methodChannel =
      MethodChannel('com.example.leadlens_enterprise_app/dialer');
  static const EventChannel _eventChannel =
      EventChannel('com.example.leadlens_enterprise_app/call_state');

  Stream<CallStateEvent>? _stream;

  @override
  Stream<CallStateEvent> get callStateStream {
    _stream ??= _eventChannel.receiveBroadcastStream().map<CallStateEvent>((dynamic raw) {
      if (raw is Map) {
        final event = raw['event']?.toString();
        if (event == 'call_started') {
          final ts = (raw['timestamp'] as num?)?.toInt() ?? DateTime.now().millisecondsSinceEpoch;
          return CallStartedEvent(timestamp: ts);
        } else if (event == 'call_ended') {
          final started = (raw['started_at'] as num?)?.toInt() ?? 0;
          final ended = (raw['ended_at'] as num?)?.toInt() ?? DateTime.now().millisecondsSinceEpoch;
          final duration = (raw['duration_seconds'] as num?)?.toInt() ?? 0;
          return CallEndedEvent(
            startedAt: started,
            endedAt: ended,
            durationSeconds: duration,
          );
        } else if (event == 'call_did_not_start') {
          return CallDidNotStartEvent(
            reason: raw['reason']?.toString() ?? 'Call did not initiate within 15 seconds',
          );
        }
      }
      return const CallDidNotStartEvent(reason: 'Unknown telephony event');
    });
    return _stream!;
  }

  @override
  Future<bool> placeCall(String number, {int? simSubscriptionId}) async {
    try {
      final result = await _methodChannel.invokeMethod<bool>('placeCall', {
        'number': number,
        'simSubscriptionId': ?simSubscriptionId,
      });
      return result ?? false;
    } catch (_) {
      return false;
    }
  }

  @override
  Future<bool> openDialer(String number) async {
    try {
      final result = await _methodChannel.invokeMethod<bool>('openDialer', {
        'number': number,
      });
      return result ?? false;
    } catch (_) {
      return false;
    }
  }

  @override
  Future<List<SimCardInfo>> getSimCards() async {
    try {
      final result = await _methodChannel.invokeListMethod<dynamic>('getSimCards');
      if (result == null) return [];
      return result.whereType<Map<dynamic, dynamic>>().map(SimCardInfo.fromMap).toList();
    } catch (_) {
      return [];
    }
  }

  @override
  Future<void> startForegroundService({String? title, String? content}) async {
    try {
      await _methodChannel.invokeMethod('startForegroundService', {
        'title': title ?? 'LeadLens Autodialer',
        'content': content ?? 'Dialing session is active',
      });
    } catch (_) {}
  }

  @override
  Future<void> stopForegroundService() async {
    try {
      await _methodChannel.invokeMethod('stopForegroundService');
    } catch (_) {}
  }

  @override
  Future<bool> bringToFront({String? title, String? message}) async {
    try {
      final res = await _methodChannel.invokeMethod<bool>('bringToFront', {
        if (title != null) 'title': title,
        if (message != null) 'message': message,
      });
      return res ?? false;
    } catch (_) {
      return false;
    }
  }

  @override
  Future<void> openBatterySettings() async {
    try {
      await _methodChannel.invokeMethod('openBatterySettings');
    } catch (_) {}
  }

  @override
  Future<void> openExactAlarmSettings() async {
    try {
      await _methodChannel.invokeMethod('openExactAlarmSettings');
    } catch (_) {}
  }

  @override
  Future<String> getDeviceBrand() async {
    try {
      final res = await _methodChannel.invokeMethod<String>('deviceBrand');
      return res ?? 'android';
    } catch (_) {
      return 'android';
    }
  }

  @override
  void dispose() {
    _stream = null;
  }
}

/// Fake native dialer for emulator environments with no SIM and unit/widget test suites.
class FakeNativeDialer implements NativeDialer {
  final StreamController<CallStateEvent> _controller =
      StreamController<CallStateEvent>.broadcast();

  bool isForegroundServiceRunning = false;
  String brand = 'google';
  List<SimCardInfo> fakeSims = [
    const SimCardInfo(
      subscriptionId: 1,
      simSlotIndex: 0,
      displayName: 'Primary SIM (Airtel)',
      carrierName: 'Airtel',
    ),
    const SimCardInfo(
      subscriptionId: 2,
      simSlotIndex: 1,
      displayName: 'Secondary SIM (Jio)',
      carrierName: 'Jio',
    ),
  ];

  Duration autoOffhookDelay;
  Duration autoCallDuration;
  bool shouldSimulateTimeout;

  FakeNativeDialer({
    this.autoOffhookDelay = const Duration(milliseconds: 600),
    this.autoCallDuration = const Duration(seconds: 4),
    this.shouldSimulateTimeout = false,
  });

  @override
  Stream<CallStateEvent> get callStateStream => _controller.stream;

  void emitEvent(CallStateEvent event) {
    if (!_controller.isClosed) {
      _controller.add(event);
    }
  }

  @override
  Future<bool> placeCall(String number, {int? simSubscriptionId}) async {
    if (shouldSimulateTimeout) {
      // Simulate 15s failure
      Future.delayed(const Duration(milliseconds: 100), () {
        emitEvent(const CallDidNotStartEvent(reason: 'Fake: Call did not start within 15 seconds'));
      });
      return true;
    }

    // Normal simulated call flow:
    // 1. Offhook event after autoOffhookDelay
    final startMs = DateTime.now().millisecondsSinceEpoch;
    Future.delayed(autoOffhookDelay, () {
      emitEvent(CallStartedEvent(timestamp: startMs));

      // 2. Idle event after autoCallDuration
      Future.delayed(autoCallDuration, () {
        final endMs = DateTime.now().millisecondsSinceEpoch;
        final dur = ((endMs - startMs) / 1000).round();
        emitEvent(CallEndedEvent(
          startedAt: startMs,
          endedAt: endMs,
          durationSeconds: dur > 0 ? dur : 1,
        ));
      });
    });

    return true;
  }

  @override
  Future<bool> openDialer(String number) async => true;

  @override
  Future<List<SimCardInfo>> getSimCards() async => fakeSims;

  @override
  Future<void> startForegroundService({String? title, String? content}) async {
    isForegroundServiceRunning = true;
  }

  @override
  Future<void> stopForegroundService() async {
    isForegroundServiceRunning = false;
  }

  @override
  Future<bool> bringToFront({String? title, String? message}) async => true;

  @override
  Future<void> openBatterySettings() async {}

  @override
  Future<void> openExactAlarmSettings() async {}

  @override
  Future<String> getDeviceBrand() async => brand;

  @override
  void dispose() {
    _controller.close();
  }
}
