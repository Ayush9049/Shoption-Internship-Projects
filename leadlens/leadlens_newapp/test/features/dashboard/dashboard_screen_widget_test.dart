import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/autodialer_api_models.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/campaign.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/providers/campaign_providers.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/providers/pending_dispositions_provider.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/providers/stats_providers.dart';
import 'package:leadlens_enterprise_app/features/dashboard/screens/dashboard_screen.dart';
import 'package:leadlens_enterprise_app/features/profile/data/repositories/profile_repository.dart';
import 'package:leadlens_enterprise_app/features/profile/domain/models/organization_profile.dart';
import 'package:leadlens_enterprise_app/features/profile/domain/models/profile_data.dart';
import 'package:leadlens_enterprise_app/features/profile/data/datasources/user_phone_settings_storage.dart';
import 'package:leadlens_enterprise_app/features/profile/domain/models/user_profile.dart';
import 'package:leadlens_enterprise_app/features/profile/presentation/providers/company_phone_provider.dart';
import 'package:leadlens_enterprise_app/features/profile/presentation/providers/profile_providers.dart';

class _MockProfileRepo implements ProfileRepository {
  final ProfileData data;
  _MockProfileRepo(this.data);

  @override
  Future<ProfileData> getProfileData() async => data;
}

class _MockCampaignNotifier extends CampaignNotifier {
  @override
  Future<List<Campaign>> build() async => const <Campaign>[];
}

class _MockUserPhoneNotifier extends UserPhoneNotifier {
  @override
  Future<UserPhoneSettings> build() async => const UserPhoneSettings(
        companyPhone: '+919876543210',
        isConfigured: true,
      );
}

void main() {
  testWidgets('DashboardScreen renders Missed Call Resolution and Auto Dialer stats', (tester) async {
    tester.view.physicalSize = const Size(400, 850);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() => tester.view.reset());

    const mockStats = MobileStatsResponse(
      range: {'from': '2026-11-06', 'to': '2026-11-06'},
      totals: MobileStatsTotals(
        totalCalls: 50,
        outgoing: 28,
        incoming: 22,
        answered: 41,
        missed: 9,
        respondedCalls: 7,
        unrespondedCalls: 2,
        talkTimeSeconds: 4500,
        avgDurationSeconds: 109.7,
      ),
      dialerTotals: MobileDialerTotals(
        totalSessions: 2,
        callsPlaced: 20,
      ),
      bySource: {
        'auto_dialer': MobileStatsSourceItem(calls: 20, answered: 16, talkTimeSeconds: 200),
        'manual': MobileStatsSourceItem(calls: 30, answered: 25, talkTimeSeconds: 250),
      },
      byDay: [],
    );

    const mockProfile = ProfileData(
      user: UserProfile(userId: '1', orgCode: 'ORG1001', role: 'agent'),
      organization: OrganizationProfile(
        orgCode: 'ORG1001',
        orgName: 'Gawali Digital Solutions',
        status: 'active',
      ),
    );

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          mobileStatsProvider.overrideWith((ref) => Future.value(mockStats)),
          profileRepositoryProvider.overrideWithValue(_MockProfileRepo(mockProfile)),
          pendingDispositionsCountProvider.overrideWith((ref) => 0),
          campaignNotifierProvider.overrideWith(() => _MockCampaignNotifier()),
          userPhoneProvider.overrideWith(() => _MockUserPhoneNotifier()),
        ],
        child: const MaterialApp(
          home: DashboardScreen(),
        ),
      ),
    );

    await tester.pumpAndSettle();

    // Verify Greeting and Org Header
    expect(find.text('Gawali Digital Solutions 👋'), findsOneWidget);
    expect(find.text('Org: ORG1001'), findsOneWidget);

    // Verify Metric tiles
    expect(find.text('Total Calls'), findsNWidgets(2));
    expect(find.text('50'), findsOneWidget);
    expect(find.text('Answered'), findsNWidgets(2));
    expect(find.text('41'), findsOneWidget);
    expect(find.text('Missed'), findsOneWidget);
    expect(find.text('9'), findsOneWidget);

    // Verify Missed Call Resolution Card
    expect(find.text('Missed Call Resolution'), findsOneWidget);
    expect(find.text('7 Responded'), findsOneWidget);
    expect(find.text('Called back'), findsOneWidget);
    expect(find.text('2 Pending'), findsOneWidget);
    expect(find.text('Callback needed'), findsOneWidget);

    // Verify Auto Dialer Stats
    expect(find.text('Today: 2 Sessions · 20 Calls Placed'), findsOneWidget);
    expect(find.text('2 sessions · 20 placed'), findsOneWidget);
    expect(find.text('Open Auto Dialer'), findsOneWidget);
  });
}
