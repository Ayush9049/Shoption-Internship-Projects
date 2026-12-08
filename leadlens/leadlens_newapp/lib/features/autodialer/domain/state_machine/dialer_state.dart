import '../models/autodialer_api_models.dart';
import '../models/lead_item.dart';

/// Captured result of a call attempt between OFFHOOK and IDLE.
class CallAttemptResult {
  final DateTime? callStartedAt;
  final DateTime? callEndedAt;
  final int durationSeconds;
  final String durationSource;
  final bool didNotStart;
  final String? failureReason;

  const CallAttemptResult({
    this.callStartedAt,
    this.callEndedAt,
    this.durationSeconds = 0,
    this.durationSource = 'app_timer',
    this.didNotStart = false,
    this.failureReason,
  });
}

/// Statistics summary when a session finishes.
class DialerSessionSummary {
  final int callsMade;
  final int connected;
  final int notConnected;
  final int remainingLeads;
  final int durationMinutes;

  const DialerSessionSummary({
    this.callsMade = 0,
    this.connected = 0,
    this.notConnected = 0,
    this.remainingLeads = 0,
    this.durationMinutes = 0,
  });
}

/// Base sealed class representing all pure states of the Autodialer.
sealed class DialerState {
  const DialerState();
}

/// 1. Idle state before dialing has started
class DialerIdleState extends DialerState {
  final AutodialerMeResponse? meResponse;
  const DialerIdleState({this.meResponse});
}

/// 2. Blocked state due to subscription/feature inactivity
class DialerBlockedState extends DialerState {
  final String code;
  final String message;
  const DialerBlockedState({required this.code, required this.message});
}

/// 3. Started early in the buffer before the calling window opens
class DialerReadyCountdownState extends DialerState {
  final int sessionId;
  final int secondsRemaining;
  final DateTime callingStartsAt;
  final AutodialerConfigDetail config;
  final AutodialerPermissions permissions;

  const DialerReadyCountdownState({
    required this.sessionId,
    required this.secondsRemaining,
    required this.callingStartsAt,
    required this.config,
    required this.permissions,
  });

  DialerReadyCountdownState copyWith({int? secondsRemaining}) {
    return DialerReadyCountdownState(
      sessionId: sessionId,
      secondsRemaining: secondsRemaining ?? this.secondsRemaining,
      callingStartsAt: callingStartsAt,
      config: config,
      permissions: permissions,
    );
  }
}

/// 4. Fetching next lead from server
class DialerFetchingLeadState extends DialerState {
  final int sessionId;
  final AutodialerConfigDetail config;
  final AutodialerPermissions permissions;
  final bool isBackgrounded;

  const DialerFetchingLeadState({
    required this.sessionId,
    required this.config,
    required this.permissions,
    this.isBackgrounded = false,
  });
}

/// 5. Waiting for retry leads (RETRY_LEADS_NOT_YET_READY)
class DialerWaitingRetryLeadsState extends DialerState {
  final int sessionId;
  final int secondsRemaining;
  final String message;
  final AutodialerConfigDetail config;
  final AutodialerPermissions permissions;

  const DialerWaitingRetryLeadsState({
    required this.sessionId,
    required this.secondsRemaining,
    required this.message,
    required this.config,
    required this.permissions,
  });

  DialerWaitingRetryLeadsState copyWith({int? secondsRemaining}) {
    return DialerWaitingRetryLeadsState(
      sessionId: sessionId,
      secondsRemaining: secondsRemaining ?? this.secondsRemaining,
      message: message,
      config: config,
      permissions: permissions,
    );
  }
}

/// 6. Waiting because next-lead returned IN_CALL_GAP
class DialerWaitingCallGapState extends DialerState {
  final int sessionId;
  final int secondsRemaining;
  final AutodialerConfigDetail config;
  final AutodialerPermissions permissions;

  const DialerWaitingCallGapState({
    required this.sessionId,
    required this.secondsRemaining,
    required this.config,
    required this.permissions,
  });

  DialerWaitingCallGapState copyWith({int? secondsRemaining}) {
    return DialerWaitingCallGapState(
      sessionId: sessionId,
      secondsRemaining: secondsRemaining ?? this.secondsRemaining,
      config: config,
      permissions: permissions,
    );
  }
}

/// 7. Waiting with visible "Saving your last call" because previous outcome is persisting
class DialerSavingPreviousCallState extends DialerState {
  final int sessionId;
  final AutodialerConfigDetail config;
  final AutodialerPermissions permissions;

  const DialerSavingPreviousCallState({
    required this.sessionId,
    required this.config,
    required this.permissions,
  });
}

/// 8. Preview state (lead displayed before placing call)
class DialerPreviewState extends DialerState {
  final int sessionId;
  final LeadItem lead;
  final LeadReservationDto reservation;
  final int? countdownSeconds;
  final int totalCountdownSeconds;
  final AutodialerConfigDetail config;
  final AutodialerPermissions permissions;
  final bool isBackgrounded;
  final bool readyToDialOnForeground;

  const DialerPreviewState({
    required this.sessionId,
    required this.lead,
    required this.reservation,
    this.countdownSeconds,
    this.totalCountdownSeconds = 30,
    required this.config,
    required this.permissions,
    this.isBackgrounded = false,
    this.readyToDialOnForeground = false,
  });

