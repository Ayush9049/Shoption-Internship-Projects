import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/autodialer_api_models.dart';

void main() {
  group('MobileStatsResponse & MobileStatsTotals Contract Tests', () {
    test('MobileStatsTotals parses new API response format correctly', () {
      final json = {
        'totals': {
          'total_calls': 50,
          'incoming_calls': 22,
          'outgoing_calls': 28,
          'connected_calls': 41,
          'missed_calls': 9,
          'responded_calls': 7,
          'unresponded_calls': 2,
          'total_talk_time_seconds': 4500,
        },
        'dialer_totals': {
          'total_sessions': 2,
          'calls_placed': 20,
        },
      };

      final response = MobileStatsResponse.fromJson(json);
      final totals = response.totals;
      final dialerTotals = response.dialerTotals;

      expect(totals.totalCalls, equals(50));
      expect(totals.incoming, equals(22));
      expect(totals.outgoing, equals(28));
      expect(totals.answered, equals(41));
      expect(totals.missed, equals(9));
      expect(totals.respondedCalls, equals(7));
      expect(totals.unrespondedCalls, equals(2));
      expect(totals.talkTimeSeconds, equals(4500));
      expect(totals.avgDurationSeconds, closeTo(4500 / 41, 0.01));

      expect(dialerTotals.totalSessions, equals(2));
      expect(dialerTotals.callsPlaced, equals(20));
    });

    test('MobileStatsTotals parses legacy keys with full backward compatibility', () {
      final json = {
        'totals': {
          'total_calls': 100,
          'incoming': 40,
          'outgoing': 60,
          'answered': 80,
          'missed': 20,
          'talk_time_seconds': 8000,
          'avg_duration_seconds': 100.0,
        },
      };

      final response = MobileStatsResponse.fromJson(json);
      final totals = response.totals;

      expect(totals.totalCalls, equals(100));
      expect(totals.incoming, equals(40));
      expect(totals.outgoing, equals(60));
      expect(totals.answered, equals(80));
      expect(totals.missed, equals(20));
      expect(totals.respondedCalls, equals(0));
      expect(totals.unrespondedCalls, equals(0));
      expect(totals.talkTimeSeconds, equals(8000));
      expect(totals.avgDurationSeconds, equals(100.0));
      expect(response.dialerTotals.totalSessions, equals(0));
      expect(response.dialerTotals.callsPlaced, equals(0));
    });
  });
}

