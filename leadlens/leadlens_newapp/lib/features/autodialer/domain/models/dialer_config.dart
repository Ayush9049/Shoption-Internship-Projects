/// LeadLens Enterprise — Dialer Configuration Model
///
/// Encapsulates campaign-level autodialer execution parameters.
class DialerConfig {
  final int id;
  final int campaignId;
  final String dialerMode;
  final int callGapSeconds;
  final int? maxPausesPerDay;
  final bool pauseReasonRequired;
  final List<String> pauseReasons;
  final int retryAttempts;
  final int retryDelaySeconds;

  const DialerConfig({
    required this.id,
    required this.campaignId,
    required this.dialerMode,
    required this.callGapSeconds,
    this.maxPausesPerDay,
    required this.pauseReasonRequired,
    required this.pauseReasons,
    required this.retryAttempts,
    required this.retryDelaySeconds,
  });

  factory DialerConfig.fromJson(Map<String, dynamic> json) {
    return DialerConfig(
      id: json['id'] is int ? json['id'] as int : int.tryParse(json['id']?.toString() ?? '') ?? 0,
      campaignId: json['campaign_id'] is int
          ? json['campaign_id'] as int
          : int.tryParse(json['campaign_id']?.toString() ?? '') ?? 0,
      dialerMode: json['dialer_mode']?.toString() ?? 'preview',
      callGapSeconds: json['call_gap_seconds'] is int
          ? json['call_gap_seconds'] as int
          : int.tryParse(json['call_gap_seconds']?.toString() ?? '') ?? 0,
      maxPausesPerDay: json['max_pauses_per_day'] is int
          ? json['max_pauses_per_day'] as int
          : int.tryParse(json['max_pauses_per_day']?.toString() ?? ''),
      pauseReasonRequired: json['pause_reason_required'] == true,
      pauseReasons: json['pause_reasons'] is List
          ? (json['pause_reasons'] as List).map((e) => e.toString()).toList()
          : const [],
      retryAttempts: json['retry_attempts'] is int
          ? json['retry_attempts'] as int
          : int.tryParse(json['retry_attempts']?.toString() ?? '') ?? 0,
      retryDelaySeconds: json['retry_delay_seconds'] is int
          ? json['retry_delay_seconds'] as int
          : int.tryParse(json['retry_delay_seconds']?.toString() ?? '') ?? 0,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'campaign_id': campaignId,
        'dialer_mode': dialerMode,
        'call_gap_seconds': callGapSeconds,
        'max_pauses_per_day': maxPausesPerDay,
        'pause_reason_required': pauseReasonRequired,
        'pause_reasons': pauseReasons,
        'retry_attempts': retryAttempts,
        'retry_delay_seconds': retryDelaySeconds,
      };
}