  DialerPreviewState copyWith({
    int? countdownSeconds,
    int? totalCountdownSeconds,
    bool? isBackgrounded,
    bool? readyToDialOnForeground,
  }) {
    return DialerPreviewState(
      sessionId: sessionId,
      lead: lead,
      reservation: reservation,
      countdownSeconds: countdownSeconds ?? this.countdownSeconds,
      totalCountdownSeconds: totalCountdownSeconds ?? this.totalCountdownSeconds,
      config: config,
      permissions: permissions,
      isBackgrounded: isBackgrounded ?? this.isBackgrounded,
      readyToDialOnForeground: readyToDialOnForeground ?? this.readyToDialOnForeground,
    );
  }
}

/// 9. Dialing state (call placed via ACTION_CALL, awaiting OFFHOOK)
class DialerDialingState extends DialerState {
  final int sessionId;
  final LeadItem lead;
  final LeadReservationDto reservation;
  final DateTime dialStartedAt;
  final AutodialerConfigDetail config;
  final AutodialerPermissions permissions;
  final String? pendingStopReason;

  const DialerDialingState({
    required this.sessionId,
    required this.lead,
    required this.reservation,
    required this.dialStartedAt,
    required this.config,
    required this.permissions,
    this.pendingStopReason,
  });

  DialerDialingState copyWith({String? pendingStopReason}) {
    return DialerDialingState(
      sessionId: sessionId,
      lead: lead,
      reservation: reservation,
      dialStartedAt: dialStartedAt,
      config: config,
      permissions: permissions,
      pendingStopReason: pendingStopReason ?? this.pendingStopReason,
    );
  }
}

/// 10. In-call state (call is OFFHOOK, agent is speaking)
class DialerInCallState extends DialerState {
  final int sessionId;
  final LeadItem lead;
  final LeadReservationDto reservation;
  final DateTime callStartedAt;
  final int elapsedSeconds;
  final AutodialerConfigDetail config;
  final AutodialerPermissions permissions;
  final String? pendingStopReason;

  const DialerInCallState({
    required this.sessionId,
    required this.lead,
    required this.reservation,
    required this.callStartedAt,
    required this.elapsedSeconds,
    required this.config,
    required this.permissions,
    this.pendingStopReason,
  });

  DialerInCallState copyWith({
    int? elapsedSeconds,
    String? pendingStopReason,
  }) {
    return DialerInCallState(
      sessionId: sessionId,
      lead: lead,
      reservation: reservation,
      callStartedAt: callStartedAt,
      elapsedSeconds: elapsedSeconds ?? this.elapsedSeconds,
      config: config,
      permissions: permissions,
      pendingStopReason: pendingStopReason ?? this.pendingStopReason,
    );
  }
}

/// 11. Outcome & Gap state (call ended; gap counts down while agent logs outcome)
class DialerOutcomeAndGapState extends DialerState {
  final int sessionId;
  final LeadItem lead;
  final LeadReservationDto reservation;
  final CallAttemptResult callResult;
  final int gapSecondsRemaining;
  final bool outcomeSaved;
  final bool isSaving;
  final bool gapFinished;
  final AutodialerConfigDetail config;
  final AutodialerPermissions permissions;
  final String? pendingStopReason;
  final String? saveErrorMessage;

  const DialerOutcomeAndGapState({
    required this.sessionId,
    required this.lead,
    required this.reservation,
    required this.callResult,
    required this.gapSecondsRemaining,
    required this.outcomeSaved,
    required this.isSaving,
    required this.gapFinished,
    required this.config,
    required this.permissions,
    this.pendingStopReason,
    this.saveErrorMessage,
  });

  DialerOutcomeAndGapState copyWith({
    int? gapSecondsRemaining,
    bool? outcomeSaved,
    bool? isSaving,
    bool? gapFinished,
    String? pendingStopReason,
    String? saveErrorMessage,
  }) {
    return DialerOutcomeAndGapState(
      sessionId: sessionId,
      lead: lead,
      reservation: reservation,
      callResult: callResult,
      gapSecondsRemaining: gapSecondsRemaining ?? this.gapSecondsRemaining,
      outcomeSaved: outcomeSaved ?? this.outcomeSaved,
      isSaving: isSaving ?? this.isSaving,
      gapFinished: gapFinished ?? this.gapFinished,
      config: config,
      permissions: permissions,
      pendingStopReason: pendingStopReason ?? this.pendingStopReason,
      saveErrorMessage: saveErrorMessage ?? this.saveErrorMessage,
    );
  }
}

/// 12. Paused state
class DialerPausedState extends DialerState {
  final int sessionId;
  final String reason;
  final String? notes;
  final DateTime pausedAt;
  final int pauseDurationSeconds;
  final AutodialerConfigDetail config;
  final AutodialerPermissions permissions;

  const DialerPausedState({
    required this.sessionId,
    required this.reason,
    this.notes,
    required this.pausedAt,
    this.pauseDurationSeconds = 0,
    required this.config,
    required this.permissions,
  });

  DialerPausedState copyWith({int? pauseDurationSeconds}) {
    return DialerPausedState(
      sessionId: sessionId,
      reason: reason,
      notes: notes,
      pausedAt: pausedAt,
      pauseDurationSeconds: pauseDurationSeconds ?? this.pauseDurationSeconds,
      config: config,
      permissions: permissions,
    );
  }
}

/// 13. Terminal finished state
class DialerFinishedState extends DialerState {
  final String reason;
  final String message;
  final DialerSessionSummary summary;

  const DialerFinishedState({
    required this.reason,
    required this.message,
    required this.summary,
  });
}
