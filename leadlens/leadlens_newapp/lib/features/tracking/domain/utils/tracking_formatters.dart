import 'package:intl/intl.dart';

/// Centralized Date, Time and Number formatting strictly in Indian Standard Time (IST, UTC+05:30)
abstract final class TrackingFormatters {
  static const Duration istOffset = Duration(hours: 5, minutes: 30);

  /// Converts any DateTime instant to a fixed IST DateTime
  static DateTime toIst(DateTime instant) {
    return instant.toUtc().add(istOffset);
  }

  /// Parses an ISO 8601 string into an instant converted to fixed IST
  static DateTime parseIst(String isoString) {
    final utc = DateTime.parse(isoString).toUtc();
    return utc.add(istOffset);
  }

  /// Current timestamp in fixed IST
  static DateTime nowIst() {
    return DateTime.now().toUtc().add(istOffset);
  }

  /// Formats call_timestamp into "Today, 9:27 AM", "Yesterday, 9:27 AM", or "17 Oct, 9:27 AM"
  static String formatCallTimestamp(String isoString, {DateTime? nowInstant}) {
    if (isoString.isEmpty) return '';
    try {
      final ist = parseIst(isoString);
      final current = toIst(nowInstant ?? DateTime.now());

      final isToday = ist.year == current.year &&
          ist.month == current.month &&
          ist.day == current.day;

      final yesterday = current.subtract(const Duration(days: 1));
      final isYesterday = ist.year == yesterday.year &&
          ist.month == yesterday.month &&
          ist.day == yesterday.day;

      final timeStr = DateFormat('h:mm a').format(ist);

      if (isToday) {
        return 'Today, $timeStr';
      } else if (isYesterday) {
        return 'Yesterday, $timeStr';
      } else {
        final dateStr = DateFormat('d MMM').format(ist);
        return '$dateStr, $timeStr';
      }
    } catch (_) {
      return isoString;
    }
  }

  /// Formats time component only in IST: e.g. "9:27 AM"
  static String formatTimeOnly(String isoString) {
    if (isoString.isEmpty) return '';
    try {
      final ist = parseIst(isoString);
      return DateFormat('h:mm a').format(ist);
    } catch (_) {
      return isoString;
    }
  }

  /// Formats talk time for summary card: "41h 58m 51s"
  static String formatSummaryTalkTime(int totalSeconds) {
    if (totalSeconds <= 0) return '0h 0m 0s';
    final hours = totalSeconds ~/ 3600;
    final minutes = (totalSeconds % 3600) ~/ 60;
    final seconds = totalSeconds % 60;
    return '${hours}h ${minutes}m ${seconds}s';
  }

  /// Formats duration for call log items: "Duration: 03m 08s"
  static String formatCallDuration(int totalSeconds) {
    if (totalSeconds <= 0) return 'Duration: 00m 00s';
    final hours = totalSeconds ~/ 3600;
    final minutes = (totalSeconds % 3600) ~/ 60;
    final seconds = totalSeconds % 60;
    final mStr = minutes.toString().padLeft(2, '0');
    final sStr = seconds.toString().padLeft(2, '0');
    if (hours > 0) {
      final hStr = hours.toString().padLeft(2, '0');
      return 'Duration: ${hStr}h ${mStr}m ${sStr}s';
    }
    return 'Duration: ${mStr}m ${sStr}s';
  }

  /// Formats counts with Indian numbering grouping: 1,234
  static String formatCount(int number) {
    return NumberFormat.decimalPattern('en_IN').format(number);
  }
}
