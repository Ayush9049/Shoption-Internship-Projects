import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/autodialer_api_models.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/autodialer_enums.dart';

void main() {
  group('Outcome-to-Request Mapping & Validation', () {
    final startTime = DateTime.utc(2026, 10, 14, 10, 15, 0);
    final endTime = DateTime.utc(2026, 10, 14, 10, 16, 30);
    const calculatedDurationSeconds = 90;

    test('Connected call outcome maps required fields accurately', () {
      final request = CallLogCreateRequest(
        leadId: 501,
        reservationId: 'res_abc_501',
        callCategory: CallCategory.connected.value,
        disposition: CallDisposition.callbackRequested.value,
        notes: 'Requested call after 5 PM',
        callbackRequestedAt: DateTime.utc(2026, 10, 15, 17, 0, 0),
        durationSeconds: calculatedDurationSeconds,
        durationSource: 'app_timer',
        callStartedAt: startTime,
        callEndedAt: endTime,
      );

      final json = request.toJson();
      expect(json['lead_id'], 501);
      expect(json['reservation_id'], 'res_abc_501');
      expect(json['call_category'], 'connected');
      expect(json['disposition'], 'callback_requested');
      expect(json['notes'], 'Requested call after 5 PM');
      expect(json['callback_requested_at'], '2026-10-15T17:00:00.000Z');
      expect(json['duration_seconds'], 90);
      expect(json['duration_source'], 'app_timer');
      expect(json['call_started_at'], '2026-10-14T10:15:00.000Z');
      expect(json['call_ended_at'], '2026-10-14T10:16:30.000Z');
      expect(json['call_sub_reason'], isNull);
    });

    test('Not connected call maps sub reasons (busy, switched off, no answer)', () {
      for (final reason in NotConnectedSubReason.values) {
        final request = CallLogCreateRequest(
          leadId: 502,
          reservationId: 'res_abc_502',
          callCategory: CallCategory.notConnected.value,
          callSubReason: reason.value,
          durationSeconds: 0,
          durationSource: 'app_timer',
          callStartedAt: startTime,
          callEndedAt: startTime.add(const Duration(seconds: 12)),
        );

        final json = request.toJson();
        expect(json['call_category'], 'not_connected');
        expect(json['call_sub_reason'], reason.value);
        expect(json['disposition'], isNull);
        expect(json['duration_seconds'], 0);
        expect(json['duration_source'], 'app_timer');
      }
    });

    test('Number is invalid maps sub reason enum correctly', () {
      for (final subReason in InvalidSubReason.values) {
        final request = CallLogCreateRequest(
          leadId: 503,
          reservationId: 'res_abc_503',
          callCategory: CallCategory.invalid.value,
          callSubReason: subReason.value,
          durationSeconds: 0,
          durationSource: 'app_timer',
          callStartedAt: startTime,
          callEndedAt: startTime.add(const Duration(seconds: 5)),
        );

        final json = request.toJson();
        expect(json['call_category'], 'invalid');
        expect(json['call_sub_reason'], subReason.value);
        expect(json['duration_source'], 'app_timer');
      }
    });

    test('Round-trip JSON serialization preserves all data', () {
      final original = CallLogCreateRequest(
        leadId: 777,
        reservationId: 'res_roundtrip',
        callCategory: CallCategory.connected.value,
        disposition: CallDisposition.interested.value,
        notes: 'High priority customer',
        durationSeconds: 120,
        durationSource: 'app_timer',
        callStartedAt: startTime,
        callEndedAt: endTime,
      );

      final json = original.toJson();
      final restored = CallLogCreateRequest.fromJson(json);

      expect(restored.leadId, original.leadId);
      expect(restored.reservationId, original.reservationId);
      expect(restored.callCategory, original.callCategory);
      expect(restored.disposition, original.disposition);
      expect(restored.notes, original.notes);
      expect(restored.durationSeconds, original.durationSeconds);
      expect(restored.durationSource, original.durationSource);
      expect(restored.callStartedAt?.toIso8601String(), original.callStartedAt?.toIso8601String());
      expect(restored.callEndedAt?.toIso8601String(), original.callEndedAt?.toIso8601String());
    });
  });
}
