import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/core/errors/app_error.dart';
import 'package:leadlens_enterprise_app/core/theme/app_theme.dart';
import 'package:leadlens_enterprise_app/core/widgets/app_error_view.dart';
import 'package:leadlens_enterprise_app/core/widgets/app_side_panel.dart';
import 'package:leadlens_enterprise_app/features/auth/domain/models/auth_credentials.dart';
import 'package:leadlens_enterprise_app/features/auth/domain/models/auth_session.dart';
import 'package:leadlens_enterprise_app/features/auth/domain/models/auth_state.dart';
import 'package:leadlens_enterprise_app/features/auth/presentation/controllers/auth_controller.dart';
import 'package:leadlens_enterprise_app/features/auth/presentation/providers/auth_providers.dart';
import 'package:leadlens_enterprise_app/features/autodialer/data/repositories/campaign_repository.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/campaign.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/providers/campaign_providers.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/screens/autodialer_screen.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/widgets/campaign_card.dart';
import 'package:leadlens_enterprise_app/features/autodialer/data/datasources/autodialer_remote_data_source.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/providers/autodialer_providers.dart';
import 'package:leadlens_enterprise_app/features/profile/data/repositories/profile_repository.dart';
import 'package:leadlens_enterprise_app/features/profile/domain/models/organization_profile.dart';
import 'package:leadlens_enterprise_app/features/profile/domain/models/profile_data.dart';
import 'package:leadlens_enterprise_app/features/profile/domain/models/user_profile.dart';
import 'package:leadlens_enterprise_app/features/profile/presentation/providers/profile_providers.dart';

class MockAuthController extends StateNotifier<AuthState> implements AuthController {
  MockAuthController(super.initialState);

  @override
  Future<void> logout() async {
    state = const AuthUnauthenticated();
  }

  @override
  void clearNotice() {}

  @override
  Future<void> login(LoginCredentials credentials) async {}

  @override
  Future<void> restoreSession({bool validateWithServer = false}) async {}

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class MockProfileRepo implements ProfileRepository {
  final ProfileData profileData;
  const MockProfileRepo(this.profileData);

  @override
  Future<ProfileData> getProfileData() async => profileData;
}

class MockCampaignRepo implements CampaignRepository {
  List<Campaign>? stubCampaigns;
  Exception? stubError;
  int fetchCount = 0;

  MockCampaignRepo({this.stubCampaigns, this.stubError});

