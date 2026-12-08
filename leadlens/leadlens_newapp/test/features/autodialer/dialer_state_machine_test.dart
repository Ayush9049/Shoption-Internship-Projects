import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/autodialer_api_models.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/lead_item.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/state_machine/dialer_clock.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/state_machine/dialer_event.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/state_machine/dialer_state.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/state_machine/dialer_state_machine.dart';

void main() {
  late FakeDialerClock clock;
  late AutodialerConfigDetail testConfig;
  late AutodialerPermissions testPermissions;
  late DialerStateMachine sm;

  final sampleLead = LeadItem(
    id: 101,
    campaignId: 1,
    firstName: 'Jane',
    lastName: 'Doe',
    phone: '+15551234567',
    status: 'pending',
    attemptCount: 1,
  );

  final sampleReservation = LeadReservationDto(
    reservationId: 'res_123',
    expiresAt: DateTime.utc(2026, 10, 14, 11, 0, 0),
  );

  SessionCreateResponse buildSessionResponse({
    int sessionId = 1,
    int campaignId = 1,
    String status = 'running',
    DateTime? callingStartsAt,
    DateTime? expiresAt,
    AutodialerConfigDetail? config,
    AutodialerPermissions? permissions,
  }) {
    final now = clock.now();
    return SessionCreateResponse(
      sessionId: sessionId,
      campaignId: campaignId,
      status: status,
      startedAt: now,
      expiresAt: expiresAt ?? now.add(const Duration(hours: 1)),
      callingStartsAt: callingStartsAt,
      effectiveConfig: config ?? testConfig,
      permissions: permissions ?? testPermissions,
    );
  }

  setUp(() {
    clock = FakeDialerClock(DateTime.utc(2026, 10, 14, 10, 0, 0));
    testConfig = const AutodialerConfigDetail(
      callGapSeconds: 5,
      sessionDurationMinutes: 60,
      autoAdvance: true,
      maxRetries: 3,
      retryGapMinutes: 15,
      maxPausesPerDay: 5,
      earlyStartMinutes: 10,
      timezone: 'UTC',
    );
    testPermissions = const AutodialerPermissions(
      canStart: true,
      canPause: true,
      canResume: true,
      canStop: true,
    );
    sm = DialerStateMachine(clock: clock);
  });

  group('DialerStateMachine Transitions', () {
    test('initial state is DialerIdleState', () {
      expect(sm.state, isA<DialerIdleState>());
    });

    test('SessionStartedEvent enters readyCountdown if early start buffer', () {
      final now = clock.now();
      final startsAt = now.add(const Duration(minutes: 5));

      sm.transition(SessionStartedEvent(
        response: buildSessionResponse(
          status: 'ready',
          callingStartsAt: startsAt,
        ),
      ));

      expect(sm.state, isA<DialerReadyCountdownState>());
      final ready = sm.state as DialerReadyCountdownState;
      expect(ready.secondsRemaining, 300);

      // Countdown tick to 0 enters fetchingLead
      for (int i = 0; i < 300; i++) {
        sm.transition(const ReadyCountdownTickEvent());
      }
      expect(sm.state, isA<DialerFetchingLeadState>());
    });

    test('SessionStartedEvent enters fetchingLead immediately if calling_starts_at is now or past', () {
      sm.transition(SessionStartedEvent(
        response: buildSessionResponse(callingStartsAt: clock.now()),
      ));

      expect(sm.state, isA<DialerFetchingLeadState>());
    });

    test('NextLeadReceived with autoAdvance=true enters Preview then auto dials on tick', () {
      sm.transition(SessionStartedEvent(
        response: buildSessionResponse(),
      ));

      sm.transition(NextLeadReceivedEvent(
        response: NextLeadResponse(
          hasLead: true,
          lead: sampleLead,
          reservation: sampleReservation,
        ),
      ));

      expect(sm.state, isA<DialerPreviewState>());
      final preview = sm.state as DialerPreviewState;
      expect(preview.countdownSeconds, 30);

      // Tick down 30 seconds
      for (int i = 0; i < 30; i++) {
        sm.transition(const PreviewTickEvent());
      }
      expect(sm.state, isA<DialerDialingState>());
    });

    test('NextLeadReceived with autoAdvance=false enters Preview with null countdown and requires manual call', () {
      final manualConfig = AutodialerConfigDetail(
        callGapSeconds: testConfig.callGapSeconds,
        sessionDurationMinutes: testConfig.sessionDurationMinutes,
        autoAdvance: false,
        maxRetries: testConfig.maxRetries,
        retryGapMinutes: testConfig.retryGapMinutes,
        maxPausesPerDay: testConfig.maxPausesPerDay,
        earlyStartMinutes: testConfig.earlyStartMinutes,
        timezone: testConfig.timezone,
      );

      sm.transition(SessionStartedEvent(
        response: buildSessionResponse(config: manualConfig),
      ));

      sm.transition(NextLeadReceivedEvent(
        response: NextLeadResponse(
          hasLead: true,
          lead: sampleLead,
          reservation: sampleReservation,
        ),
      ));

      expect(sm.state, isA<DialerPreviewState>());
      final preview = sm.state as DialerPreviewState;
      expect(preview.countdownSeconds, isNull);

      // Tick does not auto dial
      sm.transition(const PreviewTickEvent());
      expect(sm.state, isA<DialerPreviewState>());

      // Manual call triggers dialing
      sm.transition(const ManualCallTriggeredEvent());
      expect(sm.state, isA<DialerDialingState>());
    });

    test('call telephony flow: callStarted enters inCall, callEnded enters outcomeAndGap', () {
      sm.transition(SessionStartedEvent(
        response: buildSessionResponse(),
      ));
      sm.transition(NextLeadReceivedEvent(
        response: NextLeadResponse(hasLead: true, lead: sampleLead, reservation: sampleReservation),
      ));
      for (int i = 0; i < 30; i++) {
        sm.transition(const PreviewTickEvent());
      }

      final start = clock.now();
      sm.transition(CallStartedTelephonyEvent(timestamp: start));
      expect(sm.state, isA<DialerInCallState>());
      expect(sm.callsMade, 1);

      clock.advance(const Duration(seconds: 40));
      final end = clock.now();
      sm.transition(CallEndedTelephonyEvent(startedAt: start, endedAt: end, durationSeconds: 40));

      expect(sm.state, isA<DialerOutcomeAndGapState>());
      final og = sm.state as DialerOutcomeAndGapState;
      expect(og.gapSecondsRemaining, 5); // 5s gap
      expect(og.callResult.durationSeconds, 40);
      expect(og.outcomeSaved, isFalse);
      expect(og.gapFinished, isFalse);
      expect(sm.connectedCalls, 1);
    });

    test('gap counts down from call end: next lead requested ONLY when outcome saved AND gap over', () {
      sm.transition(SessionStartedEvent(
        response: buildSessionResponse(), // gap = 5s
      ));
      sm.transition(NextLeadReceivedEvent(
        response: NextLeadResponse(hasLead: true, lead: sampleLead, reservation: sampleReservation),
      ));
      for (int i = 0; i < 30; i++) {
        sm.transition(const PreviewTickEvent());
      }
      sm.transition(CallStartedTelephonyEvent(timestamp: clock.now()));
      sm.transition(CallEndedTelephonyEvent(
        startedAt: clock.now(),
        endedAt: clock.now().add(const Duration(seconds: 30)),
        durationSeconds: 30,
      ));

      // 1. Save outcome first while 3s gap remaining
      sm.transition(const GapCountdownTickEvent());
      sm.transition(const GapCountdownTickEvent()); // 3s remaining
      sm.transition(OutcomeSaveSuccessEvent(
        response: const CallLogResponse(
          callLogId: 1,
          leadStatusUpdatedTo: 'completed',
          nextAction: CallLogNextAction(waitSeconds: 5),
        ),
      ));

      var og = sm.state as DialerOutcomeAndGapState;
      expect(og.outcomeSaved, isTrue);
      expect(og.gapFinished, isFalse);
      // Still in OutcomeAndGap because gap is not over!
      expect(sm.state, isA<DialerOutcomeAndGapState>());

      // Tick gap to 0
      sm.transition(const GapCountdownTickEvent());
      sm.transition(const GapCountdownTickEvent());
      sm.transition(const GapCountdownTickEvent());
      // Now gap is finished AND outcome saved -> auto transitions to fetchingLead
      expect(sm.state, isA<DialerFetchingLeadState>());
    });

    test('gap finishes first, waits for agent outcome before fetching lead', () {
      sm.transition(SessionStartedEvent(
        response: buildSessionResponse(),
      ));
      sm.transition(NextLeadReceivedEvent(
        response: NextLeadResponse(hasLead: true, lead: sampleLead, reservation: sampleReservation),
      ));
      for (int i = 0; i < 30; i++) {
        sm.transition(const PreviewTickEvent());
      }
      sm.transition(CallStartedTelephonyEvent(timestamp: clock.now()));
      sm.transition(CallEndedTelephonyEvent(
        startedAt: clock.now(),
        endedAt: clock.now(),
        durationSeconds: 0,
      ));

      // Gap ticks 5 times to 0
      for (int i = 0; i < 5; i++) {
        sm.transition(const GapCountdownTickEvent());
      }
      var og = sm.state as DialerOutcomeAndGapState;
      expect(og.gapFinished, isTrue);
      expect(og.outcomeSaved, isFalse);
      // Still waiting for outcome!
      expect(sm.state, isA<DialerOutcomeAndGapState>());

      // Agent submits outcome -> transitions to fetchingLead
      sm.transition(OutcomeSaveSuccessEvent(
        response: const CallLogResponse(
          callLogId: 2,
          leadStatusUpdatedTo: 'not_connected',
          nextAction: CallLogNextAction(waitSeconds: 5),
        ),
      ));
      expect(sm.state, isA<DialerFetchingLeadState>());
    });

    test('IN_CALL_GAP response enters waitingCallGap and retries after wait_seconds', () {
      sm.transition(SessionStartedEvent(
        response: buildSessionResponse(),
      ));

      sm.transition(const NextLeadReceivedEvent(
        response: NextLeadResponse(
          hasLead: false,
          reason: 'IN_CALL_GAP',
          waitSeconds: 4,
        ),
      ));

      expect(sm.state, isA<DialerWaitingCallGapState>());
      final gapWait = sm.state as DialerWaitingCallGapState;
      expect(gapWait.secondsRemaining, 4);

      // Tick 4 times
      for (int i = 0; i < 4; i++) {
        sm.transition(const GapCountdownTickEvent());
      }
      expect(sm.state, isA<DialerFetchingLeadState>());
    });

    test('Stop during a call is "stop after this call": asks reason immediately, applies stop after call log', () {
      sm.transition(SessionStartedEvent(
        response: buildSessionResponse(),
      ));
      sm.transition(NextLeadReceivedEvent(
        response: NextLeadResponse(hasLead: true, lead: sampleLead, reservation: sampleReservation),
      ));
      for (int i = 0; i < 30; i++) {
        sm.transition(const PreviewTickEvent());
      }
      sm.transition(CallStartedTelephonyEvent(timestamp: clock.now()));

      // Agent requests Stop during active call
      sm.transition(const StopRequestedEvent(reason: 'Lunch break'));
      expect(sm.state, isA<DialerInCallState>());
      final inCall = sm.state as DialerInCallState;
      expect(inCall.pendingStopReason, 'Lunch break');

      // Call ends -> outcomeAndGap retains pendingStopReason
      sm.transition(CallEndedTelephonyEvent(
        startedAt: clock.now(),
        endedAt: clock.now(),
        durationSeconds: 15,
      ));
      expect(sm.state, isA<DialerOutcomeAndGapState>());
      final og = sm.state as DialerOutcomeAndGapState;
      expect(og.pendingStopReason, 'Lunch break');

      // When outcome is saved and gap finishes, transitions to finished state
      for (int i = 0; i < 5; i++) {
        sm.transition(const GapCountdownTickEvent());
      }
      sm.transition(OutcomeSaveSuccessEvent(
        response: const CallLogResponse(
          callLogId: 3,
          leadStatusUpdatedTo: 'completed',
          nextAction: CallLogNextAction(waitSeconds: 5),
        ),
      ));

      expect(sm.state, isA<DialerFinishedState>());
      final finished = sm.state as DialerFinishedState;
      expect(finished.reason, 'USER_STOPPED');
      expect(finished.message, contains('Lunch break'));
    });

    test('Never start call from background: marks readyToDialOnForeground and dials on foreground return', () {
      sm.transition(SessionStartedEvent(
        response: buildSessionResponse(),
      ));
      sm.transition(NextLeadReceivedEvent(
        response: NextLeadResponse(hasLead: true, lead: sampleLead, reservation: sampleReservation),
      ));

      // App backgrounded
      sm.transition(const AppLifecycleChangedEvent(isInForeground: false));
      // Preview expires while in background
      for (int i = 0; i < 30; i++) {
        sm.transition(const PreviewTickEvent());
      }

      // Does NOT enter dialing; stays in Preview with readyToDialOnForeground
      expect(sm.state, isA<DialerPreviewState>());
      final preview = sm.state as DialerPreviewState;
      expect(preview.readyToDialOnForeground, isTrue);

      // App comes back to foreground -> triggers immediate Dialing
      sm.transition(const AppLifecycleChangedEvent(isInForeground: true));
      expect(sm.state, isA<DialerDialingState>());
    });

    test('Terminal backend reasons: NO_PENDING_LEADS, WINDOW_CLOSED, CampaignTerminated', () {
      sm.transition(SessionStartedEvent(
        response: buildSessionResponse(),
      ));

      sm.transition(const NextLeadReceivedEvent(
        response: NextLeadResponse(
          hasLead: false,
          reason: 'NO_PENDING_LEADS',
          message: 'All leads called',
        ),
      ));
      expect(sm.state, isA<DialerFinishedState>());
      expect((sm.state as DialerFinishedState).reason, 'NO_PENDING_LEADS');

      // Campaign deleted
      sm.transition(const CampaignTerminatedEvent(reason: 'Admin deleted campaign'));
      expect(sm.state, isA<DialerFinishedState>());
      expect((sm.state as DialerFinishedState).reason, 'TERMINATED');
    });

    test('RETRY_LEADS_NOT_YET_READY countdown and re-check', () {
      sm.transition(SessionStartedEvent(
        response: buildSessionResponse(),
      ));

      sm.transition(const NextLeadReceivedEvent(
        response: NextLeadResponse(
          hasLead: false,
          reason: 'RETRY_LEADS_NOT_YET_READY',
          waitSeconds: 60,
        ),
      ));

      expect(sm.state, isA<DialerWaitingRetryLeadsState>());
      for (int i = 0; i < 60; i++) {
        sm.transition(const RetryLeadsCountdownTickEvent());
      }
      expect(sm.state, isA<DialerFetchingLeadState>());
    });
  });
}
