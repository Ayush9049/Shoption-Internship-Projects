import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/repositories/maintenance_repository.dart';
import '../../domain/models/maintenance_mode_state.dart';

/// Provider for MaintenanceRepository instance
final maintenanceRepositoryProvider = Provider<MaintenanceRepository>((ref) {
  return FirebaseMaintenanceRepository();
});

/// Controller managing real-time maintenance status subscription and refresh actions
class MaintenanceController extends StateNotifier<MaintenanceModeState> {
  final MaintenanceRepository repository;
  StreamSubscription<MaintenanceModeState>? _subscription;

  MaintenanceController({required this.repository})
      : super(const MaintenanceModeState.loading()) {
    _startSubscription();
  }

  void _startSubscription() {
    _subscription?.cancel();
    _subscription = repository.watchMaintenanceMode().listen(
      (newState) {
        state = newState;
      },
      onError: (error) {
        state = MaintenanceModeState.error('Connection error: $error');
      },
    );
  }

  /// Manually re-checks the maintenance status (e.g. from user "Check Status Now" tap)
  Future<void> refresh() async {
    // Preserve current knowledge while refreshing or show loading if in error
    if (state.errorMessage != null) {
      state = const MaintenanceModeState.loading();
    }
    final freshState = await repository.checkMaintenanceMode();
    state = freshState;

    // Ensure the stream listener is active
    if (_subscription == null) {
      _startSubscription();
    }
  }

  @override
  void dispose() {
    _subscription?.cancel();
    _subscription = null;
    super.dispose();
  }
}

/// Main StateNotifier provider for maintenance mode
final maintenanceModeProvider =
    StateNotifierProvider<MaintenanceController, MaintenanceModeState>((ref) {
  final repository = ref.watch(maintenanceRepositoryProvider);
  return MaintenanceController(repository: repository);
});

/// Convenience provider returning boolean whether app is in maintenance mode
final isMaintenanceActiveProvider = Provider<bool>((ref) {
  final state = ref.watch(maintenanceModeProvider);
  return state.isMaintenanceActive;
});
