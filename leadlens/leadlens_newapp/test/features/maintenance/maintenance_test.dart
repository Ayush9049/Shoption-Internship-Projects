import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/features/maintenance/data/repositories/maintenance_repository.dart';
import 'package:leadlens_enterprise_app/features/maintenance/domain/models/maintenance_mode_state.dart';
import 'package:leadlens_enterprise_app/features/maintenance/presentation/providers/maintenance_providers.dart';
import 'package:leadlens_enterprise_app/features/maintenance/presentation/screens/maintenance_screen.dart';
import 'package:leadlens_enterprise_app/features/maintenance/presentation/widgets/maintenance_guard.dart';

/// Test mock implementation of [MaintenanceRepository]
class MockMaintenanceRepository implements MaintenanceRepository {
  final StreamController<MaintenanceModeState> _controller =
      StreamController<MaintenanceModeState>.broadcast();

  MaintenanceModeState currentState;
  int checkCallCount = 0;

  MockMaintenanceRepository({
    this.currentState = const MaintenanceModeState.inactive(),
  });

  void emit(MaintenanceModeState state) {
    currentState = state;
    _controller.add(state);
  }

  void emitError(Object error) {
    _controller.addError(error);
  }

  @override
  Stream<MaintenanceModeState> watchMaintenanceMode() async* {
    yield currentState;
    yield* _controller.stream;
  }

  @override
  Future<MaintenanceModeState> checkMaintenanceMode() async {
    checkCallCount++;
    return currentState;
  }

  void dispose() {
    _controller.close();
  }
}

