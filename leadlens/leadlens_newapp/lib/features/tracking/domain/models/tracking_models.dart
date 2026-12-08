import 'package:flutter/material.dart';

import '../../../../core/theme/app_colors.dart';



/// Range presets supported by Mobile Tracking

enum TrackingRangePreset {

  all(key: 'all', label: 'All Time'),

  today(key: 'today', label: 'Today'),

  yesterday(key: 'yesterday', label: 'Yesterday'),

  sevenDays(key: '7d', label: 'Last 7 Days'),

  thirtyDays(key: '30d', label: 'Last 30 Days'),

  custom(key: 'custom', label: 'Custom');



  final String key;

  final String label;



  const TrackingRangePreset({required this.key, required this.label});



  static TrackingRangePreset fromKey(String? key) {

    switch (key?.toLowerCase().trim()) {

      case 'today':

        return TrackingRangePreset.today;

      case 'yesterday':

        return TrackingRangePreset.yesterday;

      case '7d':

        return TrackingRangePreset.sevenDays;

      case '30d':

        return TrackingRangePreset.thirtyDays;

      case 'custom':

        return TrackingRangePreset.custom;

      case 'all':

      default:

        return TrackingRangePreset.all;

    }

  }

}



class TrackingRangeInfo {

  final String preset;

  final String? from;

  final String? to;

  final String timezone;



  const TrackingRangeInfo({

    required this.preset,

    this.from,

    this.to,

    this.timezone = 'Asia/Kolkata',

  });



  factory TrackingRangeInfo.fromJson(Map<String, dynamic> json) {

    return TrackingRangeInfo(

      preset: json['preset']?.toString() ?? 'all',

      from: json['from']?.toString(),

      to: json['to']?.toString(),

      timezone: json['timezone']?.toString() ?? 'Asia/Kolkata',

    );

  }



  Map<String, dynamic> toJson() => {

        'preset': preset,

        if (from != null) 'from': from,

        if (to != null) 'to': to,

        'timezone': timezone,

      };

}



class TrackingTotals {

  final int totalLogs;

  final int incoming;

  final int outgoing;

  final int answered;

  final int missed;

  final int incomingAnswered;

  final int outgoingAnswered;

  final int talkTimeSeconds;



  const TrackingTotals({

    this.totalLogs = 0,

    this.incoming = 0,

    this.outgoing = 0,

    this.answered = 0,

    this.missed = 0,

    this.incomingAnswered = 0,

    this.outgoingAnswered = 0,

    this.talkTimeSeconds = 0,

  });



  factory TrackingTotals.fromJson(Map<String, dynamic> json) {

    return TrackingTotals(

      totalLogs: json['total_logs'] is int ? json['total_logs'] as int : int.tryParse(json['total_logs']?.toString() ?? '') ?? 0,

      incoming: json['incoming'] is int ? json['incoming'] as int : int.tryParse(json['incoming']?.toString() ?? '') ?? 0,

      outgoing: json['outgoing'] is int ? json['outgoing'] as int : int.tryParse(json['outgoing']?.toString() ?? '') ?? 0,

      answered: json['answered'] is int ? json['answered'] as int : int.tryParse(json['answered']?.toString() ?? '') ?? 0,

      missed: json['missed'] is int ? json['missed'] as int : int.tryParse(json['missed']?.toString() ?? '') ?? 0,

      incomingAnswered: json['incoming_answered'] is int

          ? json['incoming_answered'] as int

          : int.tryParse(json['incoming_answered']?.toString() ?? '') ?? 0,

      outgoingAnswered: json['outgoing_answered'] is int

          ? json['outgoing_answered'] as int

          : int.tryParse(json['outgoing_answered']?.toString() ?? '') ?? 0,

      talkTimeSeconds: json['talk_time_seconds'] is int

          ? json['talk_time_seconds'] as int

          : int.tryParse(json['talk_time_seconds']?.toString() ?? '') ?? 0,

    );

  }



  Map<String, dynamic> toJson() => {

        'total_logs': totalLogs,

        'incoming': incoming,

        'outgoing': outgoing,

        'answered': answered,

        'missed': missed,

        'incoming_answered': incomingAnswered,

        'outgoing_answered': outgoingAnswered,

        'talk_time_seconds': talkTimeSeconds,

      };

}



