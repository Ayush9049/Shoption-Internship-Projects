import 'dart:async';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/foundation.dart';
import '../../../../core/config/firebase_config.dart';
import '../../domain/models/maintenance_mode_state.dart';

/// Contract for checking and watching maintenance mode
abstract class MaintenanceRepository {
  /// Stream providing real-time maintenance updates from Firestore
  Stream<MaintenanceModeState> watchMaintenanceMode();

  /// One-time fetch of the current maintenance mode
  Future<MaintenanceModeState> checkMaintenanceMode();
}

/// Firebase Firestore implementation of [MaintenanceRepository]
class FirebaseMaintenanceRepository implements MaintenanceRepository {
  final FirebaseFirestore? _firestoreInstance;

  static const String collectionName = 'maintenance';
  static const String documentId = 'mode';
  static const String fieldName = 'Leadlens-Enterprise-App';
  static const String messageFieldName = 'message';
  static const String exceptionalUsersFieldName = 'exceptional_users';

  FirebaseMaintenanceRepository({FirebaseFirestore? firestore})
      : _firestoreInstance = firestore;

  FirebaseFirestore? _resolveFirestore() {
    if (_firestoreInstance != null) {
      return _firestoreInstance;
    }
    if (FirebaseConfig.isInitialized) {
      return FirebaseFirestore.instance;
    }
    return null;
  }

  MaintenanceModeState _mapSnapshot(DocumentSnapshot<Map<String, dynamic>> snapshot) {
    if (!snapshot.exists) {
      // Document does not exist: default to disabled
      return MaintenanceModeState.inactive(lastChecked: DateTime.now());
    }

    final data = snapshot.data();
    if (data == null || !data.containsKey(fieldName)) {
      // Field does not exist: default to disabled
      return MaintenanceModeState.inactive(lastChecked: DateTime.now());
    }

    final dynamic rawValue = data[fieldName];
    final bool isMaintenance = rawValue == true;
    final String? message = data[messageFieldName] as String?;

    final List<String> exceptionalUsers = [];
    if (data.containsKey(exceptionalUsersFieldName) &&
        data[exceptionalUsersFieldName] is List) {
      for (final item in (data[exceptionalUsersFieldName] as List)) {
        if (item is String) {
          exceptionalUsers.add(item.trim().toLowerCase());
        }
      }
    }

    return MaintenanceModeState(
      isMaintenanceActive: isMaintenance,
      message: message,
      isLoading: false,
      lastChecked: DateTime.now(),
      exceptionalUsers: exceptionalUsers,
    );
  }

  @override
  Stream<MaintenanceModeState> watchMaintenanceMode() async* {
    var db = _resolveFirestore();
    if (db == null) {
      // Attempt initializing if not ready
      final initialized = await FirebaseConfig.initialize();
      if (!initialized) {
        yield const MaintenanceModeState.error(
          'Unable to verify system status. Firebase configuration is not initialized.',
        );
        return;
      }
      db = _resolveFirestore();
      if (db == null) {
        yield const MaintenanceModeState.error(
          'Firestore instance is unavailable.',
        );
        return;
      }
    }

    try {
      final docRef = db.collection(collectionName).doc(documentId);
      yield* docRef.snapshots().map((snapshot) {
        return _mapSnapshot(snapshot);
      }).handleError((error) {
        debugPrint('[MaintenanceRepository] Firestore snapshot error: $error');
        return MaintenanceModeState.error(
          'System status listener encountered an error: $error',
        );
      });
    } catch (e) {
      debugPrint('[MaintenanceRepository] Error subscribing to maintenance/mode: $e');
      yield MaintenanceModeState.error(
        'Failed to establish real-time maintenance listener: $e',
      );
    }
  }

  @override
  Future<MaintenanceModeState> checkMaintenanceMode() async {
    var db = _resolveFirestore();
    if (db == null) {
      final initialized = await FirebaseConfig.initialize();
      if (!initialized) {
        return const MaintenanceModeState.error(
          'Unable to verify system status. Firebase configuration is not initialized.',
        );
      }
      db = _resolveFirestore();
      if (db == null) {
        return const MaintenanceModeState.error(
          'Firestore instance is unavailable.',
        );
      }
    }

    try {
      final docRef = db.collection(collectionName).doc(documentId);
      final snapshot = await docRef.get();
      return _mapSnapshot(snapshot);
    } catch (e) {
      debugPrint('[MaintenanceRepository] Error fetching maintenance/mode: $e');
      return MaintenanceModeState.error(
        'Failed to fetch system maintenance status: $e',
      );
    }
  }
}
