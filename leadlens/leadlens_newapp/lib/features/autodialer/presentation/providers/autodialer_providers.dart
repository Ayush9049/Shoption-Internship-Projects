import 'dart:async';
import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import '../../../auth/presentation/providers/auth_providers.dart';
import '../../data/datasources/autodialer_remote_data_source.dart';
import '../../data/datasources/offline_queue_storage.dart';
import '../../data/repositories/autodialer_repository.dart';
import '../../domain/models/autodialer_api_models.dart';
import '../../domain/models/autodialer_enums.dart';
import '../../domain/models/campaign.dart';
import '../../domain/services/dialer_notification_service.dart';
import '../../domain/services/native_dialer.dart';
import '../../domain/services/reminder_scheduler.dart';
import '../../domain/state_machine/dialer_clock.dart';
import '../../domain/state_machine/dialer_event.dart';
import '../../domain/state_machine/dialer_state.dart';
import '../../domain/state_machine/dialer_state_machine.dart';
import 'campaign_providers.dart';

// ─── Environment & Mock Flags ────────────────────────────────────────────────
final useMocksProvider = Provider<bool>((ref) {
  if (const bool.fromEnvironment('USE_MOCKS')) return true;
  if (dotenv.isInitialized && dotenv.env['USE_MOCKS'] == 'true') return true;
  return false;
});

// ─── Native Dialer Provider ──────────────────────────────────────────────────
final nativeDialerProvider = Provider<NativeDialer>((ref) {
  final useMocks = ref.watch(useMocksProvider);
  if (useMocks || kIsWeb) {
    return FakeNativeDialer();
  }
  return AndroidNativeDialer();
});

// ─── Remote Data Source Provider ─────────────────────────────────────────────
final autodialerRemoteDataSourceProvider = Provider<AutodialerRemoteDataSource>((ref) {
  final useMocks = ref.watch(useMocksProvider);
  if (useMocks) {
    return MockAutodialerRemoteDataSource();
  }
  final client = ref.watch(apiClientProvider);
  return AutodialerRemoteDataSourceImpl(apiClient: client);
});

// ─── Offline Queue Storage Provider ──────────────────────────────────────────
final offlineQueueStorageProvider = Provider<OfflineQueueStorage>((ref) {
  return SecureOfflineQueueStorage();
});

// ─── Repository Provider ─────────────────────────────────────────────────────
final autodialerRepositoryProvider = Provider<AutodialerRepository>((ref) {
  return AutodialerRepositoryImpl(
    remoteDataSource: ref.watch(autodialerRemoteDataSourceProvider),
    offlineQueueStorage: ref.watch(offlineQueueStorageProvider),
  );
});

// ─── Notification Service Provider ───────────────────────────────────────────
final dialerNotificationServiceProvider = Provider<DialerNotificationService>((ref) {
  final service = DialerNotificationService();
  service.initialize();
  return service;
});

// ─── Pause Reasons Provider ──────────────────────────────────────────────────
final pauseReasonsProvider = FutureProvider.autoDispose<List<PauseReason>>((ref) {
  final repository = ref.watch(autodialerRepositoryProvider);
  return repository.getPauseReasons();
});

// ─── /me Status Provider ─────────────────────────────────────────────────────
final autodialerMeProvider =
    FutureProvider.family<AutodialerMeResponse, int?>((ref, campaignId) async {
  final repository = ref.watch(autodialerRepositoryProvider);
  final me = await repository.getMeStatus(campaignId: campaignId);

  // When /me status is fetched, sync 7-day reminders for campaigns if available
  try {
    final campaignsAsync = ref.read(campaignNotifierProvider);
    campaignsAsync.whenData((campaigns) {
      final reminders = computeCampaignReminders(
        campaigns: campaigns,
        meResponse: me,
        nowTime: DateTime.now(),
      );
      ref.read(dialerNotificationServiceProvider).syncScheduledReminders(reminders);
    });
  } catch (_) {}

  return me;
});

