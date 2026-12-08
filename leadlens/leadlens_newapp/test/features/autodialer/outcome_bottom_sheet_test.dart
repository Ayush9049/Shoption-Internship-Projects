import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/core/theme/app_theme.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/autodialer_enums.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/lead_item.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/state_machine/dialer_state.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/widgets/outcome_bottom_sheet.dart';

void main() {
  final testLead = LeadItem(
    id: 1,
    campaignId: 10,
    firstName: 'Sarah',
    lastName: 'Connor',
    phone: '+15550001111',
    status: 'pending',
    attemptCount: 1,
  );

  final testResult = CallAttemptResult(
    durationSeconds: 45,
    callStartedAt: DateTime.utc(2026, 10, 14, 10, 0, 0),
    callEndedAt: DateTime.utc(2026, 10, 14, 10, 0, 45),
  );

  Widget createWidget({
    required void Function({
      required CallCategory category,
      String? subReason,
      String? disposition,
      String? notes,
      DateTime? callbackRequestedAt,
    }) onSubmit,
    int gapSeconds = 5,
    bool isSaving = false,
  }) {
    return MaterialApp(
      theme: AppTheme.light,
      home: Scaffold(
        body: SingleChildScrollView(
          child: OutcomeBottomSheet(
            lead: testLead,
            callResult: testResult,
            gapSecondsRemaining: gapSeconds,
            isSaving: isSaving,
            onSubmit: onSubmit,
          ),
        ),
      ),
    );
  }

  testWidgets('OutcomeBottomSheet renders lead info and app_timer duration', (tester) async {
    await tester.pumpWidget(createWidget(
      onSubmit: ({
        required CallCategory category,
        DateTime? callbackRequestedAt,
        String? disposition,
        String? notes,
        String? subReason,
      }) {},
    ));

    expect(find.text('Sarah Connor'), findsOneWidget);
    expect(find.text('+15550001111'), findsOneWidget);
    expect(find.text('45s (app_timer)'), findsOneWidget);
    expect(find.text('Did you speak with the customer?'), findsOneWidget);
    expect(find.text('Yes, Connected'), findsOneWidget);
    expect(find.text('No, Not Connected'), findsOneWidget);
  });

  testWidgets('OutcomeBottomSheet selecting Yes reveals dispositions and submits connected outcome', (tester) async {
    CallCategory? submittedCategory;
    String? submittedDisposition;

    await tester.pumpWidget(createWidget(
      onSubmit: ({
        required CallCategory category,
        DateTime? callbackRequestedAt,
        String? disposition,
        String? notes,
        String? subReason,
      }) {
        submittedCategory = category;
        submittedDisposition = disposition;
      },
    ));

    // Tap "Yes, Connected"
    await tester.tap(find.text('Yes, Connected'));
    await tester.pumpAndSettle();

    expect(find.text('Select Call Disposition:'), findsOneWidget);
    expect(find.text('Interested'), findsOneWidget);

    // Tap "Interested" chip
    await tester.tap(find.text('Interested'));
    await tester.pumpAndSettle();

    // Tap Submit
    final submitButton = find.widgetWithText(ElevatedButton, 'Save Outcome & Proceed');
    expect(submitButton, findsOneWidget);
    await tester.ensureVisible(submitButton);
    await tester.tap(submitButton);
    await tester.pumpAndSettle();

    expect(submittedCategory, CallCategory.connected);
    expect(submittedDisposition, 'interested');
  });

  testWidgets('OutcomeBottomSheet selecting No reveals not connected reasons and submits', (tester) async {
    CallCategory? submittedCategory;
    String? submittedSubReason;

    await tester.pumpWidget(createWidget(
      onSubmit: ({
        required CallCategory category,
        DateTime? callbackRequestedAt,
        String? disposition,
        String? notes,
        String? subReason,
      }) {
        submittedCategory = category;
        submittedSubReason = subReason;
      },
    ));

    // Tap "No, Not Connected"
    await tester.tap(find.text('No, Not Connected'));
    await tester.pumpAndSettle();

    expect(find.text('Reason not connected:'), findsOneWidget);
    expect(find.text('Busy'), findsOneWidget);

    // Tap "Busy"
    await tester.tap(find.text('Busy'));
    await tester.pumpAndSettle();

    // Tap Submit
    final submitButton = find.widgetWithText(ElevatedButton, 'Save Outcome & Proceed');
    await tester.ensureVisible(submitButton);
    await tester.tap(submitButton);
    await tester.pumpAndSettle();

    expect(submittedCategory, CallCategory.notConnected);
    expect(submittedSubReason, 'busy');
  });
}
