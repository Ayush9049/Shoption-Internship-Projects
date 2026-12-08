import 'dart:convert';
import 'dart:typed_data';
import '../../domain/models/tracking_models.dart';

abstract final class TrackingMockFixtures {
  /// Builds mock summary response matching the API contract
  static TrackingSummaryResponse getMockSummary({String preset = 'all'}) {
    final nowUtc = DateTime.now().toUtc();
    final nowIst = nowUtc.add(const Duration(hours: 5, minutes: 30));

    // Calculate Sun-to-Sat days for the current week in IST
    final currentWeekday = nowIst.weekday % 7; // 0 for Sunday, 6 for Saturday
    final sundayIst = nowIst.subtract(Duration(days: currentWeekday));

    final weekdays = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    final days = <TrackingWeeklyDay>[];

    final sampleCalls = [14, 22, 19, 0, 28, 25, 16]; // Wednesday has 0 calls (zero-call test)
    final sampleTalkTimes = [18000, 27500, 21000, 0, 36000, 32000, 16631];

    for (int i = 0; i < 7; i++) {
      final dayDt = sundayIst.add(Duration(days: i));
      final dateStr =
          '${dayDt.year}-${dayDt.month.toString().padLeft(2, '0')}-${dayDt.day.toString().padLeft(2, '0')}';
      days.add(
        TrackingWeeklyDay(
          date: dateStr,
          weekday: weekdays[i],
          calls: sampleCalls[i],
          talkTimeSeconds: sampleTalkTimes[i],
        ),
      );
    }

    final sundayStr = days.first.date;
    final saturdayStr = days.last.date;

    return TrackingSummaryResponse(
      range: TrackingRangeInfo(
        preset: preset,
        from: preset == 'custom' ? '2026-09-01' : null,
        to: preset == 'custom' ? '2026-10-17' : null,
        timezone: 'Asia/Kolkata',
      ),
      totals: const TrackingTotals(
        totalLogs: 124,
        incoming: 48,
        outgoing: 76,
        answered: 98,
        missed: 26,
        incomingAnswered: 36,
        outgoingAnswered: 62,
        talkTimeSeconds: 151131, // 41h 58m 51s
        unrespondedCalls: 9,
        respondedCalls: 17,
        avgDurationSeconds: 1218.8,
      ),
      counts: const TrackingCounts(
        all: 124,
        total: 124,
        incoming: 48,
        outgoing: 76,
        missed: 26,
        unresponded: 9,
        responded: 17,
      ),
      weeklyTrend: TrackingWeeklyTrend(
        weekStart: sundayStr,
        weekEnd: saturdayStr,
        days: days,
      ),
      sync: TrackingSyncInfo(
        lastCallAt: nowIst.subtract(const Duration(minutes: 15)).toUtc().toIso8601String(),
      ),
      serverTime: nowUtc.toIso8601String(),
    );
  }

  /// Builds >100 mock call logs with keyset pagination
  static TrackingCallLogsResponse getMockCallLogs({
    String? cursor,
    int pageSize = 50,
    String filter = 'all',
    String? direction,
  }) {
    final allLogs = _generate120MockCallLogs();

    // Apply filtering
    var filtered = allLogs;
    if (filter == 'missed') {
      filtered = filtered.where((l) => l.status == 'missed').toList();
    } else if (filter == 'unresponded') {
      filtered = filtered.where((l) => l.status == 'missed' && l.responded == false).toList();
    } else if (filter == 'responded') {
      filtered = filtered.where((l) => l.status == 'missed' && l.responded == true).toList();
    }

    if (direction == 'incoming' || direction == 'outgoing') {
      filtered = filtered.where((l) => l.direction == direction).toList();
    }

    // Cursor pagination (cursor is item index encoded in base64)
    int startIndex = 0;
    if (cursor != null && cursor.isNotEmpty) {
      try {
        final decoded = utf8.decode(base64Decode(cursor));
        startIndex = int.tryParse(decoded) ?? 0;
      } catch (_) {
        startIndex = 0;
      }
    }

    final endIndex = (startIndex + pageSize).clamp(0, filtered.length);
    final pageItems = filtered.sublist(startIndex, endIndex);

    String? nextCursor;
    if (endIndex < filtered.length) {
      nextCursor = base64Encode(utf8.encode(endIndex.toString()));
    }

    return TrackingCallLogsResponse(
      items: pageItems,
      nextCursor: nextCursor,
    );
  }

