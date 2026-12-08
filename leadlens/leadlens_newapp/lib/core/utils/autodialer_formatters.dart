import 'package:intl/intl.dart';

/// Formatter utilities complying with LeadLens Enterprise specifications:
/// - Numbers formatted via `NumberFormat.decimalPattern('en_IN')`
/// - Durations formatted as "1h 05m" or "01:09"
/// - Live stopped-time counter calculation
/// - Campaign status derivation (scheduled, running, stopped, not_started, finished)
abstract final class AutodialerFormatters {
  static final NumberFormat _indianNumberFormat = NumberFormat.decimalPattern('en_IN');

  /// Formats an integer or double according to Indian numbering system (e.g., 1,50,000)
  static String formatIndianNumber(num number) {
    return _indianNumberFormat.format(number);
  }

  /// Formats seconds into human-readable compact hours/minutes/seconds:
  /// Examples: 3665 -> "1h 01m", 150 -> "2m 30s", 45 -> "45s", 0 -> "0s"
  static String formatDurationCompact(int totalSeconds) {
    if (totalSeconds <= 0) return '0s';
    final hours = totalSeconds ~/ 3600;
    final minutes = (totalSeconds % 3600) ~/ 60;
    final seconds = totalSeconds % 60;

    if (hours > 0) {
      final mm = minutes.toString().padLeft(2, '0');
      return '${hours}h ${mm}m';
    }
    if (minutes > 0) {
      return seconds > 0 ? '${minutes}m ${seconds}s' : '${minutes}m';
    }
    return '${seconds}s';
  }

  /// Formats seconds into digital timer display (MM:SS or HH:MM:SS)
  /// Examples: 50 -> "00:50", 492 -> "08:12", 3665 -> "01:01:05"
  static String formatDurationClock(int totalSeconds) {
    if (totalSeconds <= 0) return '00:00';
    final hours = totalSeconds ~/ 3600;
    final minutes = (totalSeconds % 3600) ~/ 60;
    final seconds = totalSeconds % 60;

    final mm = minutes.toString().padLeft(2, '0');
    final ss = seconds.toString().padLeft(2, '0');

    if (hours > 0) {
      final hh = hours.toString().padLeft(2, '0');
      return '$hh:$mm:$ss';
    }
    return '$mm:$ss';
  }

  /// Formats a time string (e.g. DateTime or 24-hr "14:30") to "11:42 AM"
  static String formatTimeOfDay(DateTime dateTime) {
    return DateFormat('hh:mm a').format(dateTime);
  }

  /// Calculates elapsed live stopped duration string from a paused timestamp
  /// Examples: "04:12" or "1h 15m"
  static String calculateLiveStoppedTime(DateTime pausedSince, {DateTime? now}) {
    final current = now ?? DateTime.now();
    final diffSeconds = current.difference(pausedSince).inSeconds;
    if (diffSeconds < 3600) {
      return formatDurationClock(diffSeconds > 0 ? diffSeconds : 0);
    }
    return formatDurationCompact(diffSeconds);
  }

  /// Formats a date string 'YYYY-MM-DD' into readable '15 Oct' or 'Today'
  static String formatByDayDate(String dateStr) {
    try {
      final dt = DateTime.parse(dateStr);
      final now = DateTime.now();
      if (dt.year == now.year && dt.month == now.month && dt.day == now.day) {
        return 'Today';
      }
      return DateFormat('d MMM').format(dt);
    } catch (_) {
      return dateStr;
    }
  }
}

/// Derived operational status of a campaign
enum CampaignStateKind {
  scheduled,
  running,
  stopped,
  notStarted,
  finished,
  unknown,
}

class CampaignDerivedState {
  final CampaignStateKind kind;
  final String title;
  final String subtitle;
  final int? secondsUntilOpen;
  final bool hasWarning;

  const CampaignDerivedState({
    required this.kind,
    required this.title,
    required this.subtitle,
    this.secondsUntilOpen,
    this.hasWarning = false,
  });

