import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';

/// LeadLens Enterprise — Firebase & Firestore Centralized Configuration
///
/// Reads client-side configuration safely from environment variables (.env).
/// Never exposes or parses server-side/admin service account credentials or private keys.
abstract final class FirebaseConfig {
  static bool _isInitialized = false;

  /// Returns true if Firebase has been initialized in this session.
  static bool get isInitialized => _isInitialized || Firebase.apps.isNotEmpty;

  /// Resolves the FirebaseOptions from the loaded environment variables (.env).
  static FirebaseOptions? get currentPlatformOptions {
    if (!dotenv.isInitialized) return null;

    final apiKey = (dotenv.env['NEXT_PUBLIC_FIREBASE_API_KEY'] ??
            dotenv.env['FIREBASE_API_KEY'])
        ?.trim();
    final projectId = (dotenv.env['NEXT_PUBLIC_FIREBASE_PROJECT_ID'] ??
            dotenv.env['FIREBASE_PROJECT_ID'])
        ?.trim();
    final appId = (dotenv.env['NEXT_PUBLIC_FIREBASE_APP_ID'] ??
            dotenv.env['FIREBASE_APP_ID'])
        ?.trim();
    final messagingSenderId =
        (dotenv.env['NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID'] ??
                dotenv.env['FIREBASE_MESSAGING_SENDER_ID'])
            ?.trim();
    final authDomain = (dotenv.env['NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN'] ??
            dotenv.env['FIREBASE_AUTH_DOMAIN'])
        ?.trim();
    final storageBucket = (dotenv.env['NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET'] ??
            dotenv.env['FIREBASE_STORAGE_BUCKET'])
        ?.trim();
    final measurementId = (dotenv.env['NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID'] ??
            dotenv.env['FIREBASE_MEASUREMENT_ID'])
        ?.trim();

    // Verify required configuration presence
    if (apiKey == null ||
        apiKey.isEmpty ||
        projectId == null ||
        projectId.isEmpty) {
      debugPrint('[FirebaseConfig] Missing required Firebase API key or Project ID in .env');
      return null;
    }

    return FirebaseOptions(
      apiKey: apiKey,
      appId: appId ?? '1:${messagingSenderId ?? '00000000'}:web:default',
      messagingSenderId: messagingSenderId ?? '',
      projectId: projectId,
      authDomain: authDomain,
      storageBucket: storageBucket,
      measurementId: measurementId,
    );
  }

  /// Initializes the default Firebase application instance if not already initialized.
  /// Safe to call multiple times without creating duplicate instances.
  static Future<bool> initialize() async {
    if (isInitialized) {
      return true;
    }

    try {
      final options = currentPlatformOptions;
      if (options == null) {
        debugPrint('[FirebaseConfig] Cannot initialize Firebase: Missing configuration');
        return false;
      }

      await Firebase.initializeApp(options: options);
      _isInitialized = true;
      debugPrint('[FirebaseConfig] Firebase successfully initialized for project: ${options.projectId}');
      return true;
    } on FirebaseException catch (e) {
      if (e.code == 'duplicate-app') {
        _isInitialized = true;
        return true;
      }
      debugPrint('[FirebaseConfig] Firebase initialization failed with FirebaseException: ${e.code} - ${e.message}');
      return false;
    } catch (e) {
      debugPrint('[FirebaseConfig] Firebase initialization failed: $e');
      return false;
    }
  }
}
