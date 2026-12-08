import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/core/errors/app_error.dart';
import 'package:leadlens_enterprise_app/core/theme/app_theme.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/autodialer_api_models.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/providers/autodialer_providers.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/widgets/stop_session_bottom_sheet.dart';

void main() {
  final meResponse = AutodialerMeResponse(
    eligible: true,
    pauseReasons: ['Tea Break', 'Lunch', 'Team Huddle', 'Other'],
  );

  const mockPauseReasons = [
    PauseReason(id: 1, name: 'Tea Break', slug: 'tea_break', requiresNotes: false),
    PauseReason(id: 2, name: 'Lunch', slug: 'lunch', requiresNotes: false),
    PauseReason(id: 3, name: 'Team Huddle', slug: 'team_huddle', requiresNotes: false),
    PauseReason(id: 4, name: 'Other', slug: 'other', requiresNotes: true),
  ];

  Widget createWidget({required int sessionId}) {
    return ProviderScope(
      overrides: [
        autodialerMeProvider(null).overrideWith((ref) => Future.value(meResponse)),
        pauseReasonsProvider.overrideWith((ref) => Future.value(mockPauseReasons)),
      ],
      child: MaterialApp(
        theme: AppTheme.dark,
        home: Scaffold(
          body: SingleChildScrollView(
            child: StopSessionBottomSheet(sessionId: sessionId),
          ),
        ),
      ),
    );
  }

  testWidgets('StopSessionBottomSheet renders server reasons and explanation', (tester) async {
    await tester.pumpWidget(createWidget(sessionId: 101));
    await tester.pumpAndSettle();

    expect(find.text('Stop Calling'), findsOneWidget);
    expect(
      find.text('Calling stops after the current call finishes.'),
      findsOneWidget,
    );
    expect(find.text('Tea Break'), findsOneWidget);
    expect(find.text('Lunch'), findsOneWidget);
    expect(find.text('Team Huddle'), findsOneWidget);
    expect(find.text('Other'), findsOneWidget);
  });

  testWidgets('StopSessionBottomSheet validates reason selection', (tester) async {
    await tester.pumpWidget(createWidget(sessionId: 101));
    await tester.pumpAndSettle();

    // Confirm button without selecting a reason
    final confirmBtn = find.text('Confirm Stop');
    expect(confirmBtn, findsOneWidget);
    await tester.tap(confirmBtn);
    await tester.pumpAndSettle();

    expect(find.text('Please select a reason to stop.'), findsOneWidget);
  });

  testWidgets('StopSessionBottomSheet requires notes when Other is selected', (tester) async {
    await tester.pumpWidget(createWidget(sessionId: 101));
    await tester.pumpAndSettle();

    // Tap 'Other'
    await tester.tap(find.text('Other'));
    await tester.pumpAndSettle();

    expect(find.text('Notes (Required)'), findsOneWidget);
    expect(find.byType(TextField), findsOneWidget);

    // Tap confirm with empty notes
    await tester.tap(find.text('Confirm Stop'));
    await tester.pumpAndSettle();

    expect(find.text('Please provide notes when selecting "Other".'), findsOneWidget);

    // Enter notes
    await tester.enterText(find.byType(TextField), 'Doctor appointment');
    await tester.pumpAndSettle();

    expect(find.text('Doctor appointment'), findsOneWidget);
  });

  testWidgets(
      'StopSessionBottomSheet falls back to default reasons without crash when autodialerMeProvider fails with NetworkError',
      (tester) async {
    const mockFallbackReasons = [
      PauseReason(id: 1, name: 'Tea Break', slug: 'tea_break', requiresNotes: false),
      PauseReason(id: 2, name: 'Meeting', slug: 'meeting', requiresNotes: false),
      PauseReason(id: 3, name: 'Network Issue', slug: 'network_issue', requiresNotes: false),
    ];

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          autodialerMeProvider(null).overrideWith((ref) => Future.error(
                const NetworkError(message: 'Unable to connect. Please check your internet connection.'),
              )),
          pauseReasonsProvider.overrideWith((ref) => Future.value(mockFallbackReasons)),
        ],
        child: MaterialApp(
          theme: AppTheme.dark,
          home: const Scaffold(
            body: SingleChildScrollView(
              child: StopSessionBottomSheet(sessionId: 101),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Stop Calling'), findsOneWidget);
    expect(find.text('Tea Break'), findsOneWidget);
    expect(find.text('Meeting'), findsOneWidget);
    expect(find.text('Network Issue'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
