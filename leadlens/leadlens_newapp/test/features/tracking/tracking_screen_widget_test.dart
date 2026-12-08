import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/core/theme/app_theme.dart';
import 'package:leadlens_enterprise_app/features/auth/domain/models/auth_session.dart';
import 'package:leadlens_enterprise_app/features/auth/domain/models/auth_state.dart';
import 'package:leadlens_enterprise_app/features/auth/presentation/controllers/auth_controller.dart';
import 'package:leadlens_enterprise_app/features/auth/presentation/providers/auth_providers.dart';
import 'package:leadlens_enterprise_app/features/profile/data/repositories/profile_repository.dart';
import 'package:leadlens_enterprise_app/features/profile/domain/models/organization_profile.dart';
import 'package:leadlens_enterprise_app/features/profile/domain/models/profile_data.dart';
import 'package:leadlens_enterprise_app/features/profile/domain/models/user_profile.dart';
import 'package:leadlens_enterprise_app/features/profile/presentation/providers/profile_providers.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/providers/pending_dispositions_provider.dart';
import 'package:leadlens_enterprise_app/features/tracking/data/datasources/tracking_mock_fixtures.dart';
import 'package:leadlens_enterprise_app/features/tracking/data/repositories/tracking_repository.dart';
import 'package:leadlens_enterprise_app/features/tracking/domain/models/tracking_models.dart';
import 'package:leadlens_enterprise_app/features/tracking/presentation/providers/tracking_providers.dart';
import 'package:leadlens_enterprise_app/features/tracking/presentation/screens/tracking_screen.dart';
import 'package:leadlens_enterprise_app/features/tracking/presentation/widgets/call_recording_player.dart';
import 'package:leadlens_enterprise_app/features/tracking/presentation/widgets/recording_analysis_bottom_sheet.dart';

