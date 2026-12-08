import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/features/tracking/domain/utils/tracking_formatters.dart';

void main() {
  group('TrackingFormatters - Fixed IST (+05:30) Conversion & Formatting', () {
    test('parseIst correctly parses UTC instant to fixed IST regardless of local timezone', () {
      // 03:57 UTC = 09:27 IST (same day)
      final dt1 = TrackingFormatters.parseIst('2026-10-17T03:57:00Z');
      expect(dt1.year, 2026);
      expect(dt1.month, 10);
      expect(dt1.day, 17);
      expect(dt1.hour, 9);
      expect(dt1.minute, 27);

      // 18:30 UTC on Oct 16 = 00:00 IST on Oct 17 (midnight date change boundary)
      final dt2 = TrackingFormatters.parseIst('2026-10-16T18:30:00Z');
      expect(dt2.year, 2026);
      expect(dt2.month, 10);
      expect(dt2.day, 17);
      expect(dt2.hour, 0);
      expect(dt2.minute, 0);

      // Server timestamp with explicit +05:30 offset
      final dt3 = TrackingFormatters.parseIst('2026-10-17T23:30:00+05:30');
      expect(dt3.year, 2026);
      expect(dt3.month, 10);
      expect(dt3.day, 17);
      expect(dt3.hour, 23);
      expect(dt3.minute, 30);
    });

    test('formatCallTimestamp formats "Today, 9:27 AM" correctly', () {
      // Current simulated now: 2026-10-17 11:30:00 IST (06:00:00 UTC)
      final simulatedNow = DateTime.utc(2026, 10, 17, 6, 0, 0);

      // Call at 03:57 UTC (09:27 IST) on the same IST day
      final formatted = TrackingFormatters.formatCallTimestamp(
        '2026-10-17T03:57:00Z',
        nowInstant: simulatedNow,
      );
      expect(formatted, 'Today, 9:27 AM');
    });

    test('formatCallTimestamp formats "Yesterday, 9:27 AM" across midnight boundary', () {
      // Current simulated now: 2026-10-17 01:00:00 IST (2026-10-16 19:30:00 UTC)
      final simulatedNow = DateTime.utc(2026, 10, 16, 19, 30, 0);

      // Call at 2026-10-16 03:57 UTC (09:27 IST) - exactly yesterday in IST
      final formatted = TrackingFormatters.formatCallTimestamp(
        '2026-10-16T03:57:00Z',
        nowInstant: simulatedNow,
      );
      expect(formatted, 'Yesterday, 9:27 AM');
    });

    test('formatCallTimestamp formats older dates as "d MMM, h:mm a"', () {
      final simulatedNow = DateTime.utc(2026, 10, 17, 6, 0, 0);

      final formatted = TrackingFormatters.formatCallTimestamp(
        '2026-10-12T04:45:00Z', // 12 Oct, 10:15 AM IST
        nowInstant: simulatedNow,
      );
      expect(formatted, '12 Oct, 10:15 AM');
    });

    test('formatTimeOnly formats time component in IST', () {
      final timeStr = TrackingFormatters.formatTimeOnly('2026-10-17T03:57:00Z');
      expect(timeStr, '9:27 AM');
    });
  });

  group('TrackingFormatters - Duration & Numbers', () {
    test('formatSummaryTalkTime formats hours, minutes, seconds', () {
      expect(TrackingFormatters.formatSummaryTalkTime(151131), '41h 58m 51s');
      expect(TrackingFormatters.formatSummaryTalkTime(3600), '1h 0m 0s');
      expect(TrackingFormatters.formatSummaryTalkTime(45), '0h 0m 45s');
      expect(TrackingFormatters.formatSummaryTalkTime(0), '0h 0m 0s');
      expect(TrackingFormatters.formatSummaryTalkTime(-5), '0h 0m 0s');
    });

    test('formatCallDuration formats two-digit minutes and seconds', () {
      expect(TrackingFormatters.formatCallDuration(188), 'Duration: 03m 08s');
      expect(TrackingFormatters.formatCallDuration(3665), 'Duration: 01h 01m 05s');
      expect(TrackingFormatters.formatCallDuration(0), 'Duration: 00m 00s');
      expect(TrackingFormatters.formatCallDuration(-10), 'Duration: 00m 00s');
    });

    test('formatCount formats with Indian number grouping (lakhs & crores)', () {
      expect(TrackingFormatters.formatCount(0), '0');
      expect(TrackingFormatters.formatCount(999), '999');
      expect(TrackingFormatters.formatCount(1234), '1,234');
      expect(TrackingFormatters.formatCount(123456), '1,23,456');
      expect(TrackingFormatters.formatCount(1234567), '12,34,567');
    });
  });
}
