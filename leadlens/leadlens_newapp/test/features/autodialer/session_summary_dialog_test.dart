import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/core/theme/app_theme.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/state_machine/dialer_state.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/widgets/session_summary_dialog.dart';

void main() {
  testWidgets('SessionSummaryDialog renders metrics and dismisses on tap', (tester) async {
    bool dismissed = false;

    const summary = DialerSessionSummary(
      callsMade: 42,
      connected: 28,
      notConnected: 14,
      remainingLeads: 8,
    );

    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.light,
      home: Scaffold(
        body: SessionSummaryDialog(
          title: 'Session Completed',
          message: 'All scheduled leads for this window have been processed.',
          summary: summary,
          onDismiss: () => dismissed = true,
        ),
      ),
    ));

    expect(find.text('Session Completed'), findsOneWidget);
    expect(find.text('All scheduled leads for this window have been processed.'), findsOneWidget);
    expect(find.text('Total Calls Made'), findsOneWidget);
    expect(find.text('42'), findsOneWidget);
    expect(find.text('Connected Calls'), findsOneWidget);
    expect(find.text('28'), findsOneWidget);
    expect(find.text('Not Connected'), findsOneWidget);
    expect(find.text('14'), findsOneWidget);
    expect(find.text('Remaining Leads'), findsOneWidget);
    expect(find.text('8'), findsOneWidget);

    // Tap return button
    await tester.tap(find.text('Return to Campaigns'));
    await tester.pumpAndSettle();

    expect(dismissed, isTrue);
  });
}
