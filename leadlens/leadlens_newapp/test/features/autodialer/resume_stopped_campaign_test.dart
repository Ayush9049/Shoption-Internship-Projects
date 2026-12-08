import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/campaign.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/widgets/campaign_card.dart';

void main() {
  group('CampaignCard Resume Calling tests', () {
    testWidgets('Renders Resume Calling when campaign has paused session', (tester) async {
      bool resumed = false;

      final campaign = Campaign(
        id: 10,
        name: 'FaceBook Campaign',
        status: 'ongoing',
        callingWindow: const CallingWindowInfo(
          callingHoursStart: '10:00',
          callingHoursEnd: '21:00',
          timezone: 'Asia/Kolkata',
          isOpenNow: true,
        ),
        mySession: CampaignSessionSummaryItem(
          sessionId: 101,
          status: 'paused',
          startedAt: DateTime.now().subtract(const Duration(minutes: 30)),
          pausedAt: DateTime.now().subtract(const Duration(minutes: 5)),
        ),
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: CampaignCard(
              campaign: campaign,
              activeSession: null,
              canResume: true,
              isOnline: true,
              onResume: () {
                resumed = true;
              },
            ),
          ),
        ),
      );

      // Verify "Stopped" badge and "Resume Calling" button are present
      expect(find.text('Stopped'), findsOneWidget);
      expect(find.text('Resume Calling'), findsOneWidget);

      // Tap Resume Calling
      await tester.tap(find.text('Resume Calling'));
      await tester.pump();

      expect(resumed, isTrue);
    });

    testWidgets('Shows loading spinner on Resume Calling when isActionLoading is true', (tester) async {
      final campaign = Campaign(
        id: 10,
        name: 'FaceBook Campaign',
        status: 'ongoing',
        callingWindow: const CallingWindowInfo(
          callingHoursStart: '10:00',
          callingHoursEnd: '21:00',
          timezone: 'Asia/Kolkata',
          isOpenNow: true,
        ),
        mySession: CampaignSessionSummaryItem(
          sessionId: 101,
          status: 'paused',
          startedAt: DateTime.now().subtract(const Duration(minutes: 30)),
          pausedAt: DateTime.now().subtract(const Duration(minutes: 5)),
        ),
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: CampaignCard(
              campaign: campaign,
              activeSession: null,
              canResume: true,
              isOnline: true,
              isActionLoading: true,
              onResume: () {},
            ),
          ),
        ),
      );

      // CircularProgressIndicator should be rendered
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });
  });
}