class TrackingCounts {

  final int all;

  final int missed;

  final int unresponded;



  const TrackingCounts({

    this.all = 0,

    this.missed = 0,

    this.unresponded = 0,

  });



  factory TrackingCounts.fromJson(Map<String, dynamic> json) {

    return TrackingCounts(

      all: json['all'] is int ? json['all'] as int : int.tryParse(json['all']?.toString() ?? '') ?? 0,

      missed: json['missed'] is int ? json['missed'] as int : int.tryParse(json['missed']?.toString() ?? '') ?? 0,

      unresponded: json['unresponded'] is int ? json['unresponded'] as int : int.tryParse(json['unresponded']?.toString() ?? '') ?? 0,

    );

  }



  Map<String, dynamic> toJson() => {

        'all': all,

        'missed': missed,

        'unresponded': unresponded,

      };

}



class TrackingWeeklyDay {

  final String date;

  final String weekday;

  final int calls;

  final int talkTimeSeconds;



  const TrackingWeeklyDay({

    required this.date,

    required this.weekday,

    required this.calls,

    required this.talkTimeSeconds,

  });



  factory TrackingWeeklyDay.fromJson(Map<String, dynamic> json) {

    return TrackingWeeklyDay(

      date: json['date']?.toString() ?? '',

      weekday: json['weekday']?.toString() ?? 'sun',

      calls: json['calls'] is int ? json['calls'] as int : int.tryParse(json['calls']?.toString() ?? '') ?? 0,

      talkTimeSeconds: json['talk_time_seconds'] is int

          ? json['talk_time_seconds'] as int

          : int.tryParse(json['talk_time_seconds']?.toString() ?? '') ?? 0,

    );

  }



  Map<String, dynamic> toJson() => {

        'date': date,

        'weekday': weekday,

        'calls': calls,

        'talk_time_seconds': talkTimeSeconds,

      };

}



class TrackingWeeklyTrend {

  final String weekStart;

  final String weekEnd;

  final List<TrackingWeeklyDay> days;



  const TrackingWeeklyTrend({

    required this.weekStart,

    required this.weekEnd,

    required this.days,

  });



  factory TrackingWeeklyTrend.fromJson(Map<String, dynamic> json) {

    final rawDays = json['days'] as List<dynamic>? ?? [];

    return TrackingWeeklyTrend(

      weekStart: json['week_start']?.toString() ?? '',

      weekEnd: json['week_end']?.toString() ?? '',

      days: rawDays

          .whereType<Map<String, dynamic>>()

          .map((d) => TrackingWeeklyDay.fromJson(d))

          .toList(),

    );

  }



  Map<String, dynamic> toJson() => {

        'week_start': weekStart,

        'week_end': weekEnd,

        'days': days.map((d) => d.toJson()).toList(),

      };

}



class TrackingSyncInfo {

  final String? lastCallAt;



  const TrackingSyncInfo({this.lastCallAt});



  factory TrackingSyncInfo.fromJson(Map<String, dynamic> json) {

    return TrackingSyncInfo(

      lastCallAt: json['last_call_at']?.toString(),

    );

  }



  Map<String, dynamic> toJson() => {

        if (lastCallAt != null) 'last_call_at': lastCallAt,

      };

}



class TrackingSummaryResponse {

  final TrackingRangeInfo range;

  final TrackingTotals totals;

  final TrackingCounts counts;

  final TrackingWeeklyTrend weeklyTrend;

  final TrackingSyncInfo sync;

  final String serverTime;



  const TrackingSummaryResponse({

    required this.range,

    required this.totals,

    required this.counts,

    required this.weeklyTrend,

    required this.sync,

    required this.serverTime,

  });