void main() {
  group('MaintenanceModeState', () {
    test('default factories initialize state properly', () {
      const loading = MaintenanceModeState.loading();
      expect(loading.isLoading, isTrue);
      expect(loading.isMaintenanceActive, isFalse);

      const inactive = MaintenanceModeState.inactive();
      expect(inactive.isLoading, isFalse);
      expect(inactive.isMaintenanceActive, isFalse);
      expect(inactive.errorMessage, isNull);

      const active = MaintenanceModeState.active(
        message: 'Upgrade in progress',
        exceptionalUsers: ['admin@shoption.in'],
      );
      expect(active.isLoading, isFalse);
      expect(active.isMaintenanceActive, isTrue);
      expect(active.message, 'Upgrade in progress');
      expect(active.exceptionalUsers, contains('admin@shoption.in'));

      const error = MaintenanceModeState.error('Network timeout');
      expect(error.isLoading, isFalse);
      expect(error.isMaintenanceActive, isFalse);
      expect(error.errorMessage, 'Network timeout');
    });

    test('equality and copyWith work as expected', () {
      const state1 = MaintenanceModeState(
        isMaintenanceActive: true,
        message: 'System upgrade',
      );
      final state2 = state1.copyWith();
      expect(state1, equals(state2));

      final state3 = state1.copyWith(isMaintenanceActive: false);
      expect(state3.isMaintenanceActive, isFalse);
      expect(state1 == state3, isFalse);
    });
  });

  group('MaintenanceGuard Widget & Real-time Integration', () {
    late MockMaintenanceRepository mockRepo;

    setUp(() {
      mockRepo = MockMaintenanceRepository();
    });

    tearDown(() {
      mockRepo.dispose();
    });

    testWidgets('renders regular app content when maintenance mode is false',
        (tester) async {
      mockRepo.currentState = const MaintenanceModeState.inactive();

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            maintenanceRepositoryProvider.overrideWithValue(mockRepo),
          ],
          child: const MaterialApp(
            home: MaintenanceGuard(
              child: Scaffold(
                body: Text('Regular Dashboard Content'),
              ),
            ),
          ),
        ),
      );

      await tester.pump();

      expect(find.text('Regular Dashboard Content'), findsOneWidget);
      expect(find.byType(MaintenanceScreen), findsNothing);
    });

    testWidgets('renders dedicated MaintenanceScreen when maintenance mode is true',
        (tester) async {
      mockRepo.currentState = const MaintenanceModeState.active(
        message: 'Scheduled database indexing in progress.',
      );

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            maintenanceRepositoryProvider.overrideWithValue(mockRepo),
          ],
          child: const MaterialApp(
            home: MaintenanceGuard(
              child: Scaffold(
                body: Text('Regular Dashboard Content'),
              ),
            ),
          ),
        ),
      );

      await tester.pump();

      // Maintenance page should completely replace normal app content
      expect(find.text('Regular Dashboard Content'), findsNothing);
      expect(find.byType(MaintenanceScreen), findsOneWidget);
      expect(find.text("We'll Be Back Soon!"), findsOneWidget);
      expect(find.text('Scheduled database indexing in progress.'), findsOneWidget);
      expect(
        find.text("We're working to improve your experience. Please check back shortly."),
        findsOneWidget,
      );
      expect(find.text('Live Monitor Active'), findsOneWidget);
      expect(find.text('Check Status Now'), findsOneWidget);
    });

    testWidgets('real-time updates dynamically switch from false to true and back to false',
        (tester) async {
      mockRepo.currentState = const MaintenanceModeState.inactive();

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            maintenanceRepositoryProvider.overrideWithValue(mockRepo),
          ],
          child: const MaterialApp(
            home: MaintenanceGuard(
              child: Scaffold(
                body: Text('Main User Interface'),
              ),
            ),
          ),
        ),
      );

      await tester.pump();
      expect(find.text('Main User Interface'), findsOneWidget);
      expect(find.byType(MaintenanceScreen), findsNothing);

      // Real-time update from Firestore: switches to true
      mockRepo.emit(const MaintenanceModeState.active(
        message: 'Emergency maintenance underway.',
      ));
      await tester.pump();

      // Immediately reflects maintenance mode without page refresh
      expect(find.text('Main User Interface'), findsNothing);
      expect(find.byType(MaintenanceScreen), findsOneWidget);
      expect(find.text("We'll Be Back Soon!"), findsOneWidget);
      expect(find.text('Emergency maintenance underway.'), findsOneWidget);

      // Real-time update from Firestore: switches back to false
      mockRepo.emit(const MaintenanceModeState.inactive());
      await tester.pump();

      // Immediately restores normal application interface without reload
      expect(find.text('Main User Interface'), findsOneWidget);
      expect(find.byType(MaintenanceScreen), findsNothing);
    });

    testWidgets('shows controlled loading screen while resolving status',
        (tester) async {
      mockRepo.currentState = const MaintenanceModeState.loading();

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            maintenanceRepositoryProvider.overrideWithValue(mockRepo),
          ],
          child: const MaterialApp(
            home: MaintenanceGuard(
              child: Scaffold(
                body: Text('Regular Content'),
              ),
            ),
          ),
        ),
      );

      await tester.pump();

      // Regular content must NOT flash
      expect(find.text('Regular Content'), findsNothing);
      expect(find.text('Connecting to LeadLens Enterprise...'), findsOneWidget);
    });

    testWidgets('shows fail-safe error view when Firestore read fails and allows retry',
        (tester) async {
      mockRepo.currentState = const MaintenanceModeState.error(
        'Missing or insufficient permissions',
      );

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            maintenanceRepositoryProvider.overrideWithValue(mockRepo),
          ],
          child: const MaterialApp(
            home: MaintenanceGuard(
              child: Scaffold(
                body: Text('Protected Financial Data'),
              ),
            ),
          ),
        ),
      );

      await tester.pump();

      // Does not assume maintenance is false on error; blocks content
      expect(find.text('Protected Financial Data'), findsNothing);
      expect(find.text('System Status Unavailable'), findsOneWidget);
      expect(find.text('Retry Connection'), findsOneWidget);

      // Tap retry
      await tester.tap(find.text('Retry Connection'));
      await tester.pump();

      expect(mockRepo.checkCallCount, greaterThan(0));
    });
  });
}