  static List<TrackingCallLogItem> _generate120MockCallLogs() {
    final list = <TrackingCallLogItem>[];
    final nowIst = DateTime.now().toUtc().add(const Duration(hours: 5, minutes: 30));

    // Preset scenarios at beginning
    // 1. Incoming Answered
    list.add(
      TrackingCallLogItem(
        id: 1,
        systemCallId: 'SYS-1001',
        phoneNumber: '+91 98201 23456',
        direction: 'incoming',
        status: 'completed',
        durationSeconds: 188, // 03m 08s
        callTimestamp: nowIst.subtract(const Duration(minutes: 15)).toUtc().toIso8601String(),
        callSource: 'manual',
        hasRecording: true,
        recordingUrl: 'https://shoptioncdnsa.blob.core.windows.net/call-recordings/REC_054b197276_00917350791816(00917350791816)_20260513211942.mp3',
      ),
    );

    // 2. Outgoing Answered (Auto-dialer, has recording)
    list.add(
      TrackingCallLogItem(
        id: 2,
        systemCallId: 'SYS-1002',
        phoneNumber: '+91 98765 43210',
        direction: 'outgoing',
        status: 'completed',
        durationSeconds: 245, // 04m 05s
        callTimestamp: nowIst.subtract(const Duration(hours: 1, minutes: 20)).toUtc().toIso8601String(),
        callSource: 'auto_dialer',
        hasRecording: true,
        recordingUrl: 'https://shoptioncdnsa.blob.core.windows.net/call-recordings/REC_054b197276_00917350791816(00917350791816)_20260513211942.mp3',
      ),
    );

    // 3. Outgoing Not Answered with Not Connected Reason
    list.add(
      TrackingCallLogItem(
        id: 3,
        systemCallId: 'SYS-1003',
        phoneNumber: '+91 99300 11223',
        direction: 'outgoing',
        status: 'no_answer',
        durationSeconds: 0,
        callTimestamp: nowIst.subtract(const Duration(hours: 2, minutes: 5)).toUtc().toIso8601String(),
        callSource: 'manual',
        notConnectedReason: 'Busy (likely)',
        hasRecording: false,
      ),
    );

    // 4. Missed Call Unresponded
    list.add(
      TrackingCallLogItem(
        id: 4,
        systemCallId: 'SYS-1004',
        phoneNumber: '+91 91234 56789',
        direction: 'incoming',
        status: 'missed',
        durationSeconds: 0,
        callTimestamp: nowIst.subtract(const Duration(hours: 3)).toUtc().toIso8601String(),
        callSource: 'manual',
        hasRecording: false,
        responded: false,
      ),
    );

    // 5. Missed Call Responded
    list.add(
      TrackingCallLogItem(
        id: 5,
        systemCallId: 'SYS-1005',
        phoneNumber: '+91 98450 99887',
        direction: 'incoming',
        status: 'missed',
        durationSeconds: 0,
        callTimestamp: nowIst.subtract(const Duration(hours: 4, minutes: 30)).toUtc().toIso8601String(),
        callSource: 'manual',
        hasRecording: false,
        responded: true,
      ),
    );

    // 6. Call Yesterday
    list.add(
      TrackingCallLogItem(
        id: 6,
        systemCallId: 'SYS-1006',
        phoneNumber: '+91 97110 55443',
        direction: 'outgoing',
        status: 'completed',
        durationSeconds: 312,
        callTimestamp: nowIst.subtract(const Duration(days: 1, hours: 2)).toUtc().toIso8601String(),
        callSource: 'auto_dialer',
        hasRecording: true,
        recordingUrl: 'https://shoptioncdnsa.blob.core.windows.net/call-recordings/REC_054b197276_00917350791816(00917350791816)_20260513211942.mp3',
      ),
    );

    // Generate remainder up to 124 items across past 14 days
    for (int i = 7; i <= 124; i++) {
      final isIncoming = i % 3 == 0;
      final isMissed = isIncoming && (i % 2 == 0);
      final isAnswered = !isMissed && (i % 4 != 0);

      final status = isAnswered
          ? 'completed'
          : (isMissed ? 'missed' : 'no_answer');

      final duration = isAnswered ? 45 + ((i * 17) % 600) : 0;
      final hoursAgo = (i * 3) + 2;
      final ts = nowIst.subtract(Duration(hours: hoursAgo)).toUtc().toIso8601String();
      final hasRec = isAnswered && (i % 3 != 0);

      list.add(
        TrackingCallLogItem(
          id: i,
          systemCallId: 'SYS-${1000 + i}',
          phoneNumber: '+91 98${(i * 13) % 90 + 10} ${10000 + i}',
          direction: isIncoming ? 'incoming' : 'outgoing',
          status: status,
          durationSeconds: duration,
          callTimestamp: ts,
          callSource: i % 5 == 0 ? 'auto_dialer' : 'manual',
          notConnectedReason: !isAnswered && !isIncoming ? (i % 2 == 0 ? 'Busy (likely)' : 'No answer') : null,
          hasRecording: hasRec,
          recordingUrl: hasRec ? 'https://shoptioncdnsa.blob.core.windows.net/call-recordings/REC_054b197276_00917350791816(00917350791816)_20260513211942.mp3' : null,
          responded: isMissed ? (i % 3 == 0) : null,
        ),
      );
    }

    return list;
  }

