import 'package:flutter/foundation.dart';

/// LeadLens Enterprise — Maintenance Mode Domain State
@immutable
class MaintenanceModeState {
  /// Whether the application is currently locked under maintenance mode
  final bool isMaintenanceActive;

  /// Optional maintenance message or announcement from Firestore
  final String? message;

  /// Whether the initial maintenance status is being evaluated
  final bool isLoading;

  /// Error message if status check or listener failed
  final String? errorMessage;

  /// Timestamp of the last received update or check
  final DateTime? lastChecked;

  /// List of emails/users exempt from maintenance if provided
  final List<String> exceptionalUsers;

  const MaintenanceModeState({
    required this.isMaintenanceActive,
    this.message,
    this.isLoading = false,
    this.errorMessage,
    this.lastChecked,
    this.exceptionalUsers = const [],
  });

  /// Factory for initial loading state
  const MaintenanceModeState.loading()
      : isMaintenanceActive = false,
        message = null,
        isLoading = true,
        errorMessage = null,
        lastChecked = null,
        exceptionalUsers = const [];

  /// Factory for error state (fail-safe)
  const MaintenanceModeState.error(String error)
      : isMaintenanceActive = false,
        message = null,
        isLoading = false,
        errorMessage = error,
        lastChecked = null,
        exceptionalUsers = const [];

  /// Factory for normal inactive state
  const MaintenanceModeState.inactive({
    this.lastChecked,
  })  : isMaintenanceActive = false,
        message = null,
        isLoading = false,
        errorMessage = null,
        exceptionalUsers = const [];

  /// Factory for active maintenance state
  const MaintenanceModeState.active({
    this.message,
    this.exceptionalUsers = const [],
    this.lastChecked,
  })  : isMaintenanceActive = true,
        isLoading = false,
        errorMessage = null;

  MaintenanceModeState copyWith({
    bool? isMaintenanceActive,
    String? message,
    bool? isLoading,
    String? errorMessage,
    DateTime? lastChecked,
    List<String>? exceptionalUsers,
  }) {
    return MaintenanceModeState(
      isMaintenanceActive: isMaintenanceActive ?? this.isMaintenanceActive,
      message: message ?? this.message,
      isLoading: isLoading ?? this.isLoading,
      errorMessage: errorMessage ?? this.errorMessage,
      lastChecked: lastChecked ?? this.lastChecked,
      exceptionalUsers: exceptionalUsers ?? this.exceptionalUsers,
    );
  }

  @override
  bool operator ==(Object other) {
    if (identical(this, other)) return true;
    return other is MaintenanceModeState &&
        other.isMaintenanceActive == isMaintenanceActive &&
        other.message == message &&
        other.isLoading == isLoading &&
        other.errorMessage == errorMessage &&
        other.lastChecked == lastChecked &&
        listEquals(other.exceptionalUsers, exceptionalUsers);
  }

  @override
  int get hashCode => Object.hash(
        isMaintenanceActive,
        message,
        isLoading,
        errorMessage,
        lastChecked,
        Object.hashAll(exceptionalUsers),
      );

  @override
  String toString() {
    return 'MaintenanceModeState(active: $isMaintenanceActive, loading: $isLoading, error: $errorMessage, msg: $message)';
  }
}
