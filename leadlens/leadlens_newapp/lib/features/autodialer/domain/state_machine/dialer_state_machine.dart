import '../models/autodialer_api_models.dart';
import 'dialer_clock.dart';
import 'dialer_event.dart';
import 'dialer_state.dart';

/// Pure, deterministic State Machine governing the LeadLens autodialer lifecycle.
class DialerStateMachine {
  final DialerClock clock;
  DialerState _state;

  int callsMade = 0;
  int connectedCalls = 0;
  int notConnectedCalls = 0;
  bool isAppInForeground = true;

  DialerStateMachine({
    DialerClock? clock,
    DialerState? initialState,
  })  : clock = clock ?? const SystemDialerClock(),
        _state = initialState ?? const DialerIdleState();

  DialerState get state => _state;

  /// Process an incoming [DialerEvent] and return the new [DialerState].
  DialerState transition(DialerEvent event) {
    _state = _handleTransition(_state, event);
    return _state;
  }

  DialerState _handleTransition(DialerState current, DialerEvent event) {
    // ─── Global Events ────────────────────────────────────────────────────────
    if (event is AppLifecycleChangedEvent) {
      isAppInForeground = event.isInForeground;
      if (current is DialerPreviewState) {
        if (isAppInForeground && current.readyToDialOnForeground) {
          // Trigger immediate dialing now that app is back in foreground
          return DialerDialingState(
            sessionId: current.sessionId,
            lead: current.lead,
            reservation: current.reservation,
            dialStartedAt: clock.now(),
            config: current.config,
            permissions: current.permissions,
          );
        }
        return current.copyWith(isBackgrounded: !isAppInForeground);
      }
      return current;
    }

    if (event is CampaignTerminatedEvent) {
      return DialerFinishedState(
        reason: 'TERMINATED',
        message: 'Campaign has been deleted or terminated: ${event.reason}',
        summary: _buildSummary(),
      );
    }

    if (event is SessionExpiredEvent) {
      return DialerFinishedState(
        reason: 'EXPIRED',
        message: 'Your dialing session has reached its configured duration limit and expired.',
        summary: _buildSummary(),
      );
    }

    // ─── State Specific Transitions ───────────────────────────────────────────
    switch (current) {
      case DialerIdleState():
        if (event is InitializeEvent) {
          if (!event.meResponse.eligible) {
            return DialerBlockedState(
              code: event.meResponse.ineligibleCode ?? 'NOT_ELIGIBLE',
              message: event.meResponse.humanIneligibleMessage ?? 'Not eligible for autodialer',
            );
          }
          return DialerIdleState(meResponse: event.meResponse);
        }

        if (event is SessionStartedEvent) {
          final res = event.response;
          if (res.callingStartsAt != null && res.callingStartsAt!.isAfter(clock.now())) {
            final diffSec = res.callingStartsAt!.difference(clock.now()).inSeconds;
            if (diffSec > 0) {
              return DialerReadyCountdownState(
                sessionId: res.sessionId,
                secondsRemaining: diffSec,
                callingStartsAt: res.callingStartsAt!,
                config: res.effectiveConfig,
                permissions: res.permissions,
              );
            }
          }
          return DialerFetchingLeadState(
            sessionId: res.sessionId,
            config: res.effectiveConfig,
            permissions: res.permissions,
            isBackgrounded: !isAppInForeground,
          );
        }

        if (event is SessionRestoredEvent) {
          return _restoreSession(event.session);
        }
        break;

      case DialerBlockedState():
        // Remains blocked until re-initialized with eligible status
        if (event is InitializeEvent && event.meResponse.eligible) {
          return DialerIdleState(meResponse: event.meResponse);
        }
        break;

      case DialerReadyCountdownState():
        if (event is ReadyCountdownTickEvent) {
          final nextSec = current.secondsRemaining - 1;
          if (nextSec <= 0) {
            return DialerFetchingLeadState(
              sessionId: current.sessionId,
              config: current.config,
              permissions: current.permissions,
              isBackgrounded: !isAppInForeground,
            );
          }
          return current.copyWith(secondsRemaining: nextSec);
        }

        if (event is StopRequestedEvent || event is StopAppliedEvent) {
          return DialerFinishedState(
            reason: 'USER_STOPPED',
            message: 'Session stopped by agent.',
            summary: _buildSummary(),
          );
        }
        break;

      case DialerFetchingLeadState():
        if (event is NextLeadReceivedEvent) {
          final res = event.response;
          if (res.hasLead && res.lead != null && res.reservation != null) {
            // Check auto-advance: 30s preview countdown before dialing
            final previewCountdown = current.config.autoAdvance ? 30 : null;
            return DialerPreviewState(
              sessionId: current.sessionId,
              lead: res.lead!,
              reservation: res.reservation!,
              countdownSeconds: previewCountdown,
              totalCountdownSeconds: 30,
              config: current.config,
              permissions: current.permissions,
              isBackgrounded: !isAppInForeground,
            );
          }

          // Terminal or waiting reasons from backend
          switch (res.reason) {
            case 'NO_PENDING_LEADS':
              return DialerFinishedState(
                reason: 'NO_PENDING_LEADS',
                message: res.message ?? 'No pending leads remaining in this campaign.',
                summary: _buildSummary(),
              );

            case 'WINDOW_CLOSED':
              return DialerFinishedState(
                reason: 'WINDOW_CLOSED',
                message: res.message ?? 'The calling window has closed for today.',
                summary: _buildSummary(),
              );

            case 'RETRY_LEADS_NOT_YET_READY':
              final waitSec = res.waitSeconds ?? 60;
              return DialerWaitingRetryLeadsState(
                sessionId: current.sessionId,
                secondsRemaining: waitSec,
                message: res.message ?? 'Waiting for retry leads ($waitSec s)',
                config: current.config,
                permissions: current.permissions,
              );

            case 'IN_CALL_GAP':
              final waitSec = res.waitSeconds ?? current.config.callGapSeconds;
              return DialerWaitingCallGapState(
                sessionId: current.sessionId,
                secondsRemaining: waitSec,
                config: current.config,
                permissions: current.permissions,
              );

            default:
              return DialerFinishedState(
                reason: res.reason ?? 'UNKNOWN',
                message: res.message ?? 'Autodialing complete.',
                summary: _buildSummary(),
              );
          }
        }

        if (event is PauseRequestedEvent || event is PauseAppliedEvent) {
          final reason = event is PauseRequestedEvent ? event.reason : 'Session paused';
          final notes = event is PauseRequestedEvent ? event.notes : null;
          return DialerPausedState(
            sessionId: current.sessionId,
            reason: reason,
            notes: notes,
            pausedAt: clock.now(),
            config: current.config,
            permissions: current.permissions,
          );
        }

        if (event is StopRequestedEvent || event is StopAppliedEvent) {
          return DialerFinishedState(
            reason: 'USER_STOPPED',
            message: 'Session stopped by agent.',
            summary: _buildSummary(),
          );
        }
        break;

      case DialerWaitingRetryLeadsState():
        if (event is RetryLeadsCountdownTickEvent) {
          final next = current.secondsRemaining - 1;
          if (next <= 0) {
            // Re-check next lead
            return DialerFetchingLeadState(
              sessionId: current.sessionId,
              config: current.config,
              permissions: current.permissions,
              isBackgrounded: !isAppInForeground,
            );
          }
          return current.copyWith(secondsRemaining: next);
        }

        if (event is PauseRequestedEvent || event is PauseAppliedEvent) {
          final reason = event is PauseRequestedEvent ? event.reason : 'Session paused';
          return DialerPausedState(
            sessionId: current.sessionId,
            reason: reason,
            pausedAt: clock.now(),
            config: current.config,
            permissions: current.permissions,
          );
        }

        if (event is StopRequestedEvent || event is StopAppliedEvent) {
          return DialerFinishedState(
            reason: 'USER_STOPPED',
            message: 'Session stopped by agent.',
            summary: _buildSummary(),
          );
        }
        break;

      case DialerWaitingCallGapState():
        if (event is GapCountdownTickEvent) {
          final next = current.secondsRemaining - 1;
          if (next <= 0) {
            return DialerFetchingLeadState(
              sessionId: current.sessionId,
              config: current.config,
              permissions: current.permissions,
              isBackgrounded: !isAppInForeground,
            );
          }
          return current.copyWith(secondsRemaining: next);
        }

        if (event is PauseRequestedEvent || event is PauseAppliedEvent) {
          final reason = event is PauseRequestedEvent ? event.reason : 'Session paused';
          return DialerPausedState(
            sessionId: current.sessionId,
            reason: reason,
            pausedAt: clock.now(),
            config: current.config,
            permissions: current.permissions,
          );
        }

        if (event is StopRequestedEvent || event is StopAppliedEvent) {
          return DialerFinishedState(
            reason: 'USER_STOPPED',
            message: 'Session stopped by agent.',
            summary: _buildSummary(),
          );
        }
        break;

      case DialerSavingPreviousCallState():
        if (event is OutcomeSaveSuccessEvent) {
          return DialerFetchingLeadState(
            sessionId: current.sessionId,
            config: current.config,
            permissions: current.permissions,
            isBackgrounded: !isAppInForeground,
          );
        }
        break;

      case DialerPreviewState():
        if (event is PreviewTickEvent) {
          if (current.countdownSeconds != null) {
            final nextSec = current.countdownSeconds! - 1;
            if (nextSec <= 0) {
              // Countdown reached 0.
              // Rule 5: Never start a call from the background!
              if (!isAppInForeground) {
                return current.copyWith(
                  countdownSeconds: 0,
                  readyToDialOnForeground: true,
                );
              }
              // Place call
              return DialerDialingState(
                sessionId: current.sessionId,
                lead: current.lead,
                reservation: current.reservation,
                dialStartedAt: clock.now(),
                config: current.config,
                permissions: current.permissions,
              );
            }
            return current.copyWith(countdownSeconds: nextSec);
          }
        }

        if (event is ManualCallTriggeredEvent) {
          if (!isAppInForeground) {
            return current.copyWith(readyToDialOnForeground: true);
          }
          return DialerDialingState(
            sessionId: current.sessionId,
            lead: current.lead,
            reservation: current.reservation,
            dialStartedAt: clock.now(),
            config: current.config,
            permissions: current.permissions,
          );
        }

        if (event is PauseRequestedEvent || event is PauseAppliedEvent) {
          final reason = event is PauseRequestedEvent ? event.reason : 'Session paused';
          return DialerPausedState(
            sessionId: current.sessionId,
            reason: reason,
            pausedAt: clock.now(),
            config: current.config,
            permissions: current.permissions,
          );
        }

        if (event is StopRequestedEvent || event is StopAppliedEvent) {
          return DialerFinishedState(
            reason: 'USER_STOPPED',
            message: 'Session stopped by agent.',
            summary: _buildSummary(),
          );
        }
        break;

      case DialerDialingState():
        if (event is StopRequestedEvent) {
          // "Stop after this call"
          return current.copyWith(pendingStopReason: event.reason);
        }

        if (event is CallStartedTelephonyEvent) {
          callsMade++;
          return DialerInCallState(
            sessionId: current.sessionId,
            lead: current.lead,
            reservation: current.reservation,
            callStartedAt: event.timestamp,
            elapsedSeconds: 0,
            config: current.config,
            permissions: current.permissions,
            pendingStopReason: current.pendingStopReason,
          );
        }

        if (event is CallFailedToStartEvent) {
          // Offhook did not start within 15 seconds
          callsMade++;
          notConnectedCalls++;
          return DialerOutcomeAndGapState(
            sessionId: current.sessionId,
            lead: current.lead,
            reservation: current.reservation,
            callResult: CallAttemptResult(
              durationSeconds: 0,
              didNotStart: true,
              failureReason: event.reason,
            ),
            gapSecondsRemaining: current.config.callGapSeconds,
            outcomeSaved: false,
            isSaving: false,
            gapFinished: false,
            config: current.config,
            permissions: current.permissions,
            pendingStopReason: current.pendingStopReason,
          );
        }
        break;

      case DialerInCallState():
        if (event is StopRequestedEvent) {
          // "Stop after this call"
          return current.copyWith(pendingStopReason: event.reason);
        }

        if (event is InCallDurationTickEvent) {
          final nextSec = current.elapsedSeconds + 1;
          return current.copyWith(elapsedSeconds: nextSec);
        }

        if (event is CallEndedTelephonyEvent) {
          if (event.durationSeconds > 0) {
            connectedCalls++;
          } else {
            notConnectedCalls++;
          }

          return DialerOutcomeAndGapState(
            sessionId: current.sessionId,
            lead: current.lead,
            reservation: current.reservation,
            callResult: CallAttemptResult(
              callStartedAt: event.startedAt,
              callEndedAt: event.endedAt,
              durationSeconds: event.durationSeconds,
            ),
            gapSecondsRemaining: current.config.callGapSeconds,
            outcomeSaved: false,
            isSaving: false,
            gapFinished: false,
            config: current.config,
            permissions: current.permissions,
            pendingStopReason: current.pendingStopReason,
          );
        }
        break;

      case DialerOutcomeAndGapState():
        if (event is GapCountdownTickEvent) {
          final nextGap = current.gapSecondsRemaining - 1;
          final isFinished = nextGap <= 0;
          final updated = current.copyWith(
            gapSecondsRemaining: nextGap > 0 ? nextGap : 0,
            gapFinished: isFinished,
          );

          // Rule 4: Next lead is requested ONLY when outcome is saved AND gap is over!
          if (updated.outcomeSaved && updated.gapFinished) {
            if (updated.pendingStopReason != null) {
              return DialerFinishedState(
                reason: 'USER_STOPPED',
                message: 'Session stopped: ${updated.pendingStopReason}',
                summary: _buildSummary(),
              );
            }
            return DialerFetchingLeadState(
              sessionId: updated.sessionId,
              config: updated.config,
              permissions: updated.permissions,
              isBackgrounded: !isAppInForeground,
            );
          }
          return updated;
        }

        if (event is OutcomeSaveStartedEvent) {
          return current.copyWith(isSaving: true, saveErrorMessage: null);
        }

        if (event is OutcomeSaveSuccessEvent) {
          final updated = current.copyWith(
            outcomeSaved: true,
            isSaving: false,
          );

          // Check if gap is already over
          if (updated.gapFinished) {
            if (updated.pendingStopReason != null) {
              return DialerFinishedState(
                reason: 'USER_STOPPED',
                message: 'Session stopped: ${updated.pendingStopReason}',
                summary: _buildSummary(),
              );
            }
            return DialerFetchingLeadState(
              sessionId: updated.sessionId,
              config: updated.config,
              permissions: updated.permissions,
              isBackgrounded: !isAppInForeground,
            );
          }
          return updated;
        }

        if (event is OutcomeSaveFailedEvent) {
          return current.copyWith(
            isSaving: false,
            saveErrorMessage: event.errorMessage,
          );
        }

        if (event is StopRequestedEvent) {
          return current.copyWith(pendingStopReason: event.reason);
        }
        break;

      case DialerPausedState():
        if (event is PauseDurationTickEvent) {
          final next = current.pauseDurationSeconds + 1;
          return current.copyWith(pauseDurationSeconds: next);
        }

        if (event is ResumeRequestedEvent || event is ResumeAppliedEvent) {
          return DialerFetchingLeadState(
            sessionId: current.sessionId,
            config: current.config,
            permissions: current.permissions,
            isBackgrounded: !isAppInForeground,
          );
        }

        if (event is StopRequestedEvent || event is StopAppliedEvent) {
          return DialerFinishedState(
            reason: 'USER_STOPPED',
            message: 'Session stopped by agent.',
            summary: _buildSummary(),
          );
        }
        break;

      case DialerFinishedState():
        // Terminal state. Can re-initialize for a new session.
        if (event is InitializeEvent) {
          return DialerIdleState(meResponse: event.meResponse);
        }
        break;
    }

    return current;
  }

