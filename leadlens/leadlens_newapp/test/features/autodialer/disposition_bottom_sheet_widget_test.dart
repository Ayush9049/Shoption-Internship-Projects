import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/core/theme/app_theme.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/autodialer_api_models.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/widgets/disposition_bottom_sheet.dart';

void main() {
  final sampleItem = PendingDispositionItem(
    callLogId: 501,
    leadId: 201,
    firstName: 'Pooja',
    lastName: 'Sharma',
    phone: '+91 98765 43210',
    city: 'Mumbai',
    campaignName: 'Q4 Outbound Campaign',
    calledAt: DateTime.now().subtract(const Duration(minutes: 10)),
    durationSeconds: 145,
  );

  Widget createWidget({required PendingDispositionItem item}) {
    return ProviderScope(
      child: MaterialApp(
        theme: AppTheme.dark,
        home: Scaffold(
          body: SingleChildScrollView(
            child: DispositionBottomSheet(item: item),
          ),
        ),
      ),
    );
  }

  testWidgets('DispositionBottomSheet renders chips and lead info', (tester) async {
    await tester.pumpWidget(createWidget(item: sampleItem));
    await tester.pumpAndSettle();

    expect(find.text('Call Outcome'), findsOneWidget);
    expect(find.text('Pooja Sharma • +91 98765 43210'), findsOneWidget);
    expect(find.text('Interested'), findsOneWidget);
    expect(find.text('Not Interested'), findsOneWidget);
    expect(find.text('Converted'), findsOneWidget);
    expect(find.text('Callback Requested'), findsOneWidget);
    expect(find.text('Do Not Call'), findsOneWidget);
    expect(find.text('Other'), findsOneWidget);
  });

  testWidgets('DispositionBottomSheet enforces future callback selection for Callback Requested', (tester) async {
    await tester.pumpWidget(createWidget(item: sampleItem));
    await tester.pumpAndSettle();

    // Select Callback Requested
    await tester.tap(find.text('Callback Requested'));
    await tester.pumpAndSettle();

    expect(find.text('Callback Schedule (Future Only)'), findsOneWidget);

    // Try submitting without setting callback datetime
    await tester.tap(find.text('Save Outcome'));
    await tester.pumpAndSettle();

    expect(find.text('Please pick a future callback date and time.'), findsOneWidget);
  });
}
