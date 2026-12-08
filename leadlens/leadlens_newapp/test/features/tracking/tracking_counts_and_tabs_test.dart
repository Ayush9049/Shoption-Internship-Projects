import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/features/tracking/domain/models/tracking_models.dart';
import 'package:leadlens_enterprise_app/features/tracking/presentation/providers/tracking_providers.dart';

void main() {
  group('TrackingCounts & TrackingTotals New API Specification Tests', () {
    test('TrackingCounts parses new API response correctly with total and responded', () {
      final json = {
        'total': 45,
        'incoming': 20,
        'outgoing': 25,
        'missed': 8,
        'unresponded': 2,
        'responded': 6,
      };

      final counts = TrackingCounts.fromJson(json);

      expect(counts.total, equals(45));
      expect(counts.all, equals(45)); // backward compatible alias
      expect(counts.incoming, equals(20));
      expect(counts.outgoing, equals(25));
      expect(counts.missed, equals(8));
      expect(counts.unresponded, equals(2));
      expect(counts.responded, equals(6));
    });

    test('TrackingCounts handles legacy "all" key gracefully', () {
      final json = {
        'all': 120,
        'missed': 15,
        'unresponded': 5,
      };

      final counts = TrackingCounts.fromJson(json);

      expect(counts.total, equals(120));
      expect(counts.all, equals(120));
      expect(counts.missed, equals(15));
      expect(counts.unresponded, equals(5));
      expect(counts.responded, equals(0));
    });

    test('TrackingTotals parses new fields total_calls, unresponded_calls, responded_calls', () {
      final json = {
        'total_calls': 45,
        'incoming_calls': 20,
        'outgoing_calls': 25,
        'connected_calls': 37,
        'missed_calls': 8,
        'unresponded_calls': 2,
        'responded_calls': 6,
        'total_duration_seconds': 3840,
        'avg_duration_seconds': 85.33,
      };

      final totals = TrackingTotals.fromJson(json);

      expect(totals.totalLogs, equals(45));
      expect(totals.incoming, equals(20));
      expect(totals.outgoing, equals(25));
      expect(totals.answered, equals(37));
      expect(totals.missed, equals(8));
      expect(totals.unrespondedCalls, equals(2));
      expect(totals.respondedCalls, equals(6));
      expect(totals.talkTimeSeconds, equals(3840));
      expect(totals.avgDurationSeconds, closeTo(85.33, 0.001));
    });

    test('TrackingSyncInfo parses last_synced_at and pending_upload_count', () {
      final json = {
        'last_synced_at': '2026-11-06T11:45:00+05:30',
        'pending_upload_count': 0,
      };

      final sync = TrackingSyncInfo.fromJson(json);

      expect(sync.lastSyncedAt, equals('2026-11-06T11:45:00+05:30'));
      expect(sync.lastCallAt, equals('2026-11-06T11:45:00+05:30'));
      expect(sync.pendingUploadCount, equals(0));
    });

    test('TrackingTabFilter apiKey mapping matches API filter contracts', () {
      expect(TrackingTabFilter.all.apiKey, equals('all'));
      expect(TrackingTabFilter.missed.apiKey, equals('missed'));
      expect(TrackingTabFilter.unresponded.apiKey, equals('unresponded'));
      expect(TrackingTabFilter.responded.apiKey, equals('responded'));
    });
  });
}