  factory TrackingSummaryResponse.fromJson(Map<String, dynamic> json) {

    return TrackingSummaryResponse(

      range: json['range'] is Map<String, dynamic>

          ? TrackingRangeInfo.fromJson(json['range'] as Map<String, dynamic>)

          : const TrackingRangeInfo(preset: 'all'),

      totals: json['totals'] is Map<String, dynamic>

          ? TrackingTotals.fromJson(json['totals'] as Map<String, dynamic>)

          : const TrackingTotals(),

      counts: json['counts'] is Map<String, dynamic>

          ? TrackingCounts.fromJson(json['counts'] as Map<String, dynamic>)

          : const TrackingCounts(),

      weeklyTrend: json['weekly_trend'] is Map<String, dynamic>

          ? TrackingWeeklyTrend.fromJson(json['weekly_trend'] as Map<String, dynamic>)

          : const TrackingWeeklyTrend(weekStart: '', weekEnd: '', days: []),

      sync: json['sync'] is Map<String, dynamic>

          ? TrackingSyncInfo.fromJson(json['sync'] as Map<String, dynamic>)

          : const TrackingSyncInfo(),

      serverTime: json['server_time']?.toString() ?? '',

    );

  }



  Map<String, dynamic> toJson() => {

        'range': range.toJson(),

        'totals': totals.toJson(),

        'counts': counts.toJson(),

        'weekly_trend': weeklyTrend.toJson(),

        'sync': sync.toJson(),

        'server_time': serverTime,

      };

}



class TrackingCallLogItem {

  final int id;

  final String systemCallId;

  final String phoneNumber;

  final String direction; // 'incoming' | 'outgoing'

  final String status; // 'completed' | 'no_answer' | 'missed' | 'dropped' | 'failed'

  final int durationSeconds;

  final String callTimestamp;

  final String callSource; // 'manual' | 'auto_dialer'

  final String? notConnectedReason;

  final bool hasRecording;

  final String? recordingUrl;

  final String? callTimeSource;

  final bool? responded;

  final String? contactType;

  final String? colleagueName;

  final String? colleagueDesignation;

  final String? phoneType;

  final String? leadName;

  final String? campaignName;



  const TrackingCallLogItem({

    required this.id,

    required this.systemCallId,

    required this.phoneNumber,

    required this.direction,

    required this.status,

    required this.durationSeconds,

    required this.callTimestamp,

    this.callSource = 'manual',

    this.callTimeSource = 'client_naive',

    this.notConnectedReason,

    this.hasRecording = false,

    this.recordingUrl,

    this.responded,

    this.contactType,

    this.colleagueName,

    this.colleagueDesignation,

    this.phoneType,

    this.leadName,

    this.campaignName,

  });



  factory TrackingCallLogItem.fromJson(Map<String, dynamic> json) {

    return TrackingCallLogItem(

      id: json['id'] is int ? json['id'] as int : int.tryParse(json['id']?.toString() ?? '') ?? 0,

      systemCallId: json['system_call_id']?.toString() ?? '',

      phoneNumber: json['phone_number']?.toString() ?? '',

      direction: json['direction']?.toString().toLowerCase().trim() ?? 'incoming',

      status: json['status']?.toString().toLowerCase().trim() ?? 'completed',

      durationSeconds: json['duration_seconds'] is int

          ? json['duration_seconds'] as int

          : int.tryParse(json['duration_seconds']?.toString() ?? '') ?? 0,

      callTimestamp: json['call_timestamp']?.toString() ?? '',

      callSource: json['call_source']?.toString().toLowerCase().trim() ?? 'manual',

      callTimeSource: json['call_time_source']?.toString() ?? 'client_naive',

      notConnectedReason: json['not_connected_reason']?.toString(),

      hasRecording: json['has_recording'] == true,

      recordingUrl: json['recording_url']?.toString(),

      responded: json['responded'] is bool ? json['responded'] as bool : null,

      contactType: json['contact_type']?.toString(),

      colleagueName: json['colleague_name']?.toString(),

      colleagueDesignation: json['colleague_designation']?.toString(),

      phoneType: json['phone_type']?.toString(),

      leadName: json['lead_name']?.toString(),

      campaignName: json['campaign_name']?.toString(),

    );

  }



  Map<String, dynamic> toJson() => {

        'id': id,

        'system_call_id': systemCallId,

        'phone_number': phoneNumber,

        'direction': direction,

        'status': status,

        'duration_seconds': durationSeconds,

        'call_timestamp': callTimestamp,

        'call_source': callSource,

        'call_time_source': callTimeSource,

        if (notConnectedReason != null) 'not_connected_reason': notConnectedReason,

        'has_recording': hasRecording,

        if (recordingUrl != null) 'recording_url': recordingUrl,

        if (responded != null) 'responded': responded,

        if (contactType != null) 'contact_type': contactType,

        if (colleagueName != null) 'colleague_name': colleagueName,

        if (colleagueDesignation != null) 'colleague_designation': colleagueDesignation,

        if (phoneType != null) 'phone_type': phoneType,

        if (leadName != null) 'lead_name': leadName,

        if (campaignName != null) 'campaign_name': campaignName,

      };



