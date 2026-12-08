import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/core/theme/app_theme.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/widgets/session_action_bottom_sheet.dart';

void main() {
  Widget createWidget({
    required SessionActionType actionType,
    required List<String> reasons,
    String? pauseLimitErrorMessage,
    required void Function(String reason, String? notes) onConfirm,
  }) {
    return MaterialApp(
      theme: AppTheme.light,
      home: Scaffold(
        body: SingleChildScrollView(
          child: SessionActionBottomSheet(
            actionType: actionType,
            reasons: reasons,
            pauseLimitErrorMessage: pauseLimitErrorMessage,
            onConfirm: onConfirm,
          ),
        ),
      ),
    );
  }

  testWidgets('SessionActionBottomSheet renders reasons and enables submission for pause', (tester) async {
    String? confirmedReason;
    String? confirmedNotes;

    await tester.pumpWidget(createWidget(
      actionType: SessionActionType.pause,
      reasons: ['Coffee Break', 'Lunch', 'System Issue', 'Other'],
      onConfirm: (reason, notes) {
        confirmedReason = reason;
        confirmedNotes = notes;
      },
    ));

    expect(find.text('Coffee Break'), findsOneWidget);

    // Tap 'Coffee Break'
    await tester.tap(find.text('Coffee Break'));
    await tester.pumpAndSettle();

    // Confirm button should be enabled
    final confirmButton = find.byType(ElevatedButton);
    expect(confirmButton, findsOneWidget);
    await tester.ensureVisible(confirmButton);
    await tester.tap(confirmButton);
    await tester.pumpAndSettle();

    expect(confirmedReason, 'Coffee Break');
    expect(confirmedNotes, isNull);
  });

  testWidgets('SessionActionBottomSheet selecting Other requires notes', (tester) async {
    String? confirmedReason;
    String? confirmedNotes;

    await tester.pumpWidget(createWidget(
      actionType: SessionActionType.stop,
      reasons: ['Shift End', 'Other'],
      onConfirm: (reason, notes) {
        confirmedReason = reason;
        confirmedNotes = notes;
      },
    ));

    expect(find.text('Stop Dialing Session'), findsOneWidget);

    // Select Other
    await tester.tap(find.text('Other'));
    await tester.pumpAndSettle();

    // Enter notes
    await tester.enterText(find.byType(TextField), 'Emergency doctor appointment');
    await tester.pumpAndSettle();

    // Tap confirm button
    final confirmButton = find.widgetWithText(ElevatedButton, 'Confirm & Stop Session');
    expect(confirmButton, findsOneWidget);
    await tester.ensureVisible(confirmButton);
    await tester.tap(confirmButton);
    await tester.pumpAndSettle();

    expect(confirmedReason, 'Other');
    expect(confirmedNotes, 'Emergency doctor appointment');
  });

  testWidgets('SessionActionBottomSheet displays PAUSE_LIMIT_REACHED message clearly', (tester) async {
    await tester.pumpWidget(createWidget(
      actionType: SessionActionType.pause,
      reasons: ['Lunch'],
      pauseLimitErrorMessage: 'Daily maximum pause limit reached (5 pauses)',
      onConfirm: (reason, notes) {},
    ));

    expect(find.text('Daily maximum pause limit reached (5 pauses)'), findsOneWidget);
  });
}
