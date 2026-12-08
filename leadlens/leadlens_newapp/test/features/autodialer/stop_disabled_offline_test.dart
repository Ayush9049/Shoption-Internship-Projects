import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/core/errors/app_error.dart';
import 'package:leadlens_enterprise_app/core/network/network_info.dart';
import 'package:leadlens_enterprise_app/core/theme/app_theme.dart';
import 'package:leadlens_enterprise_app/features/autodialer/data/repositories/autodialer_repository.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/autodialer_api_models.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/campaign.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/providers/active_session_provider.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/providers/autodialer_providers.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/widgets/campaign_card.dart';

class FakeOfflineNetworkInfo implements NetworkInfo {
  @override
  Future<bool> get isConnected async => false;
}

class FakeOfflineRepo implements AutodialerRepository {
  @override
  Future<ActiveSessionSyncResponse> syncActiveSession({int? campaignId}) async {
    return const ActiveSessionSyncResponse(hasActiveSession: false);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  test('ActiveSessionNotifier throws NetworkError when offline', () async {
    final container = ProviderContainer(
      overrides: [
        networkInfoProvider.overrideWithValue(FakeOfflineNetworkInfo()),
        autodialerRepositoryProvider.overrideWithValue(FakeOfflineRepo()),
      ],
    );
    addTearDown(container.dispose);

    final notifier = container.read(activeSessionNotifierProvider.notifier);

    await expectLater(
      notifier.pauseSession(sessionId: 101, reason: 'Lunch'),
      throwsA(isA<NetworkError>().having(
        (e) => e.message,
        'message',
        'Needs an internet connection',
      )),
    );

    await expectLater(
      notifier.resumeSession(sessionId: 101),
      throwsA(isA<NetworkError>().having(
        (e) => e.message,
        'message',
        'Needs an internet connection',
      )),
    );
  });

  testWidgets('CampaignCard Stop button triggers offline warning when isOnline is false', (tester) async {
    bool stopCallbackCalled = false;

    const runningCampaign = Campaign(
      id: 1,
      name: 'Active Outreach Campaign',
      status: 'active',
    );

    final activeSession = ActiveSessionDetail(
      sessionId: 88,
      status: 'running',
      campaignId: 1,
      startedAt: DateTime.parse('2026-10-15T10:00:00Z'),
    );

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.dark,
        home: Scaffold(
          body: SingleChildScrollView(
            child: CampaignCard(
              campaign: runningCampaign,
              activeSession: activeSession,
              isOnline: false, // OFFLINE
              canPause: true,
              canResume: false,
              onStop: () {
                stopCallbackCalled = true;
              },
            ),
          ),
        ),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));

    final stopBtn = find.text('Stop Calling');
    expect(stopBtn, findsOneWidget);

    await tester.tap(stopBtn);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));

    // The callback must NOT have been called
    expect(stopCallbackCalled, isFalse);

    // The SnackBar warning must be shown
    expect(find.text('Needs an internet connection'), findsOneWidget);
  });
}