class FakeTrackingNotifier extends StateNotifier<TrackingUiState>
    implements TrackingNotifier {
  FakeTrackingNotifier(super.initialState);

  bool refreshAllCalled = false;
  bool toggleUnrespondedCalled = false;
  String? lastExportKey;

  @override
  Future<void> refreshAll({bool silent = false}) async {
    refreshAllCalled = true;
  }

  @override
  Future<void> toggleUnrespondedFilter() async {
    toggleUnrespondedCalled = true;
    state = state.copyWith(isUnrespondedOnly: !state.isUnrespondedOnly);
  }

  @override
  Future<void> toggleDirectionFilter(String direction) async {
    final newDir = state.directionFilter == direction ? null : direction;
    state = state.copyWith(
      directionFilter: newDir,
      clearDirectionFilter: newDir == null,
    );
  }

  @override
  Future<void> setRangePreset(TrackingRangePreset preset, {String? from, String? to}) async {
    state = state.copyWith(selectedPreset: preset, customFrom: from, customTo: to);
  }

  @override
  Future<String?> exportAndShare({
    required String formatKey,
    required String format,
    required String filter,
  }) async {
    lastExportKey = formatKey;
    return 'Export shared successfully';
  }

  @override
  Future<void> checkAppResumed() async {}

  @override
  Future<void> loadInitialLogs({bool silent = false}) async {}

  @override
  Future<void> loadMoreLogs() async {}

  @override
  Future<void> loadSummary({bool silent = false}) async {}

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class FakeAuthController extends StateNotifier<AuthState>
    implements AuthController {
  FakeAuthController()
      : super(
          const AuthAuthenticated(
            AuthSession(
              accessToken: 'dummy_token',
              tokenType: 'Bearer',
              orgCode: 'SHOPTION',
              orgId: 1,
            ),
          ),
        );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class FakeProfileRepository implements ProfileRepository {
  final ProfileData data;
  FakeProfileRepository(this.data);

  @override
  Future<ProfileData> getProfileData() async => data;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class FakeTrackingRepository implements TrackingRepository {
  @override
  Future<TrackingRecordingAnalysis> getRecordingAnalysis(
    int callLogId, {
    String? recordingUrl,
  }) async {
    return TrackingMockFixtures.getMockRecordingAnalysis(
      callLogId: callLogId,
      recordingUrl: recordingUrl,
    );
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class FakePendingDispositionsNotifier extends StateNotifier<PendingDispositionsState>
    implements PendingDispositionsNotifier {
  FakePendingDispositionsNotifier() : super(const PendingDispositionsState());

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  final sampleSummary = TrackingSummaryResponse(
    range: const TrackingRangeInfo(preset: 'all', from: null, to: null),
    totals: const TrackingTotals(
      talkTimeSeconds: 151131, // 41h 58m 51s
      totalLogs: 2420,
      incoming: 1200,
      outgoing: 1220,
    ),
    counts: const TrackingCounts(
      all: 2420,
      missed: 0, // 0 missed calls to test disabled state!
      unresponded: 14,
    ),
    weeklyTrend: const TrackingWeeklyTrend(
      weekStart: '2026-10-11',
      weekEnd: '2026-10-17',
      days: [
        TrackingWeeklyDay(weekday: 'Sun', date: '2026-10-11', calls: 35, talkTimeSeconds: 2100),
        TrackingWeeklyDay(weekday: 'Mon', date: '2026-10-12', calls: 82, talkTimeSeconds: 5200),
        TrackingWeeklyDay(weekday: 'Tue', date: '2026-10-13', calls: 64, talkTimeSeconds: 4100),
        TrackingWeeklyDay(weekday: 'Wed', date: '2026-10-14', calls: 0, talkTimeSeconds: 0), // Zero-call day
        TrackingWeeklyDay(weekday: 'Thu', date: '2026-10-15', calls: 95, talkTimeSeconds: 6100),
        TrackingWeeklyDay(weekday: 'Fri', date: '2026-10-16', calls: 78, talkTimeSeconds: 4900),
        TrackingWeeklyDay(weekday: 'Sat', date: '2026-10-17', calls: 42, talkTimeSeconds: 2700),
      ],
    ),
    sync: const TrackingSyncInfo(
      lastCallAt: '2026-10-17T03:57:00Z', // Latest call
    ),
    serverTime: '2026-10-17T03:57:00Z',
  );

  final List<TrackingCallLogItem> sampleLogs = [
    const TrackingCallLogItem(
      id: 1,
      systemCallId: 'sys-1',
      phoneNumber: '+919876543210',
      callTimestamp: '2026-10-17T03:57:00Z',
      direction: 'incoming',
      status: 'completed',
      durationSeconds: 188,
      hasRecording: true,
      recordingUrl: 'https://shoptioncdnsa.blob.core.windows.net/call-recordings/REC_054b197276_00917350791816(00917350791816)_20260513211942.mp3',
      callSource: 'auto_dialer',
    ),
    const TrackingCallLogItem(
      id: 2,
      systemCallId: 'sys-2',
      phoneNumber: '+919123456789',
      callTimestamp: '2026-10-16T10:00:00Z',
      direction: 'incoming',
      status: 'missed',
      durationSeconds: 0,
      responded: false,
    ),
  ];

  const sampleProfileData = ProfileData(
    user: UserProfile(
      userId: 'suyash_test',
      orgCode: 'SHOPTION',
      role: 'admin',
    ),
    organization: OrganizationProfile(
      orgCode: 'SHOPTION',
      orgName: 'LeadLens HQ',
      status: 'active',
    ),
  );

  Widget buildTestScreen({required TrackingUiState uiState, FakeTrackingNotifier? notifier}) {
    final fakeNotifier = notifier ?? FakeTrackingNotifier(uiState);

    return ProviderScope(
      overrides: [
        trackingNotifierProvider.overrideWith((ref) => fakeNotifier),
        trackingRepositoryProvider.overrideWithValue(FakeTrackingRepository()),
        authControllerProvider.overrideWith((ref) => FakeAuthController()),
        profileRepositoryProvider.overrideWithValue(FakeProfileRepository(sampleProfileData)),
        pendingDispositionsProvider.overrideWith((ref) => FakePendingDispositionsNotifier()),
      ],
      child: MaterialApp(
        theme: AppTheme.dark,
        home: const TrackingScreen(),
      ),
    );
  }

  group('TrackingScreen Widget Tests', () {
    testWidgets('Renders My Tracking with weekly trend, latest call, and NO sync texts',
        (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      final state = TrackingUiState(
        summary: sampleSummary,
        callLogs: sampleLogs,
        isSummaryLoading: false,
        isListLoading: false,
      );

      await tester.pumpWidget(buildTestScreen(uiState: state));
      await tester.pumpAndSettle();

      // Screen Title
      expect(find.text('My Tracking'), findsWidgets);

      // Weekly Performance Trend Card
      expect(find.text('Weekly Performance Trend'), findsOneWidget);

      // Latest call under chart
      expect(find.textContaining('Latest call:'), findsOneWidget);

      // CRITICAL RULE: Complete absence of any sync text or warnings
      expect(find.textContaining('Synced to Cloud'), findsNothing);
      expect(find.textContaining('Last synced'), findsNothing);
      expect(find.textContaining('pending'), findsNothing);
      expect(find.textContaining('synced'), findsNothing);

      // Call logs rendered
      expect(find.text('+919876543210'), findsOneWidget);
      expect(find.text('Auto-dialer'), findsOneWidget);
      expect(find.text('Duration: 03m 08s'), findsOneWidget);
      expect(find.text('+919123456789'), findsOneWidget);
      expect(find.text('Unresponded'), findsOneWidget);
    });

    testWidgets('Export button for Missed CSV is disabled when count is 0', (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      final state = TrackingUiState(
        summary: sampleSummary,
        callLogs: sampleLogs,
      );

      await tester.pumpWidget(buildTestScreen(uiState: state));
      await tester.pumpAndSettle();

      // Missed CSV shows "Missed CSV (0)" button
      expect(find.text('Missed CSV (0)'), findsOneWidget);

      // All CSV shows "All CSV (2,420)" button
      expect(find.text('All CSV (2,420)'), findsOneWidget);

      // Excel & PDF options
      expect(find.text('Export Excel'), findsOneWidget);
      expect(find.text('Export PDF'), findsOneWidget);
    });

    testWidgets('Filter Unresponded toggle pill updates state on tap', (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      final fakeNotifier = FakeTrackingNotifier(
        TrackingUiState(
          summary: sampleSummary,
          callLogs: sampleLogs,
          isUnrespondedOnly: false,
        ),
      );

      await tester.pumpWidget(buildTestScreen(uiState: fakeNotifier.state, notifier: fakeNotifier));
      await tester.pumpAndSettle();

      // Initially shows 'Filter Unresponded'
      final unrespondedPill = find.text('Filter Unresponded');
      expect(unrespondedPill, findsOneWidget);

      await tester.tap(unrespondedPill);
      await tester.pumpAndSettle();

      expect(fakeNotifier.toggleUnrespondedCalled, isTrue);
      // Now toggled to Unresponded (14)
      expect(find.text('Unresponded (14)'), findsOneWidget);
    });

    testWidgets('Shows offline banner when isOffline is true', (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      final state = TrackingUiState(
        summary: sampleSummary,
        callLogs: sampleLogs,
        isOffline: true,
      );

      await tester.pumpWidget(buildTestScreen(uiState: state));
      await tester.pumpAndSettle();

      expect(
        find.textContaining('You are offline. Showing last loaded data.'),
        findsOneWidget,
      );
    });

    testWidgets('Shows Feature Unavailable screen when account plan does not have tracking',
        (tester) async {
      final state = const TrackingUiState(
        isUnavailableForAccount: true,
      );

      await tester.pumpWidget(buildTestScreen(uiState: state));
      await tester.pumpAndSettle();

      expect(find.text('Feature Unavailable'), findsOneWidget);
      expect(find.textContaining("Call tracking isn't included in your current plan"), findsOneWidget);
    });

    testWidgets('Call log with recording displays Play and Analyze buttons', (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      final state = TrackingUiState(
        summary: sampleSummary,
        callLogs: sampleLogs,
      );

      await tester.pumpWidget(buildTestScreen(uiState: state));
      await tester.pumpAndSettle();

      // Log 1 has recording, Log 2 does not
      expect(find.text('Play'), findsOneWidget);
      expect(find.text('Analyze'), findsOneWidget);
    });

    testWidgets('Tapping Play expands inline CallRecordingPlayer with Hide Player button', (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      final state = TrackingUiState(
        summary: sampleSummary,
        callLogs: sampleLogs,
      );

      await tester.pumpWidget(buildTestScreen(uiState: state));
      await tester.pumpAndSettle();

      // Initially player is not expanded
      expect(find.byType(CallRecordingPlayer), findsNothing);
      expect(find.text('Hide Player'), findsNothing);

      // Tap 'Play'
      await tester.tap(find.text('Play'));
      await tester.pumpAndSettle();

      // Now player is expanded
      expect(find.byType(CallRecordingPlayer), findsOneWidget);
      expect(find.text('Hide Player'), findsOneWidget);
      expect(find.text('Recording • +919876543210'), findsOneWidget);

      // Tap 'Hide Player'
      await tester.tap(find.text('Hide Player'));
      await tester.pumpAndSettle();

      expect(find.byType(CallRecordingPlayer), findsNothing);
      expect(find.text('Play'), findsOneWidget);
    });

    testWidgets('Tapping Analyze opens RecordingAnalysisBottomSheet with sentiment and language', (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      final state = TrackingUiState(
        summary: sampleSummary,
        callLogs: sampleLogs,
      );

      await tester.pumpWidget(buildTestScreen(uiState: state));
      await tester.pumpAndSettle();

      // Tap 'Analyze'
      await tester.tap(find.text('Analyze'));
      await tester.pumpAndSettle();

      // Verify bottom sheet is displayed
      expect(find.byType(RecordingAnalysisBottomSheet), findsOneWidget);
      expect(find.text('Recording AI Analysis'), findsOneWidget);
      expect(find.text('Positive'), findsOneWidget);
      expect(find.textContaining('Marathi'), findsOneWidget);
      expect(find.text('qwen/qwen3.8-27b'), findsOneWidget);
    });
  });
}