  /// Mock analysis fixture matching the exact backend response structure
  static TrackingRecordingAnalysis getMockRecordingAnalysis({
    int? callLogId,
    String? recordingUrl,
  }) {
    final url = recordingUrl ??
        'https://shoptioncdnsa.blob.core.windows.net/call-recordings/REC_054b197276_00917350791816(00917350791816)_20260513211942.mp3';
    final filename = url.split('/').last;

    return TrackingRecordingAnalysis(
      status: 'success',
      sourceUrl: url,
      filename: filename,
      detectedLanguage: 'Marathi',
      languageCode: 'mr',
      autoDetected: true,
      speakerMode: 'mono_single_channel',
      audioDurationSec: 728.04,
      sentimentAnalysis: const TrackingSentimentAnalysis(
        overallSentiment: 'Positive',
        customerSentiment: 'Satisfied with product explanation',
        agentTone: 'Professional and courteous',
        resolutionStatus: 'Resolved / Follow-up scheduled',
        summary50Words:
            'Employee called the prospective client to discuss enterprise workflow features. Customer showed strong satisfaction with regional language capabilities and scheduled a follow-up demo.',
        aiModel: 'qwen/qwen3.8-27b',
        aiLatencySec: 0.85,
      ),
      timing: const TrackingAnalysisTiming(
        sttLatencySec: 7.79,
        aiLatencySec: 0.85,
        totalPipelineSec: 10.507,
      ),
    );
  }

  /// Mock file exports with truncation headers
  static (Uint8List bytes, Map<String, String> headers) getMockExport({
    required String format,
    bool simulateTruncated = false,
  }) {
    final headers = <String, String>{};
    if (simulateTruncated) {
      headers['X-Export-Truncated'] = 'true';
      headers['X-Export-Total'] = '5000';
    }

    if (format.toLowerCase() == 'csv') {
      final csvContent =
          'ID,System Call ID,Phone Number,Direction,Status,Duration,Timestamp (IST),Source,Responded\n'
          '1,SYS-1001,+91 98201 23456,incoming,completed,03m 08s,2026-10-17 09:27:00,manual,-\n'
          '2,SYS-1002,+91 98765 43210,outgoing,completed,04m 05s,2026-10-17 08:30:00,auto_dialer,-\n'
          '3,SYS-1003,+91 98112 23344,incoming,missed,00m 00s,2026-10-17 08:15:00,manual,No\n'
          '4,SYS-1004,+91 98765 11223,incoming,missed,00m 00s,2026-10-17 08:00:00,manual,Yes\n';
      return (Uint8List.fromList(utf8.encode(csvContent)), headers);
    } else if (format.toLowerCase() == 'xlsx') {
      // Mock minimal binary for excel
      return (Uint8List.fromList(utf8.encode('MOCK_EXCEL_FILE_DATA')), headers);
    } else {
      // Mock minimal binary for PDF
      final pdfHeader = '%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF';
      return (Uint8List.fromList(utf8.encode(pdfHeader)), headers);
    }
  }
}
