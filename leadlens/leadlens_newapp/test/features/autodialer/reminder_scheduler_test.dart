import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/autodialer_api_models.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/campaign.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/services/reminder_scheduler.dart';

void main() {
  group('ReminderScheduler computeCampaignReminders', () {
    const baseConfig = AutodialerConfigDetail(
      callGapSeconds: 5,
      sessionDurationMinutes: 60,
      autoAdvance: true,
      maxRetries: 3,
      retryGapMinutes: 15,
      maxPausesPerDay: 5,
      earlyStartMinutes: 15,
      timezone: 'UTC',
    );

    final eligibleMe = AutodialerMeResponse(
      eligible: true,
      permissions: const AutodialerPermissions(canStart: true, canPause: true, canResume: true, canStop: true),
      config: baseConfig,
      pauseReasons: const ['Break'],
      stopReasons: const ['End of Shift'],
      serverTime: DateTime.utc(2026, 10, 14, 8, 0, 0),
    );

    final ineligibleMe = AutodialerMeResponse(
      eligible: false,
      permissions: const AutodialerPermissions(canStart: true, canPause: true, canResume: true, canStop: true),
      config: baseConfig,
      pauseReasons: const ['Break'],
      stopReasons: const ['End of Shift'],
      serverTime: DateTime.utc(2026, 10, 14, 8, 0, 0),
    );

    final noCanStartMe = AutodialerMeResponse(
      eligible: true,
      permissions: const AutodialerPermissions(canStart: false, canPause: true, canResume: true, canStop: true),
      config: baseConfig,
      pauseReasons: const ['Break'],
      stopReasons: const ['End of Shift'],
      serverTime: DateTime.utc(2026, 10, 14, 8, 0, 0),
    );

    final sampleCampaign = Campaign(
      id: 101,
      name: 'Spring Sales Outreach',
      status: 'ongoing',
      callingWindow: const CallingWindowInfo(
        callingHoursStart: '10:00',
        callingHoursEnd: '18:00',
        timezone: 'UTC',
        isOpenNow: false,
        opensInSeconds: 7200,
      ),
      myLeads: const LeadCountsSummary(
        total: 50,
        pending: 25,
        retryPending: 5,
        completed: 20,
      ),
    );

    test('returns empty if user is not eligible or cannot start', () {
      final now = DateTime(2026, 10, 14, 8, 0, 0);
      final r1 = computeCampaignReminders(
        campaigns: [sampleCampaign],
        meResponse: ineligibleMe,
        nowTime: now,
      );
      expect(r1, isEmpty);

      final r2 = computeCampaignReminders(
        campaigns: [sampleCampaign],
        meResponse: noCanStartMe,
        nowTime: now,
      );
      expect(r2, isEmpty);
    });

    test('ignores deleted or finished campaigns', () {
      final now = DateTime(2026, 10, 14, 8, 0, 0);
      final deleted = Campaign(
        id: 102,
        name: 'Deleted Camp',
        status: 'deleted',
        deletedAt: DateTime.now(),
        callingWindow: sampleCampaign.callingWindow,
        myLeads: sampleCampaign.myLeads,
      );
      final completed = Campaign(
        id: 103,
        name: 'Done Camp',
        status: 'completed',
        callingWindow: sampleCampaign.callingWindow,
        myLeads: sampleCampaign.myLeads,
      );

      final reminders = computeCampaignReminders(
        campaigns: [deleted, completed],
        meResponse: eligibleMe,
        nowTime: now,
      );
      expect(reminders, isEmpty);
    });

    test('ignores campaigns with 0 pending and 0 retry leads', () {
      final now = DateTime(2026, 10, 14, 8, 0, 0);
      final noLeadsCampaign = Campaign(
        id: 104,
        name: 'Zero Leads Camp',
        status: 'ongoing',
        callingWindow: sampleCampaign.callingWindow,
        myLeads: const LeadCountsSummary(total: 20, pending: 0, retryPending: 0, completed: 20),
      );

      final reminders = computeCampaignReminders(
        campaigns: [noLeadsCampaign],
        meResponse: eligibleMe,
        nowTime: now,
      );
      expect(reminders, isEmpty);
    });

    test('computes early start and window open reminders for next 7 days in the future', () {
      // 08:00 AM on day 1 -> 10:00 AM window start, 09:45 AM early start
      final now = DateTime(2026, 10, 14, 8, 0, 0);
      final reminders = computeCampaignReminders(
        campaigns: [sampleCampaign],
        meResponse: eligibleMe,
        nowTime: now,
        daysAhead: 7,
      );

      // 7 days * 2 reminders per day = 14 reminders
      expect(reminders.length, 14);

      // Day 0 early start: 09:45 AM (15 min before 10:00 AM)
      final first = reminders[0];
      expect(first.campaignId, 101);
      expect(first.scheduledTime, DateTime(2026, 10, 14, 9, 45, 0));
      expect(first.body, contains('Auto-dialing opens at 10:00. Keep your phone ready.'));

      // Day 0 window open: 10:00 AM
      final second = reminders[1];
      expect(second.campaignId, 101);
      expect(second.scheduledTime, DateTime(2026, 10, 14, 10, 0, 0));
      expect(second.body, contains('Auto-dialing is now open.'));

      // Day 6 last reminder
      final last = reminders.last;
      expect(last.scheduledTime, DateTime(2026, 10, 20, 10, 0, 0));
    });

    test('does not schedule reminders in the past if now is after today window start', () {
      // Now is 11:00 AM today (past 09:45 and 10:00 AM)
      final now = DateTime(2026, 10, 14, 11, 0, 0);
      final reminders = computeCampaignReminders(
        campaigns: [sampleCampaign],
        meResponse: eligibleMe,
        nowTime: now,
        daysAhead: 7,
      );

      // Day 0 missed, so 6 remaining days * 2 = 12 reminders
      expect(reminders.length, 12);
      expect(reminders.first.scheduledTime, DateTime(2026, 10, 15, 9, 45, 0));
    });
  });
}