  /// Derives operational state based on calling window, active session, and current time.
  /// Rule:
  /// - Scheduled: "Starts in 08:12" (live countdown)
  /// - Running: session active
  /// - Stopped: session paused
  /// - Not started: if >2 minutes after window start and there is no session, warning:
  ///   "The Extension hasn't started. Open LeadLens Extension and check its status screen"
  /// - Finished: window closed or completed
  static CampaignDerivedState derive({
    required bool isOpenNow,
    required int? opensInSeconds,
    required String? sessionStatus,
    required DateTime? windowStartTime,
    DateTime? now,
  }) {
    final currentTime = now ?? DateTime.now();

    // 1. Session is explicitly running
    if (sessionStatus == 'running') {
      return const CampaignDerivedState(
        kind: CampaignStateKind.running,
        title: 'Running',
        subtitle: 'Auto-dialer session active',
      );
    }

    // 2. Session is explicitly paused
    if (sessionStatus == 'paused') {
      return const CampaignDerivedState(
        kind: CampaignStateKind.stopped,
        title: 'Stopped',
        subtitle: 'Session temporarily paused',
      );
    }

    // 3. Campaign window is open now, but no session exists
    if (isOpenNow) {
      if (windowStartTime != null) {
        final minutesSinceStart = currentTime.difference(windowStartTime).inMinutes;
        if (minutesSinceStart >= 2) {
          return const CampaignDerivedState(
            kind: CampaignStateKind.notStarted,
            title: 'Not Started',
            subtitle: "The Extension hasn't started. Open LeadLens Extension and check its status screen",
            hasWarning: true,
          );
        }
      }
      return const CampaignDerivedState(
        kind: CampaignStateKind.notStarted,
        title: 'Ready',
        subtitle: 'Waiting for extension to start session...',
      );
    }

    // 4. Scheduled in the future (countdown)
    if (opensInSeconds != null && opensInSeconds > 0) {
      final clockStr = AutodialerFormatters.formatDurationClock(opensInSeconds);
      return CampaignDerivedState(
        kind: CampaignStateKind.scheduled,
        title: 'Scheduled',
        subtitle: 'Starts in $clockStr',
        secondsUntilOpen: opensInSeconds,
      );
    }

    // 5. Finished
    if (sessionStatus == 'completed' || sessionStatus == 'stopped') {
      return const CampaignDerivedState(
        kind: CampaignStateKind.finished,
        title: 'Finished',
        subtitle: 'Calling session completed',
      );
    }

    return const CampaignDerivedState(
      kind: CampaignStateKind.unknown,
      title: 'Inactive',
      subtitle: 'Outside calling window',
    );
  }
}

/// Date range helper for stats & reports respecting organization timezone / offset
class DateRangeHelper {
  /// Computes (from, to) for defined range presets
  static ({DateTime from, DateTime to}) getPresetRange(String preset, {DateTime? now}) {
    final current = now ?? DateTime.now();
    switch (preset.toLowerCase()) {
      case 'yesterday':
        final yesterday = current.subtract(const Duration(days: 1));
        final from = DateTime(yesterday.year, yesterday.month, yesterday.day, 0, 0, 0);
        final to = DateTime(yesterday.year, yesterday.month, yesterday.day, 23, 59, 59);
        return (from: from, to: to);

      case '7days':
      case '7 days':
      case 'this_week':
      case 'this week':
        final sevenDaysAgo = current.subtract(const Duration(days: 6));
        final from = DateTime(sevenDaysAgo.year, sevenDaysAgo.month, sevenDaysAgo.day, 0, 0, 0);
        final to = DateTime(current.year, current.month, current.day, 23, 59, 59);
        return (from: from, to: to);

      case 'today':
      default:
        final from = DateTime(current.year, current.month, current.day, 0, 0, 0);
        final to = DateTime(current.year, current.month, current.day, 23, 59, 59);
        return (from: from, to: to);
    }
  }

  /// Validates that custom date range does not exceed maximum days (31 days)
  static bool isValidCustomRange(DateTime from, DateTime to, {int maxDays = 31}) {
    if (to.isBefore(from)) return false;
    final diff = to.difference(from).inDays;
    return diff <= maxDays;
  }
}

/// Evaluation and user-facing resolution for Autodialer Error Codes
abstract final class AutodialerErrorCodeHandler {
  /// Checks whether an error code indicates that autodialing is unavailable for the tenant/account
  static bool isFeatureUnavailable(String? code) {
    if (code == null) return false;
    final c = code.toUpperCase();
    return c == 'SUBSCRIPTION_INACTIVE' ||
        c == 'FEATURE_NOT_IN_PLAN' ||
        c == 'AUTODIALING_DISABLED';
  }

  /// Evaluates user-facing error message based on error code
  static String getErrorMessage(String? code, {String? defaultMessage}) {
    if (code == null) return defaultMessage ?? 'An unexpected error occurred.';
    switch (code.toUpperCase()) {
      case 'TOKEN_EXPIRED':
        return 'Session expired. Please sign in again.';
      case 'SUBSCRIPTION_INACTIVE':
      case 'FEATURE_NOT_IN_PLAN':
      case 'AUTODIALING_DISABLED':
        return "Auto-dialer isn't available for your account.";
      case 'PERMISSION_DENIED':
        return 'You do not have permission to perform this action.';
      case 'PAUSE_LIMIT_REACHED':
        return 'Pause limit reached. You cannot pause this session any further.';
      case 'REASON_REQUIRED':
        return 'Please select a reason before pausing.';
      case 'NOTES_REQUIRED':
        return 'Please enter explanatory notes for "Other".';
      case 'REASON_INVALID':
        return 'The selected pause reason is not recognized.';
      case 'CALLING_WINDOW_NOT_OPEN':
      case 'WINDOW_CLOSED':
        return 'The calling window for this campaign is closed.';
      case 'DISPOSITION_ALREADY_SET':
        return 'Outcome has already been submitted for this call.';
      case 'CONFLICT':
        return 'A conflicting operation is already in progress.';
      default:
        return defaultMessage ?? 'Operation failed ($code).';
    }
  }
}