// ─── Active Session State Provider ───────────────────────────────────────────
final activeSessionSyncProvider =
    FutureProvider.family<ActiveSessionSyncResponse, int?>((ref, campaignId) async {
  final repository = ref.watch(autodialerRepositoryProvider);
  return repository.syncActiveSession(campaignId: campaignId);
});

// ─── Dialer State Controller (Riverpod Notifier) ─────────────────────────────
class DialerController extends StateNotifier<DialerState> {
  final AutodialerRepository repository;
  final NativeDialer nativeDialer;
  final DialerNotificationService notificationService;
  final DialerStateMachine _stateMachine;

  StreamSubscription<CallStateEvent>? _telephonySubscription;
  Timer? _tickerTimer;
  Timer? _sessionExpiryTimer;
  Timer? _offlineDrainTimer;
  bool _disposed = false;

  int? _activeCampaignId;
  int? get activeCampaignId => _activeCampaignId;
  int? _selectedSimSubscriptionId;

  DialerController({
    required this.repository,
    required this.nativeDialer,
    required this.notificationService,
    DialerClock? clock,
  })  : _stateMachine = DialerStateMachine(clock: clock),
        super(const DialerIdleState()) {
    _initTelephonyListener();
    _startTicker();
    _startOfflineDrainSchedule();
  }

  void _initTelephonyListener() {
    _telephonySubscription = nativeDialer.callStateStream.listen((event) {
      switch (event) {
        case CallStartedEvent(:final timestamp):
          final dt = DateTime.fromMillisecondsSinceEpoch(timestamp);
          state = _stateMachine.transition(CallStartedTelephonyEvent(timestamp: dt));
          break;

        case CallEndedEvent(:final startedAt, :final endedAt, :final durationSeconds):
          final startDt = DateTime.fromMillisecondsSinceEpoch(startedAt);
          final endDt = DateTime.fromMillisecondsSinceEpoch(endedAt);
          state = _stateMachine.transition(CallEndedTelephonyEvent(
            startedAt: startDt,
            endedAt: endDt,
            durationSeconds: durationSeconds,
          ));
          // If in background, bring to front or post notification
          nativeDialer.bringToFront();
          break;

        case CallDidNotStartEvent(:final reason):
          state = _stateMachine.transition(CallFailedToStartEvent(reason: reason));
          break;
      }
    });
  }

