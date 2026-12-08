import 'package:flutter/foundation.dart';

/// Central in-memory registry for incoming missed calls detected on the physical device.
/// 
/// When an incoming call rings and is missed without being answered,
/// the native Android telephony listener invokes `onIncomingCallMissed` with the caller's phone number.
/// This registry tracks those numbers so matched leads immediately appear in the Missed section,
/// and once called back, they are removed from Missed and moved to the Called section.
class MissedCallsRegistry extends ChangeNotifier {
  MissedCallsRegistry._();
  static final MissedCallsRegistry instance = MissedCallsRegistry._();

  final Set<String> _missedPhoneNumbers = <String>{};
  final Set<String> _calledBackPhoneNumbers = <String>{};

  /// Returns an unmodifiable set of all currently active missed phone numbers
  Set<String> get missedPhoneNumbers => Set.unmodifiable(_missedPhoneNumbers);

  /// Records an incoming missed call for a phone number
  void recordMissedCall(String phone, {bool notify = true}) {
    final clean = normalizePhone(phone);
    if (clean.length >= 7) {
      final added = _missedPhoneNumbers.add(clean);
      _calledBackPhoneNumbers.remove(clean);
      if (added && notify) {
        notifyListeners();
        debugPrint('[MissedCallsRegistry] Recorded incoming missed call: $clean. Total missed: ${_missedPhoneNumbers.length}');
      }
    }
  }

  /// Marks a phone number as called back, moving it out of Missed
  void markCalledBack(String phone) {
    final clean = normalizePhone(phone);
    if (clean.isNotEmpty) {
      final wasMissed = _missedPhoneNumbers.remove(clean);
      _calledBackPhoneNumbers.add(clean);
      if (wasMissed) {
        notifyListeners();
        debugPrint('[MissedCallsRegistry] Phone $clean marked as called back.');
      }
    }
  }

  /// Checks if a phone number represents an active missed call
  bool isPhoneMissed(String phone) {
    final clean = normalizePhone(phone);
    if (clean.isEmpty) return false;
    if (_calledBackPhoneNumbers.contains(clean)) return false;
    if (_missedPhoneNumbers.contains(clean)) return true;

    // Check last 10 digits in case of country code prefixes (+91, 0, etc.)
    final last10 = clean.length > 10 ? clean.substring(clean.length - 10) : clean;
    for (final m in _missedPhoneNumbers) {
      final mLast10 = m.length > 10 ? m.substring(m.length - 10) : m;
      if (mLast10 == last10) return true;
    }
    return false;
  }

  /// Checks if a phone number has been called back
  bool isCalledBack(String phone) {
    final clean = normalizePhone(phone);
    if (clean.isEmpty) return false;
    if (_calledBackPhoneNumbers.contains(clean)) return true;
    final last10 = clean.length > 10 ? clean.substring(clean.length - 10) : clean;
    for (final c in _calledBackPhoneNumbers) {
      final cLast10 = c.length > 10 ? c.substring(c.length - 10) : c;
      if (cLast10 == last10) return true;
    }
    return false;
  }

  /// Normalizes a phone string by stripping non-numeric characters
  static String normalizePhone(String phone) {
    return phone.replaceAll(RegExp(r'[^0-9]'), '');
  }
}

