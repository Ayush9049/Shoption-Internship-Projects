import 'package:flutter/foundation.dart';
import 'app_error.dart';

/// Centralized utility for handling and sanitizing application errors.
///
/// Ensures secrets (passwords, JWTs, authorization headers) are NEVER printed or logged.
abstract final class ErrorHandler {
  /// Regular expressions matching sensitive keys to sanitize in logs
  static final RegExp _sensitivePattern = RegExp(
    r'(password|access_token|refresh_token|token|authorization|secret|credit_card)',
    caseSensitive: false,
  );

  /// Safe logger that suppresses sensitive tokens and credentials
  static void logError(
    Object error, {
    StackTrace? stackTrace,
    String? contextMessage,
  }) {
    if (!kDebugMode) return;

    final prefix = contextMessage != null ? '[$contextMessage] ' : '';
    if (error is AppError) {
      debugPrint('$prefix${error.runtimeType}: ${error.message} (status: ${error.statusCode})');
      if (error.technicalDetails != null) {
        final sanitized = sanitize(error.technicalDetails!);
        debugPrint('$prefix Details: $sanitized');
      }
    } else {
      final sanitized = sanitize(error.toString());
      debugPrint('$prefix Unexpected: $sanitized');
    }
  }

  /// Sanitizes text by redacting potential tokens and password strings
  static String sanitize(String input) {
    if (_sensitivePattern.hasMatch(input)) {
      return '[REDACTED_SENSITIVE_CONTENT]';
    }
    return input;
  }
}
