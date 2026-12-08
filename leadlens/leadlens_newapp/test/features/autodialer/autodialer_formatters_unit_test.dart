import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/core/utils/autodialer_formatters.dart';

void main() {
  group('AutodialerFormatters Unit Tests', () {
    test('formatIndianNumber formats numbers using Indian numbering system', () {
      expect(AutodialerFormatters.formatIndianNumber(0), '0');
      expect(AutodialerFormatters.formatIndianNumber(1500), '1,500');
      expect(AutodialerFormatters.formatIndianNumber(150000), '1,50,000');
      expect(AutodialerFormatters.formatIndianNumber(10000000), '1,00,00,000');
    });

    test('formatDurationCompact formats seconds to compact string', () {
      expect(AutodialerFormatters.formatDurationCompact(0), '0s');
      expect(AutodialerFormatters.formatDurationCompact(45), '45s');
      expect(AutodialerFormatters.formatDurationCompact(150), '2m 30s');
      expect(AutodialerFormatters.formatDurationCompact(3600), '1h 00m');
      expect(AutodialerFormatters.formatDurationCompact(3665), '1h 01m');
    });

    test('formatDurationClock formats seconds to digital clock', () {
      expect(AutodialerFormatters.formatDurationClock(0), '00:00');
      expect(AutodialerFormatters.formatDurationClock(50), '00:50');
      expect(AutodialerFormatters.formatDurationClock(492), '08:12');
      expect(AutodialerFormatters.formatDurationClock(3665), '01:01:05');
    });

    test('calculateLiveStoppedTime computes live elapsed duration', () {
      final now = DateTime(2026, 10, 15, 12, 0, 0);
      final pausedSince1 = DateTime(2026, 10, 15, 11, 55, 48); // 4m 12s ago
      expect(
        AutodialerFormatters.calculateLiveStoppedTime(pausedSince1, now: now),
        '04:12',
      );

      final pausedSince2 = DateTime(2026, 10, 15, 10, 45, 0); // 1h 15m ago
      expect(
        AutodialerFormatters.calculateLiveStoppedTime(pausedSince2, now: now),
        '1h 15m',
      );
    });
  });

  group('Campaign Status Derivation Tests', () {
    test('Derives Running state when sessionStatus is running', () {
      final state = CampaignDerivedState.derive(
        sessionStatus: 'running',
        isOpenNow: true,
        opensInSeconds: null,
        windowStartTime: null,
      );
      expect(state.kind, CampaignStateKind.running);
      expect(state.title, 'Running');
    });

    test('Derives Stopped state when sessionStatus is paused', () {
      final state = CampaignDerivedState.derive(
        sessionStatus: 'paused',
        isOpenNow: true,
        opensInSeconds: null,
        windowStartTime: null,
      );
      expect(state.kind, CampaignStateKind.stopped);
      expect(state.title, 'Stopped');
    });

    test('Derives Scheduled state with live countdown', () {
      final state = CampaignDerivedState.derive(
        sessionStatus: null,
        isOpenNow: false,
        opensInSeconds: 492, // 8 mins 12 secs
        windowStartTime: null,
      );
      expect(state.kind, CampaignStateKind.scheduled);
      expect(state.title, 'Scheduled');
      expect(state.subtitle, 'Starts in 08:12');
    });

    test('Derives Not Started with warning when > 2 minutes after window start and no session', () {
      final now = DateTime(2026, 10, 15, 10, 5, 0);
      final windowStart = DateTime(2026, 10, 15, 10, 0, 0); // 5 mins ago (>2 mins)

      final state = CampaignDerivedState.derive(
        sessionStatus: null,
        isOpenNow: true,
        opensInSeconds: null,
        windowStartTime: windowStart,
        now: now,
      );

      expect(state.kind, CampaignStateKind.notStarted);
      expect(state.hasWarning, isTrue);
      expect(
        state.subtitle,
        "The Extension hasn't started. Open LeadLens Extension and check its status screen",
      );
    });
  });

  group('DateRangeHelper Tests', () {
    test('computes Today range from 00:00:00 to 23:59:59', () {
      final fixedNow = DateTime(2026, 10, 15, 14, 30, 0);
      final range = DateRangeHelper.getPresetRange('today', now: fixedNow);
      expect(range.from, DateTime(2026, 10, 15, 0, 0, 0));
      expect(range.to, DateTime(2026, 10, 15, 23, 59, 59));
    });

    test('computes Yesterday range from yesterday 00:00:00 to 23:59:59', () {
      final fixedNow = DateTime(2026, 10, 15, 14, 30, 0);
      final range = DateRangeHelper.getPresetRange('yesterday', now: fixedNow);
      expect(range.from, DateTime(2026, 10, 14, 0, 0, 0));
      expect(range.to, DateTime(2026, 10, 14, 23, 59, 59));
    });

    test('computes 7 days range correctly', () {
      final fixedNow = DateTime(2026, 10, 15, 14, 30, 0);
      final range = DateRangeHelper.getPresetRange('7days', now: fixedNow);
      expect(range.from, DateTime(2026, 10, 9, 0, 0, 0));
      expect(range.to, DateTime(2026, 10, 15, 23, 59, 59));
    });

    test('validates custom date range up to 31 days', () {
      final start = DateTime(2026, 10, 1);
      final endOk = DateTime(2026, 10, 25); // 24 days
      final endTooLong = DateTime(2026, 11, 15); // > 31 days

      expect(DateRangeHelper.isValidCustomRange(start, endOk, maxDays: 31), isTrue);
      expect(DateRangeHelper.isValidCustomRange(start, endTooLong, maxDays: 31), isFalse);
      expect(DateRangeHelper.isValidCustomRange(endOk, start, maxDays: 31), isFalse);
    });
  });

  group('AutodialerErrorCodeHandler Tests', () {
    test('isFeatureUnavailable recognizes calm account-level codes', () {
      expect(AutodialerErrorCodeHandler.isFeatureUnavailable('SUBSCRIPTION_INACTIVE'), isTrue);
      expect(AutodialerErrorCodeHandler.isFeatureUnavailable('FEATURE_NOT_IN_PLAN'), isTrue);
      expect(AutodialerErrorCodeHandler.isFeatureUnavailable('AUTODIALING_DISABLED'), isTrue);
      expect(AutodialerErrorCodeHandler.isFeatureUnavailable('TOKEN_EXPIRED'), isFalse);
      expect(AutodialerErrorCodeHandler.isFeatureUnavailable('PAUSE_LIMIT_REACHED'), isFalse);
    });

    test('resolves user-facing error messages for all known contract codes', () {
      expect(
        AutodialerErrorCodeHandler.getErrorMessage('TOKEN_EXPIRED'),
        'Session expired. Please sign in again.',
      );
      expect(
        AutodialerErrorCodeHandler.getErrorMessage('PAUSE_LIMIT_REACHED'),
        'Pause limit reached. You cannot pause this session any further.',
      );
      expect(
        AutodialerErrorCodeHandler.getErrorMessage('REASON_REQUIRED'),
        'Please select a reason before pausing.',
      );
      expect(
        AutodialerErrorCodeHandler.getErrorMessage('NOTES_REQUIRED'),
        'Please enter explanatory notes for "Other".',
      );
      expect(
        AutodialerErrorCodeHandler.getErrorMessage('DISPOSITION_ALREADY_SET'),
        'Outcome has already been submitted for this call.',
      );
      expect(
        AutodialerErrorCodeHandler.getErrorMessage('PERMISSION_DENIED'),
        'You do not have permission to perform this action.',
      );
      expect(
        AutodialerErrorCodeHandler.getErrorMessage('WINDOW_CLOSED'),
        'The calling window for this campaign is closed.',
      );
    });
  });
}