  /// Evaluates styling token for card border and icon

  Color get accentColor {

    final isIncoming = direction == 'incoming';

    final isAnswered = status == 'completed';



    if (isIncoming) {

      return isAnswered ? AppColors.success : AppColors.error;

    } else {

      // Outgoing

      return isAnswered ? AppColors.brandPrimary : AppColors.chartPurple;

    }

  }



  /// Icon based on direction and status

  IconData get iconData {

    final isIncoming = direction == 'incoming';

    final isAnswered = status == 'completed';



    if (isIncoming) {

      return isAnswered ? Icons.call_received_rounded : Icons.call_missed_rounded;

    } else {

      return isAnswered ? Icons.call_made_rounded : Icons.call_made_rounded;

    }

  }

}



class TrackingSentimentAnalysis {

  final String overallSentiment; // "Positive" | "Neutral" | "Negative"

  final String customerSentiment;

  final String agentTone;

  final String resolutionStatus;

  final String summary50Words;

  final String aiModel;

  final double aiLatencySec;



  const TrackingSentimentAnalysis({

    required this.overallSentiment,

    required this.customerSentiment,

    required this.agentTone,

    required this.resolutionStatus,

    required this.summary50Words,

    required this.aiModel,

    required this.aiLatencySec,

  });



  factory TrackingSentimentAnalysis.fromJson(Map<String, dynamic> json) {

    return TrackingSentimentAnalysis(

      overallSentiment: json['overall_sentiment']?.toString().trim().isNotEmpty == true

          ? json['overall_sentiment'].toString().trim()

          : 'Neutral',

      customerSentiment: json['customer_sentiment']?.toString().trim() ?? '',

      agentTone: json['agent_tone']?.toString().trim() ?? '',

      resolutionStatus: json['resolution_status']?.toString().trim() ?? '',

      summary50Words: json['summary_50_words']?.toString().trim() ?? '',

      aiModel: json['ai_model']?.toString().trim().isNotEmpty == true

          ? json['ai_model'].toString().trim()

          : 'qwen/qwen3.8-27b',

      aiLatencySec: (json['ai_latency_sec'] is num)

          ? (json['ai_latency_sec'] as num).toDouble()

          : double.tryParse(json['ai_latency_sec']?.toString() ?? '') ?? 0.85,

    );

  }



  Map<String, dynamic> toJson() => {

        'overall_sentiment': overallSentiment,

        'customer_sentiment': customerSentiment,

        'agent_tone': agentTone,

        'resolution_status': resolutionStatus,

        'summary_50_words': summary50Words,

        'ai_model': aiModel,

        'ai_latency_sec': aiLatencySec,

      };

}



class TrackingAnalysisTiming {

  final double sttLatencySec;

  final double aiLatencySec;

  final double totalPipelineSec;



  const TrackingAnalysisTiming({

    required this.sttLatencySec,

    required this.aiLatencySec,

    required this.totalPipelineSec,

  });



  factory TrackingAnalysisTiming.fromJson(Map<String, dynamic> json) {

    return TrackingAnalysisTiming(

      sttLatencySec: (json['stt_latency_sec'] is num)

          ? (json['stt_latency_sec'] as num).toDouble()

          : double.tryParse(json['stt_latency_sec']?.toString() ?? '') ?? 7.79,

      aiLatencySec: (json['ai_latency_sec'] is num)

          ? (json['ai_latency_sec'] as num).toDouble()

          : double.tryParse(json['ai_latency_sec']?.toString() ?? '') ?? 0.85,

      totalPipelineSec: (json['total_pipeline_sec'] is num)

          ? (json['total_pipeline_sec'] as num).toDouble()

          : double.tryParse(json['total_pipeline_sec']?.toString() ?? '') ?? 10.507,

    );

  }



