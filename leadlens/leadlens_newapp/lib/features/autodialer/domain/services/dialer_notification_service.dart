import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:timezone/data/latest_all.dart' as tz;
import 'package:timezone/timezone.dart' as tz;
import 'reminder_scheduler.dart';

class DialerNotificationService {
  final FlutterLocalNotificationsPlugin _notificationsPlugin;
  bool _isInitialized = false;

  void Function(String payload)? onNotificationTapped;

  static const String remindersChannelId = 'leadlens_dialer_reminders';
  static const String headsUpChannelId = 'leadlens_dialer_heads_up';

  DialerNotificationService({FlutterLocalNotificationsPlugin? plugin})
      : _notificationsPlugin = plugin ?? FlutterLocalNotificationsPlugin();

  Future<void> initialize() async {
    if (_isInitialized) return;

    try {
      tz.initializeTimeZones();
    } catch (_) {}

    const androidSettings = AndroidInitializationSettings('@mipmap/ic_launcher');
    const initSettings = InitializationSettings(android: androidSettings);

    try {
      await _notificationsPlugin.initialize(
        initSettings,
        onDidReceiveNotificationResponse: (response) {
          if (response.payload != null && response.payload!.isNotEmpty) {
            onNotificationTapped?.call(response.payload!);
          }
        },
      );
      _isInitialized = true;
    } catch (e) {
      debugPrint('Local notifications initialization skipped or failed: $e');
    }
  }

  Future<void> syncScheduledReminders(List<ScheduledReminderItem> reminders) async {
    await initialize();

    try {
      // Cancel all previous dialer reminders
      await _notificationsPlugin.cancelAll();

      const androidDetails = AndroidNotificationDetails(
        remindersChannelId,
        'Calling Window Reminders',
        channelDescription: 'Notifies agents before and during calling windows',
        importance: Importance.high,
        priority: Priority.high,
      );
      const notificationDetails = NotificationDetails(android: androidDetails);

      for (final r in reminders) {
        final tzTime = tz.TZDateTime.from(r.scheduledTime, tz.local);
        await _notificationsPlugin.zonedSchedule(
          r.id,
          r.title,
          r.body,
          tzTime,
          notificationDetails,
          androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
          uiLocalNotificationDateInterpretation:
              UILocalNotificationDateInterpretation.absoluteTime,
          payload: r.payload,
        );
      }
    } catch (e) {
      debugPrint('Local notifications sync skipped: $e');
    }
  }

  Future<void> postHeadsUpNotification({
    required int id,
    required String title,
    required String body,
    String? payload,
  }) async {
    await initialize();

    try {
      const androidDetails = AndroidNotificationDetails(
        headsUpChannelId,
        'Call Alerts',
        channelDescription: 'High priority heads-up notifications for calls',
        importance: Importance.max,
        priority: Priority.high,
        fullScreenIntent: true,
      );
      const notificationDetails = NotificationDetails(android: androidDetails);

      await _notificationsPlugin.show(
        id,
        title,
        body,
        notificationDetails,
        payload: payload,
      );
    } catch (e) {
      debugPrint('Local notification display skipped: $e');
    }
  }
}
