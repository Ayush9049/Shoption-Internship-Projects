import '../models/autodialer_api_models.dart';
import '../models/campaign.dart';

/// Pure data model representing a scheduled notification.
class ScheduledReminderItem {
  final int id;
  final int campaignId;
  final String campaignName;
  final DateTime scheduledTime;
  final String title;
  final String body;
  final String payload;

  const ScheduledReminderItem({
    required this.id,
    required this.campaignId,
    required this.campaignName,
    required this.scheduledTime,
    required this.title,
    required this.body,
    required this.payload,
  });

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ScheduledReminderItem &&
          runtimeType == other.runtimeType &&
          id == other.id &&
          campaignId == other.campaignId &&
          scheduledTime == other.scheduledTime;

  @override
  int get hashCode => id.hashCode ^ campaignId.hashCode ^ scheduledTime.hashCode;
}

/// Pure calculation function for campaign calling window notifications.
///
/// For each campaign that is ongoing or upcoming, where /me says eligible and can_start,
/// and with pending or retry leads, computes reminders for the next [daysAhead] days:
/// 1. Window start minus early_start_minutes: "Auto-dialing opens at 10:00. Keep your phone ready."
/// 2. Window open time: "Auto-dialing is open now. Tap to start your session."
List<ScheduledReminderItem> computeCampaignReminders({
  required List<Campaign> campaigns,
  required AutodialerMeResponse meResponse,
  required DateTime nowTime,
  int daysAhead = 7,
}) {
  if (!meResponse.eligible || !meResponse.permissions.canStart) {
    return const [];
  }

  final List<ScheduledReminderItem> reminders = [];
  final earlyStartMinutes = meResponse.config.earlyStartMinutes;

  for (final campaign in campaigns) {
    // 1. Must be ongoing or upcoming
    final status = campaign.status.toLowerCase().trim();
    final isDeleted = campaign.deletedAt != null || status == 'deleted';
    if (isDeleted) continue;
    final isUpcomingOrOngoing = status == 'upcoming' || status == 'ongoing' || status == 'active';
    if (!isUpcomingOrOngoing) continue;

    // 2. Must have pending or retry-pending leads
    final leads = campaign.myLeads;
    final hasPendingLeads = (leads != null) && (leads.pending > 0 || leads.retryPending > 0);
    if (!hasPendingLeads) continue;

    // 3. Must have valid calling window start
    final callingStart = campaign.callingWindow?.callingHoursStart;
    if (callingStart == null || !callingStart.contains(':')) continue;

    final parts = callingStart.split(':');
    final startHour = int.tryParse(parts[0]);
    final startMinute = int.tryParse(parts[1]);
    if (startHour == null || startMinute == null) continue;

    for (int dayOffset = 0; dayOffset < daysAhead; dayOffset++) {
      final targetDate = nowTime.add(Duration(days: dayOffset));
      final windowStartTime = DateTime(
        targetDate.year,
        targetDate.month,
        targetDate.day,
        startHour,
        startMinute,
      );

      // Reminder 1: Early start buffer
      final earlyReminderTime = windowStartTime.subtract(Duration(minutes: earlyStartMinutes));
      if (earlyReminderTime.isAfter(nowTime)) {
        final id = _generateReminderId(campaign.id, earlyReminderTime, 1);
        reminders.add(
          ScheduledReminderItem(
            id: id,
            campaignId: campaign.id,
            campaignName: campaign.name,
            scheduledTime: earlyReminderTime,
            title: 'Upcoming: ${campaign.name}',
            body: 'Auto-dialing opens at $callingStart. Keep your phone ready.',
            payload: '{"campaign_id": ${campaign.id}}',
          ),
        );
      }

      // Reminder 2: Exact window start
      if (windowStartTime.isAfter(nowTime)) {
        final id = _generateReminderId(campaign.id, windowStartTime, 2);
        reminders.add(
          ScheduledReminderItem(
            id: id,
            campaignId: campaign.id,
            campaignName: campaign.name,
            scheduledTime: windowStartTime,
            title: 'Calling Window Open: ${campaign.name}',
            body: 'Auto-dialing is now open. Tap to start your session.',
            payload: '{"campaign_id": ${campaign.id}}',
          ),
        );
      }
    }
  }

  return reminders;
}

int _generateReminderId(int campaignId, DateTime time, int type) {
  // Deterministic 31-bit positive int
  final hash = (campaignId * 100000) + (time.day * 1000) + (time.hour * 10) + type;
  return hash & 0x7FFFFFFF;
}