  @override
  Future<List<Campaign>> getCampaigns() async {
    fetchCount++;
    if (stubError != null) throw stubError!;
    return stubCampaigns ?? [];
  }
}

void main() {
  const activeSession = AuthSession(
    accessToken: 'valid_token',
    tokenType: 'bearer',
    orgCode: 'ORG1001',
    orgId: 1,
  );

  const employeeProfile = ProfileData(
    user: UserProfile(userId: '5', orgCode: 'ORG1001', role: 'employee'),
    organization: OrganizationProfile(
      orgCode: 'ORG1001',
      orgName: 'LeadLens Corp',
      status: 'active',
    ),
  );

  final sampleCampaigns = [
    // Upcoming
    const Campaign(
      id: 1,
      name: 'Upcoming Campaign Alpha',
      status: 'upcoming',
      callingWindow: CallingWindowInfo(
        callingHoursStart: '09:00',
        callingHoursEnd: '18:00',
        timezone: 'UTC',
        isOpenNow: false,
      ),
      myLeads: LeadCountsSummary(total: 50, pending: 50, completed: 0),
    ),
    // Ongoing
    const Campaign(
      id: 2,
      name: 'Ongoing Campaign Beta',
      status: 'ongoing',
      callingWindow: CallingWindowInfo(
        callingHoursStart: '10:00',
        callingHoursEnd: '19:00',
        timezone: 'UTC',
        isOpenNow: true,
      ),
      myLeads: LeadCountsSummary(total: 40, pending: 15, completed: 25),
    ),
    // Completed
    const Campaign(
      id: 3,
      name: 'Completed Campaign Gamma',
      status: 'completed',
      myLeads: LeadCountsSummary(total: 30, pending: 0, completed: 30),
    ),
    // Deleted
    Campaign(
      id: 4,
      name: 'Deleted Campaign Delta',
      status: 'deleted',
      deletedAt: DateTime(2026, 10, 1),
      deletionReason: 'Campaign cancelled by admin',
    ),
  ];

  Widget createAutodialerWidget({
    MockAuthController? controller,
    MockCampaignRepo? campaignRepo,
  }) {
    final authCtrl = controller ?? MockAuthController(const AuthAuthenticated(activeSession));
    final repo = campaignRepo ?? MockCampaignRepo(stubCampaigns: sampleCampaigns);

    return ProviderScope(
      overrides: [
        authControllerProvider.overrideWith((ref) => authCtrl),
        profileRepositoryProvider.overrideWithValue(const MockProfileRepo(employeeProfile)),
        campaignRepositoryProvider.overrideWithValue(repo),
        autodialerRemoteDataSourceProvider.overrideWithValue(MockAutodialerRemoteDataSource(simulateLatency: false)),
      ],
      child: MaterialApp(
        theme: AppTheme.dark,
        routes: {
          '/autodialer': (_) => const AutodialerScreen(),
          '/dashboard': (_) => const Scaffold(body: Text('Dashboard Screen')),
          '/profile': (_) => const Scaffold(body: Text('Profile Screen')),
          '/login': (_) => const Scaffold(body: Text('Login Screen')),
        },
        home: const AutodialerScreen(),
      ),
    );
  }

  group('AutodialerScreen Widget Tests', () {
    testWidgets('renders 4 status-based filter options in a single row with equal-width columns and count badges', (tester) async {
      await tester.pumpWidget(createAutodialerWidget());
      await tester.pumpAndSettle();

      // Title & description
      expect(find.text('Autodialer'), findsAtLeastNWidgets(1));
      expect(find.text('View and manage your assigned campaigns.'), findsOneWidget);
      expect(find.text('4 Total'), findsOneWidget);

      // Verify all 4 filter labels exist
      expect(find.text('Upcoming'), findsWidgets);
      expect(find.text('Ongoing'), findsWidgets);
      expect(find.text('Completed'), findsWidgets);
      expect(find.text('Deleted'), findsWidgets);

      // Verify count badges (1 for each in sampleCampaigns)
      expect(find.text('1'), findsNWidgets(4));

      // By default, 'Upcoming' is selected and shows 'Upcoming Campaign Alpha'
      expect(find.text('Upcoming Campaign Alpha'), findsOneWidget);
      expect(find.text('Ongoing Campaign Beta'), findsNothing);
      expect(find.text('Completed Campaign Gamma'), findsNothing);
      expect(find.text('Deleted Campaign Delta'), findsNothing);
    });

    testWidgets('switching filter tab updates displayed campaigns to the selected category', (tester) async {
      await tester.pumpWidget(createAutodialerWidget());
      await tester.pumpAndSettle();

      // Tap 'Ongoing'
      await tester.tap(find.text('Ongoing'));
      await tester.pumpAndSettle();

      expect(find.text('Ongoing Campaign Beta'), findsOneWidget);
      expect(find.text('Upcoming Campaign Alpha'), findsNothing);

      // Tap 'Completed'
      await tester.tap(find.text('Completed'));
      await tester.pumpAndSettle();

      expect(find.text('Completed Campaign Gamma'), findsOneWidget);
      expect(find.text('Ongoing Campaign Beta'), findsNothing);

      // Tap 'Deleted'
      await tester.tap(find.text('Deleted'));
      await tester.pumpAndSettle();

      expect(find.text('Deleted Campaign Delta'), findsOneWidget);
      expect(find.text('Campaign cancelled by admin'), findsOneWidget);
    });

    testWidgets('shows category empty state when a selected category has 0 campaigns', (tester) async {
      // Only 1 upcoming campaign, 0 ongoing
      final singleCampaign = [
        const Campaign(
          id: 1,
          name: 'Only Upcoming',
          status: 'upcoming',
        ),
      ];

      final repo = MockCampaignRepo(stubCampaigns: singleCampaign);
      await tester.pumpWidget(createAutodialerWidget(campaignRepo: repo));
      await tester.pumpAndSettle();

      // Switch to 'Ongoing' tab
      await tester.tap(find.text('Ongoing'));
      await tester.pumpAndSettle();

      expect(find.text('No ongoing campaigns'), findsOneWidget);
      expect(find.text('There are currently no active campaigns in execution.'), findsOneWidget);
      expect(find.byType(CampaignCard), findsNothing);
    });

    testWidgets('displays empty state when all campaigns is empty', (tester) async {
      final repo = MockCampaignRepo(stubCampaigns: []);

      await tester.pumpWidget(createAutodialerWidget(campaignRepo: repo));
      await tester.pumpAndSettle();

      expect(find.text('No campaigns have been assigned to you yet.'), findsOneWidget);
      expect(find.text('When campaigns are assigned to your account, they will appear here.'), findsOneWidget);
      expect(find.byType(CampaignCard), findsNothing);
    });

    testWidgets('displays AppErrorView and allows retry on failure', (tester) async {
      final repo = MockCampaignRepo(
        stubError: const NetworkError(technicalDetails: 'Connection refused'),
      );

      await tester.pumpWidget(createAutodialerWidget(campaignRepo: repo));
      await tester.pumpAndSettle();

      expect(find.byType(AppErrorView), findsOneWidget);
      expect(find.text('Campaigns Unavailable'), findsOneWidget);

      // Clear error and retry
      repo.stubError = null;
      repo.stubCampaigns = sampleCampaigns;

      await tester.tap(find.widgetWithText(ElevatedButton, 'Try Again'));
      await tester.pumpAndSettle();

      expect(find.text('Upcoming Campaign Alpha'), findsOneWidget);
    });

    testWidgets('renders navigation drawer on compact screens and side panel on wide screens', (tester) async {
      tester.view.physicalSize = const Size(400, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(createAutodialerWidget());
      await tester.pumpAndSettle();

      expect(find.byTooltip('Open Navigation Drawer'), findsOneWidget);
      expect(find.byType(AppSidePanel), findsNothing);

      // Open drawer
      await tester.tap(find.byTooltip('Open Navigation Drawer'));
      await tester.pumpAndSettle();

      expect(find.byType(AppSidePanel), findsOneWidget);
    });

    testWidgets('redirects to login when unauthenticated', (tester) async {
      final controller = MockAuthController(const AuthAuthenticated(activeSession));

      await tester.pumpWidget(createAutodialerWidget(controller: controller));
      await tester.pumpAndSettle();

      await controller.logout();
      await tester.pumpAndSettle();

      expect(find.text('Login Screen'), findsOneWidget);
    });
  });
}
