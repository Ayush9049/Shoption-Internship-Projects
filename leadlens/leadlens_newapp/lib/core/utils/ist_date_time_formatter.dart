/// Formats timestamps strictly in Indian Standard Time (IST, UTC+05:30),
/// regardless of the device's local timezone.
///
/// Complies with Product Rule 4:
/// - Times parsed as an instant and converted to fixed +05:30 offset.
/// - Shows "Today, 9:27 AM", "Yesterday, 9:27 AM", or "17 Oct, 9:27 AM".
/// - Never outputs raw ISO strings.
abstract final class IstDateTimeFormatter {
  static const Duration istOffset = Duration(hours: 5, minutes: 30);

  static const List<String> _months = [
    '',
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];

  /// Converts any [DateTime] instant into a fixed IST [DateTime] (in UTC representation for field safety).
  static DateTime toIst(DateTime dateTime) {
    return dateTime.toUtc().add(istOffset);
  }

  /// Parses an ISO 8601 string safely into an IST [DateTime].
  /// Returns null if string is null or invalid.
  static DateTime? parseToIst(dynamic input) {
    if (input == null) return null;
    if (input is DateTime) return toIst(input);
    final str = input.toString().trim();
    if (str.isEmpty) return null;
    final parsed = DateTime.tryParse(str);
    if (parsed == null) return null;
    return toIst(parsed);
  }

  /// Formats an ISO string or [DateTime] into "17 Oct, 9:27 AM", "Today, 9:27 AM" or "Yesterday, 9:27 AM".
  /// [nowInstant] can be supplied for deterministic testing.
  static String format(dynamic input, {DateTime? nowInstant}) {
    final ist = parseToIst(input);
    if (ist == null) return 'N/A';

    final nowIst = toIst(nowInstant ?? DateTime.now());

    final timePart = formatTimeOnly(ist);

    // Calculate relative day in IST
    final isToday = ist.year == nowIst.year && ist.month == nowIst.month && ist.day == nowIst.day;
    if (isToday) {
      return 'Today, $timePart';
    }

    final yesterdayIst = nowIst.subtract(const Duration(days: 1));
    final isYesterday = ist.year == yesterdayIst.year &&
        ist.month == yesterdayIst.month &&
        ist.day == yesterdayIst.day;
    if (isYesterday) {
      return 'Yesterday, $timePart';
    }

    final monthStr = (ist.month >= 1 && ist.month <= 12) ? _months[ist.month] : '';
    return '${ist.day} $monthStr, $timePart';
  }

  /// Formats only the time portion in IST, e.g. "9:27 AM" or "11:05 PM"
  static String formatTimeOnly(DateTime istDateTime) {
    var hour = istDateTime.hour % 12;
    if (hour == 0) hour = 12;
    final minute = istDateTime.minute.toString().padLeft(2, '0');
    final period = istDateTime.hour >= 12 ? 'PM' : 'AM';
    return '$hour:$minute $period';
  }

  /// Formats date and time for full inspection (e.g., "17 Oct 2026, 9:27 AM")
  static String formatFull(dynamic input) {
    final ist = parseToIst(input);
    if (ist == null) return 'N/A';
    final monthStr = (ist.month >= 1 && ist.month <= 12) ? _months[ist.month] : '';
    final timePart = formatTimeOnly(ist);
    return '${ist.day} $monthStr ${ist.year}, $timePart';
  }
}
