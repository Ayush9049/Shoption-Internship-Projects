import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/main.dart';

void main() {
  testWidgets('LeadLensApp renders without errors', (WidgetTester tester) async {
    await tester.pumpWidget(
      const ProviderScope(child: LeadLensApp()),
    );
    // Verify the splash scaffold is present
    expect(find.byType(Scaffold), findsOneWidget);
  });
}