  void _startTicker() {
    _tickerTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      final current = state;
      switch (current) {
        case DialerReadyCountdownState():
          state = _stateMachine.transition(const ReadyCountdownTickEvent());
          if (state is DialerFetchingLeadState) {
            _fetchNextLead(current.sessionId);
          }
          break;

        case DialerPreviewState():
          if (current.countdownSeconds != null) {
            state = _stateMachine.transition(const PreviewTickEvent());
            if (state is DialerDialingState) {
              _placeCallInternal(current.lead.phone);
            }
          }
          break;

        case DialerInCallState():
          state = _stateMachine.transition(const InCallDurationTickEvent());
          break;

        case DialerWaitingCallGapState():
          state = _stateMachine.transition(const GapCountdownTickEvent());
          if (state is DialerFetchingLeadState) {
            _fetchNextLead(current.sessionId);
          }
          break;

        case DialerWaitingRetryLeadsState():
          state = _stateMachine.transition(const RetryLeadsCountdownTickEvent());
          if (state is DialerFetchingLeadState) {
            _fetchNextLead(current.sessionId);
          }
          break;

        case DialerOutcomeAndGapState():
          final wasFinished = current.gapFinished;
          state = _stateMachine.transition(const GapCountdownTickEvent());
          if (!wasFinished && (state is DialerOutcomeAndGapState && (state as DialerOutcomeAndGapState).gapFinished)) {
            // Gap ended while agent is logging outcome
            if (!_stateMachine.isAppInForeground) {
              notificationService.postHeadsUpNotification(
                id: 9901,
                title: 'Next call ready',
                body: 'Tap to dial the next lead',
              );
            }
          }
          if (state is DialerFetchingLeadState) {
            _fetchNextLead(current.sessionId);
          }
          break;

        case DialerPausedState():
          state = _stateMachine.transition(const PauseDurationTickEvent());
          break;

        default:
          break;
      }
    });
  }

  void _startOfflineDrainSchedule() {
    _scheduleNextDrain();
  }

  void _scheduleNextDrain() {
    _offlineDrainTimer = Timer(const Duration(seconds: 30), () async {
      if (_disposed) return;
      try {
        final pending = await repository.getPendingQueueCount();
        if (!_disposed && pending > 0) {
          await repository.drainOfflineQueue();
        }
      } finally {
        if (!_disposed) _scheduleNextDrain();
      }
    });
  }

  /// Sets chosen SIM for dual-SIM devices
  void setSimSubscriptionId(int? id) {
    _selectedSimSubscriptionId = id;
  }

  /// App Lifecycle changes (foreground vs background)
  void handleLifecycleChange(bool isInForeground) {
    state = _stateMachine.transition(AppLifecycleChangedEvent(isInForeground: isInForeground));
    if (state is DialerDialingState && isInForeground) {
      final s = state as DialerDialingState;
      _placeCallInternal(s.lead.phone);
    }
  }

  /// Restore active session on launch / resume
  Future<void> restoreSessionOnLaunch({int? campaignId}) async {
    try {
      final res = await repository.syncActiveSession(campaignId: campaignId);
      if (res.hasActiveSession && res.session != null) {
        state = _stateMachine.transition(SessionRestoredEvent(session: res.session!));
        _activeCampaignId = res.session!.campaignId;
        _startWakeLock();
        nativeDialer.startForegroundService(
          title: 'LeadLens Autodialer',
          content: 'Session #${res.session!.sessionId} in progress',
        );

        if (state is DialerFetchingLeadState) {
          _fetchNextLead(res.session!.sessionId);
        }
      }
    } catch (e) {
      debugPrint('Failed to sync active session on launch: $e');
    }
  }

  /// Initialize campaign context and verify eligibility
  Future<void> initializeForCampaign(Campaign campaign) async {
    _activeCampaignId = campaign.id;
    try {
      final me = await repository.getMeStatus(campaignId: campaign.id);
      state = _stateMachine.transition(InitializeEvent(meResponse: me));

      // Also check if an active session exists for this campaign
      await restoreSessionOnLaunch(campaignId: campaign.id);
    } catch (e) {
      debugPrint('Error initializing dialer: $e');
    }
  }

  /// Start a new dialing session
  Future<void> startSession(int campaignId) async {
    _activeCampaignId = campaignId;
    try {
      final response = await repository.startSession(campaignId);
      state = _stateMachine.transition(SessionStartedEvent(response: response));

      _startWakeLock();
      await nativeDialer.startForegroundService(
        title: response.campaignName ?? 'LeadLens Autodialer',
        content: 'Dialing session active',
      );

      // Session expiration countdown
      final duration = response.expiresAt.difference(DateTime.now());
      _sessionExpiryTimer?.cancel();
      _sessionExpiryTimer = Timer(duration, () {
        state = _stateMachine.transition(const SessionExpiredEvent());
        _stopWakeLock();
        nativeDialer.stopForegroundService();
      });

      if (state is DialerFetchingLeadState) {
        await _fetchNextLead(response.sessionId);
      }
    } catch (e) {
      debugPrint('Failed to start session: $e');
      rethrow;
    }
  }

  Future<void> _fetchNextLead(int sessionId) async {
    try {
      final nextLeadRes = await repository.fetchNextLead(sessionId);
      state = _stateMachine.transition(NextLeadReceivedEvent(response: nextLeadRes));

      if (state is DialerPreviewState) {
        final preview = state as DialerPreviewState;

        // Automatically bring app to front and notify telecaller of the upcoming call
        try {
          final leadName = preview.lead.fullName.isNotEmpty ? preview.lead.fullName : 'Next Lead';
          await nativeDialer.bringToFront(
            title: 'Next Call in 30s: ' + leadName,
            message: 'Calling ' + preview.lead.phone + '. Tap to review lead details.',
          );
          notificationService.postHeadsUpNotification(
            id: 9902,
            title: 'Next Call in 30s: ' + leadName,
            body: 'Calling ' + preview.lead.phone + '. Tap to review lead details.',
          );
        } catch (_) {}

        if (preview.config.autoAdvance && preview.countdownSeconds == null) {
          // Immediately place call if 0s preview
          state = _stateMachine.transition(const ManualCallTriggeredEvent());
          if (state is DialerDialingState) {
            _placeCallInternal(preview.lead.phone);
          }
        }
      }
    } catch (e) {
      debugPrint('Failed to fetch next lead: $e');
    }
  }

  /// Trigger manual call from Preview state
  Future<void> triggerManualCall() async {
    final current = state;
    if (current is DialerPreviewState) {
      state = _stateMachine.transition(const ManualCallTriggeredEvent());
      if (state is DialerDialingState) {
        await _placeCallInternal(current.lead.phone);
      }
    }
  }

  Future<void> _placeCallInternal(String phoneNumber) async {
    await nativeDialer.placeCall(
      phoneNumber,
      simSubscriptionId: _selectedSimSubscriptionId,
    );
  }

  /// Pause current session
  Future<void> pauseSession(String reason, {String? notes}) async {
    final current = state;
    int? sessionId;
    if (current is DialerReadyCountdownState) sessionId = current.sessionId;
    if (current is DialerFetchingLeadState) sessionId = current.sessionId;
    if (current is DialerPreviewState) sessionId = current.sessionId;
    if (current is DialerWaitingCallGapState) sessionId = current.sessionId;
    if (current is DialerWaitingRetryLeadsState) sessionId = current.sessionId;

    if (sessionId != null) {
      try {
        final res = await repository.sendSessionAction(
          sessionId: sessionId,
          action: 'pause',
          reason: reason,
          notes: notes,
        );
        state = _stateMachine.transition(PauseAppliedEvent(response: res));
      } catch (e) {
        state = _stateMachine.transition(PauseRequestedEvent(reason: reason, notes: notes));
      }
    }
  }

  /// Resume paused session
  Future<void> resumeSession() async {
    final current = state;
    if (current is DialerPausedState) {
      try {
        final res = await repository.sendSessionAction(
          sessionId: current.sessionId,
          action: 'resume',
        );
        state = _stateMachine.transition(ResumeAppliedEvent(response: res));
        if (state is DialerFetchingLeadState) {
          await _fetchNextLead(current.sessionId);
        }
      } catch (e) {
        state = _stateMachine.transition(const ResumeRequestedEvent());
        if (state is DialerFetchingLeadState) {
          await _fetchNextLead(current.sessionId);
        }
      }
    }
  }

  /// Stop current session
  Future<void> stopSession(String reason, {String? notes}) async {
    final current = state;
    if (current is DialerInCallState || current is DialerDialingState) {
      // "Stop after this call"
      state = _stateMachine.transition(StopRequestedEvent(reason: reason, notes: notes));
      return;
    }

    int? sessionId;
    if (current is DialerReadyCountdownState) sessionId = current.sessionId;
    if (current is DialerFetchingLeadState) sessionId = current.sessionId;
    if (current is DialerPreviewState) sessionId = current.sessionId;
    if (current is DialerWaitingCallGapState) sessionId = current.sessionId;
    if (current is DialerWaitingRetryLeadsState) sessionId = current.sessionId;
    if (current is DialerPausedState) sessionId = current.sessionId;

    if (sessionId != null) {
      try {
        final res = await repository.sendSessionAction(
          sessionId: sessionId,
          action: 'stop',
          reason: reason,
          notes: notes,
        );
        state = _stateMachine.transition(StopAppliedEvent(response: res));
      } catch (e) {
        state = _stateMachine.transition(StopRequestedEvent(reason: reason, notes: notes));
      } finally {
        _stopWakeLock();
        await nativeDialer.stopForegroundService();
      }
    }
  }

  /// Submit outcome chosen by agent
  Future<void> submitOutcome({
    required CallCategory category,
    String? subReason,
    String? disposition,
    String? notes,
    DateTime? callbackRequestedAt,
  }) async {
    final current = state;
    if (current is! DialerOutcomeAndGapState) {
      debugPrint('[DialerController] submitOutcome ignored: current state is ${state.runtimeType}');
      return;
    }

    state = _stateMachine.transition(const OutcomeSaveStartedEvent());

    final request = CallLogCreateRequest(
      leadId: current.lead.id,
      reservationId: current.reservation.reservationId,
      callCategory: category.value,
      callSubReason: subReason,
      durationSeconds: current.callResult.durationSeconds,
      durationSource: 'app_timer',
      callStartedAt: current.callResult.callStartedAt,
      callEndedAt: current.callResult.callEndedAt,
      disposition: disposition,
      notes: notes,
      callbackRequestedAt: callbackRequestedAt,
    );

    debugPrint('[DialerController] Submitting outcome for lead ${current.lead.id} (${current.lead.phone}) to session ${current.sessionId}: ${jsonEncode(request.toJson())}');

    try {
      final response = await repository.logCallOutcome(
        sessionId: current.sessionId,
        request: request,
      );
      debugPrint('[DialerController] logCallOutcome SUCCESS: callLogId=${response.callLogId}, leadStatusUpdatedTo=${response.leadStatusUpdatedTo}');

      state = _stateMachine.transition(OutcomeSaveSuccessEvent(response: response));

      // Check if session stop was pending
      if (current.pendingStopReason != null) {
        await repository.sendSessionAction(
          sessionId: current.sessionId,
          action: 'stop',
          reason: current.pendingStopReason,
        );
        _stopWakeLock();
        await nativeDialer.stopForegroundService();
      } else if (state is DialerFetchingLeadState) {
        await _fetchNextLead(current.sessionId);
      }
    } catch (e, st) {
      debugPrint('[DialerController] logCallOutcome FAILED: $e\n$st');
      // Offline fallback: outcome is queued in local FIFO storage
      state = _stateMachine.transition(OutcomeSaveFailedEvent(
        errorMessage: 'Connection lost. Call log saved offline and will sync automatically.',
      ));

      // Advance flow if gap finished
      if (current.gapFinished) {
        state = _stateMachine.transition(OutcomeSaveSuccessEvent(
          response: CallLogResponse(
            callLogId: 0,
            leadStatusUpdatedTo: category.value,
            nextAction: CallLogNextAction(waitSeconds: current.config.callGapSeconds),
          ),
        ));
        if (state is DialerFetchingLeadState) {
          await _fetchNextLead(current.sessionId);
        }
      }
      rethrow;
    }
  }

  void _startWakeLock() {
    try {
      WakelockPlus.enable();
    } catch (_) {}
  }

  void _stopWakeLock() {
    try {
      WakelockPlus.disable();
    } catch (_) {}
  }

  @override
  void dispose() {
    _disposed = true;
    _tickerTimer?.cancel();
    _sessionExpiryTimer?.cancel();
    _offlineDrainTimer?.cancel();
    _telephonySubscription?.cancel();
    _stopWakeLock();
    super.dispose();
  }
}

final dialerControllerProvider =
    StateNotifierProvider<DialerController, DialerState>((ref) {
  return DialerController(
    repository: ref.watch(autodialerRepositoryProvider),
    nativeDialer: ref.watch(nativeDialerProvider),
    notificationService: ref.watch(dialerNotificationServiceProvider),
  );
});