  DialerState _restoreSession(ActiveSessionDetail session) {
    callsMade = session.callsMade;
    connectedCalls = session.connectedCalls;
    notConnectedCalls = session.notConnectedCalls;

    if (session.status == 'paused') {
      return DialerPausedState(
        sessionId: session.sessionId,
        reason: 'Restored paused session',
        pausedAt: clock.now(),
        config: session.effectiveConfig,
        permissions: session.permissions,
      );
    }

    // Check if lead was in progress
    final inProgress = session.inProgress;
    if (inProgress?.currentLead != null) {
      // Agent must log this call outcome first!
      return DialerOutcomeAndGapState(
        sessionId: session.sessionId,
        lead: inProgress!.currentLead!,
        reservation: LeadReservationDto(
          reservationId: 'restored_res_${inProgress.currentLead!.id}',
          expiresAt: clock.now().add(const Duration(minutes: 5)),
        ),
        callResult: const CallAttemptResult(durationSeconds: 0),
        gapSecondsRemaining: 0,
        outcomeSaved: false,
        isSaving: false,
        gapFinished: true,
        config: session.effectiveConfig,
        permissions: session.permissions,
      );
    }

    // Check call gap
    if (inProgress?.callGap != null && inProgress!.callGap!.isInGap) {
      return DialerWaitingCallGapState(
        sessionId: session.sessionId,
        secondsRemaining: inProgress.callGap!.waitSeconds,
        config: session.effectiveConfig,
        permissions: session.permissions,
      );
    }

    return DialerFetchingLeadState(
      sessionId: session.sessionId,
      config: session.effectiveConfig,
      permissions: session.permissions,
      isBackgrounded: !isAppInForeground,
    );
  }

  DialerSessionSummary _buildSummary() {
    return DialerSessionSummary(
      callsMade: callsMade,
      connected: connectedCalls,
      notConnected: notConnectedCalls,
    );
  }
}
