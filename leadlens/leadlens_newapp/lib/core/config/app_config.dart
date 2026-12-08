import 'dart:io' show Platform;
import 'package:flutter/foundation.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';

/// LeadLens Enterprise — Global Application & Environment Configuration
///
/// Priority order for resolving API Base URL:
/// 1. `.env` file via `dotenv.env['API_BASE_URL']`
/// 2. Compile-time environment `--dart-define=API_BASE_URL=...`
/// 3. Local fallback based on platform (Android emulator: 10.0.2.2, otherwise localhost:8000)
abstract final class AppConfig {
  static const String _compileTimeBaseUrl = String.fromEnvironment('API_BASE_URL');

  /// Resolves the active base URL for API communication.
  static String get apiBaseUrl {
    // 1. Check loaded .env file
    if (dotenv.isInitialized) {
      final envUrl = dotenv.env['API_BASE_URL']?.trim();
      if (envUrl != null && envUrl.isNotEmpty) {
        return envUrl.endsWith('/') ? envUrl.substring(0, envUrl.length - 1) : envUrl;
      }
    }

    // 2. Check compile-time --dart-define
    if (_compileTimeBaseUrl.isNotEmpty) {
      return _compileTimeBaseUrl.endsWith('/')
          ? _compileTimeBaseUrl.substring(0, _compileTimeBaseUrl.length - 1)
          : _compileTimeBaseUrl;
    }

    // 3. Development default:
    // Android emulator cannot access 127.0.0.1 (host is 10.0.2.2).
    if (!kIsWeb && Platform.isAndroid) {
      return 'http://10.0.2.2:8000';
    }

    return 'http://127.0.0.1:8000';
  }

  /// Request timeout durations
  static const Duration connectTimeout = Duration(seconds: 15);
  static const Duration requestTimeout = Duration(seconds: 25);

  static const String _compileTimeAnalysisBaseUrl =
      String.fromEnvironment('ANALYSIS_BASE_URL');

  /// Resolves the dedicated base URL for recording AI transcription and analysis.
  static String get analysisBaseUrl {
    // 1. Check loaded .env file
    if (dotenv.isInitialized) {
      final envUrl = dotenv.env['ANALYSIS_BASE_URL']?.trim();
      if (envUrl != null && envUrl.isNotEmpty) {
        return envUrl.endsWith('/') ? envUrl.substring(0, envUrl.length - 1) : envUrl;
      }
    }

    // 2. Check compile-time --dart-define
    if (_compileTimeAnalysisBaseUrl.isNotEmpty) {
      return _compileTimeAnalysisBaseUrl.endsWith('/')
          ? _compileTimeAnalysisBaseUrl.substring(0, _compileTimeAnalysisBaseUrl.length - 1)
          : _compileTimeAnalysisBaseUrl;
    }

    // 3. Fallback default
    return 'https://103.189.172.76.sslip.io';
  }
}