  Map<String, dynamic> toJson() => {

        'stt_latency_sec': sttLatencySec,

        'ai_latency_sec': aiLatencySec,

        'total_pipeline_sec': totalPipelineSec,

      };

}



class TrackingRecordingAnalysis {

  final String status;

  final String sourceUrl;

  final String filename;

  final String detectedLanguage;

  final String languageCode;

  final bool autoDetected;

  final String speakerMode;

  final double audioDurationSec;

  final TrackingSentimentAnalysis sentimentAnalysis;

  final TrackingAnalysisTiming timing;

  final String? transcriptText;

  final String? formattedTranscript;



  const TrackingRecordingAnalysis({

    required this.status,

    required this.sourceUrl,

    required this.filename,

    required this.detectedLanguage,

    required this.languageCode,

    required this.autoDetected,

    required this.speakerMode,

    required this.audioDurationSec,

    required this.sentimentAnalysis,

    required this.timing,

    this.transcriptText,

    this.formattedTranscript,

  });



  factory TrackingRecordingAnalysis.fromJson(Map<String, dynamic> json) {

    final transcriptionMap = json['transcription'] is Map<String, dynamic>

        ? json['transcription'] as Map<String, dynamic>

        : null;



    return TrackingRecordingAnalysis(

      status: json['status']?.toString() ?? 'success',

      sourceUrl: json['source_url']?.toString() ?? '',

      filename: json['filename']?.toString() ?? '',

      detectedLanguage: json['detected_language']?.toString() ?? 'Marathi',

      languageCode: json['language_code']?.toString() ?? 'mr',

      autoDetected: json['auto_detected'] == true,

      speakerMode: json['speaker_mode']?.toString() ?? 'mono_single_channel',

      audioDurationSec: (json['audio_duration_sec'] is num)

          ? (json['audio_duration_sec'] as num).toDouble()

          : double.tryParse(json['audio_duration_sec']?.toString() ?? '') ?? 728.04,

      sentimentAnalysis: json['sentiment_analysis'] is Map<String, dynamic>

          ? TrackingSentimentAnalysis.fromJson(json['sentiment_analysis'] as Map<String, dynamic>)

          : const TrackingSentimentAnalysis(

              overallSentiment: 'Neutral',

              customerSentiment: '',

              agentTone: '',

              resolutionStatus: '',

              summary50Words: '',

              aiModel: 'qwen/qwen3.8-27b',

              aiLatencySec: 0.85,

            ),

      timing: json['timing'] is Map<String, dynamic>

          ? TrackingAnalysisTiming.fromJson(json['timing'] as Map<String, dynamic>)

          : const TrackingAnalysisTiming(

              sttLatencySec: 7.79,

              aiLatencySec: 0.85,

              totalPipelineSec: 10.507,

            ),

      transcriptText: transcriptionMap?['text']?.toString(),

      formattedTranscript: transcriptionMap?['formatted_transcript']?.toString(),

    );

  }



  Map<String, dynamic> toJson() => {

        'status': status,

        'source_url': sourceUrl,

        'filename': filename,

        'detected_language': detectedLanguage,

        'language_code': languageCode,

        'auto_detected': autoDetected,

        'speaker_mode': speakerMode,

        'audio_duration_sec': audioDurationSec,

        'sentiment_analysis': sentimentAnalysis.toJson(),

        'timing': timing.toJson(),

        if (transcriptText != null) 'transcription_text': transcriptText,

        if (formattedTranscript != null) 'formatted_transcript': formattedTranscript,

      };

}



class TrackingCallLogsResponse {

  final List<TrackingCallLogItem> items;

  final String? nextCursor;



  const TrackingCallLogsResponse({

    required this.items,

    this.nextCursor,

  });



  factory TrackingCallLogsResponse.fromJson(Map<String, dynamic> json) {

    final rawItems = json['items'] as List<dynamic>? ?? [];

    return TrackingCallLogsResponse(

      items: rawItems

          .whereType<Map<String, dynamic>>()

          .map((item) => TrackingCallLogItem.fromJson(item))

          .toList(),

      nextCursor: json['next_cursor']?.toString(),

    );

  }



  Map<String, dynamic> toJson() => {

        'items': items.map((e) => e.toJson()).toList(),

        if (nextCursor != null) 'next_cursor': nextCursor,

      };

}

