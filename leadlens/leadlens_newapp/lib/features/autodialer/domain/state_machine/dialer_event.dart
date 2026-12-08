import '../models/autodialer_api_models.dart';

sealed class DialerEvent {
  const DialerEvent();
}

class InitializeEvent extends DialerEvent {
  final AutodialerMeResponse meResponse;
  const InitializeEvent({required this.meResponse});
}

class SessionStartedEvent extends DialerEvent {
  final SessionCreateResponse response;
  const SessionStartedEvent({required this.response});
}

class SessionRestoredEvent extends DialerEvent {
  final ActiveSessionDetail session;
  const SessionRestoredEvent({required this.session});
}

class NextLeadReceivedEvent extends DialerEvent {
  final NextLeadResponse response;
  const NextLeadReceivedEvent({required this.response});
}

class PreviewTickEvent extends DialerEvent {
  const PreviewTickEvent();
}

class ManualCallTriggeredEvent extends DialerEvent {
  const ManualCallTriggeredEvent();
}

class CallStartedTelephonyEvent extends DialerEvent {
  final DateTime timestamp;
  const CallStartedTelephonyEvent({required this.timestamp});
}

class CallEndedTelephonyEvent extends DialerEvent {
  final DateTime startedAt;
  final DateTime endedAt;
  final int durationSeconds;
  const CallEndedTelephonyEvent({
    required this.startedAt,
    required this.endedAt,
    required this.durationSeconds,
  });
}

class CallFailedToStartEvent extends DialerEvent {
  final String reason;
  const CallFailedToStartEvent({required this.reason});
}

class GapCountdownTickEvent extends DialerEvent {
  const GapCountdownTickEvent();
}

class RetryLeadsCountdownTickEvent extends DialerEvent {
  const RetryLeadsCountdownTickEvent();
}

class ReadyCountdownTickEvent extends DialerEvent {
  const ReadyCountdownTickEvent();
}

class InCallDurationTickEvent extends DialerEvent {
  const InCallDurationTickEvent();
}

class PauseDurationTickEvent extends DialerEvent {
  const PauseDurationTickEvent();
}

class OutcomeSaveStartedEvent extends DialerEvent {
  const OutcomeSaveStartedEvent();
}

class OutcomeSaveSuccessEvent extends DialerEvent {
  final CallLogResponse response;
  const OutcomeSaveSuccessEvent({required this.response});
}

class OutcomeSaveFailedEvent extends DialerEvent {
  final String errorMessage;
  const OutcomeSaveFailedEvent({required this.errorMessage});
}

class PauseRequestedEvent extends DialerEvent {
  final String reason;
  final String? notes;
  const PauseRequestedEvent({required this.reason, this.notes});
}

class PauseAppliedEvent extends DialerEvent {
  final SessionActionResponse response;
  const PauseAppliedEvent({required this.response});
}

class ResumeRequestedEvent extends DialerEvent {
  const ResumeRequestedEvent();
}

class ResumeAppliedEvent extends DialerEvent {
  final SessionActionResponse response;
  const ResumeAppliedEvent({required this.response});
}

class StopRequestedEvent extends DialerEvent {
  final String reason;
  final String? notes;
  const StopRequestedEvent({required this.reason, this.notes});
}

class StopAppliedEvent extends DialerEvent {
  final SessionActionResponse response;
  const StopAppliedEvent({required this.response});
}

class SessionExpiredEvent extends DialerEvent {
  const SessionExpiredEvent();
}

class CampaignTerminatedEvent extends DialerEvent {
  final String reason;
  const CampaignTerminatedEvent({required this.reason});
}

class AppLifecycleChangedEvent extends DialerEvent {
  final bool isInForeground;
  const AppLifecycleChangedEvent({required this.isInForeground});
}
