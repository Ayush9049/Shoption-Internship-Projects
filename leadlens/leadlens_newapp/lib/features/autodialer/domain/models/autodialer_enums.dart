/// Domain Enums matching LeadLens backend schemas directly.
library;

enum CallCategory {
  connected('connected', 'Connected (Spoke with customer)'),
  notConnected('not_connected', 'Not Connected'),
  invalid('invalid', 'Number is Invalid');

  final String value;
  final String label;
  const CallCategory(this.value, this.label);

  static CallCategory fromString(String? val) {
    return CallCategory.values.firstWhere(
      (e) => e.value == val,
      orElse: () => CallCategory.notConnected,
    );
  }
}

enum NotConnectedSubReason {
  busy('busy', 'Busy'),
  switchedOff('switched_off', 'Switched Off'),
  notAnswered('not_answered', 'Not Answered'),
  voicemail('voicemail', 'Voicemail'),
  connectedShort('connected_short', 'Connected <10s (Short)');

  final String value;
  final String label;
  const NotConnectedSubReason(this.value, this.label);

  static NotConnectedSubReason? fromString(String? val) {
    if (val == null) return null;
    return NotConnectedSubReason.values.where((e) => e.value == val).firstOrNull;
  }
}

enum InvalidSubReason {
  invalidNumber('invalid_number', 'Invalid Number'),
  wrongNumber('wrong_number', 'Wrong Number'),
  numberDisconnected('number_disconnected', 'Number Disconnected');

  final String value;
  final String label;
  const InvalidSubReason(this.value, this.label);

  static InvalidSubReason? fromString(String? val) {
    if (val == null) return null;
    return InvalidSubReason.values.where((e) => e.value == val).firstOrNull;
  }
}

enum CallDisposition {
  interested('interested', 'Interested'),
  notInterested('not_interested', 'Not Interested'),
  converted('converted', 'Converted'),
  callbackRequested('callback_requested', 'Callback Requested'),
  doNotCall('do_not_call', 'Do Not Call (DNC)'),
  other('other', 'Other');

  final String value;
  final String label;
  const CallDisposition(this.value, this.label);

  static CallDisposition? fromString(String? val) {
    if (val == null) return null;
    return CallDisposition.values.where((e) => e.value == val).firstOrNull;
  }
}

enum SessionStatus {
  ready('ready'),
  running('running'),
  paused('paused'),
  stopped('stopped'),
  completed('completed'),
  expired('expired'),
  terminated('terminated');

  final String value;
  const SessionStatus(this.value);

  static SessionStatus fromString(String? val) {
    return SessionStatus.values.firstWhere(
      (e) => e.value == val?.toLowerCase().trim(),
      orElse: () => SessionStatus.ready,
    );
  }

  bool get isActive => this == SessionStatus.ready || this == SessionStatus.running || this == SessionStatus.paused;
  bool get isTerminal => this == SessionStatus.stopped || this == SessionStatus.completed || this == SessionStatus.expired || this == SessionStatus.terminated;
}
