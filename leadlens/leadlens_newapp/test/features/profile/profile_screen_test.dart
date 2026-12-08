import 'package:leadlens_enterprise_app/features/autodialer/domain/models/autodialer_api_models.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/providers/stats_providers.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/core/errors/app_error.dart';
import 'package:leadlens_enterprise_app/core/theme/app_theme.dart';
import 'package:leadlens_enterprise_app/core/widgets/app_error_view.dart';
import 'package:leadlens_enterprise_app/core/widgets/app_side_panel.dart';
import 'package:leadlens_enterprise_app/features/profile/data/repositories/profile_repository.dart';
import 'package:leadlens_enterprise_app/features/profile/domain/models/organization_profile.dart';
import 'package:leadlens_enterprise_app/features/profile/domain/models/profile_data.dart';
import 'package:leadlens_enterprise_app/features/profile/domain/models/user_profile.dart';
import 'package:leadlens_enterprise_app/features/profile/presentation/providers/profile_providers.dart';
import 'package:leadlens_enterprise_app/features/profile/presentation/screens/my_profile_screen.dart';

class MockProfileRepository implements ProfileRepository {
  ProfileData? stubData;
  Object? stubError;
  int fetchCount = 0;

  @override
  Future<ProfileData> getProfileData() async {
    fetchCount++;
    if (stubError != null) throw stubError!;
    return stubData!;
  }
}

void main() {
  const sampleProfile = ProfileData(
    user: UserProfile(
      userId: '1',
      orgCode: 'ORG1001',
      role: 'super_admin',
    ),
    organization: OrganizationProfile(
      orgCode: 'ORG1001',
      orgName: 'Shoption',
      status: 'active',
    ),
  );

  Widget createProfileWidget(MockProfileRepository mockRepo) {
    return ProviderScope(
      overrides: [
        profileRepositoryProvider.overrideWithValue(mockRepo),
        mobileStatsProvider.overrideWith((ref) => Future.value(const MobileStatsResponse(
              range: {'from': '2026-11-06', 'to': '2026-11-06'},
              totals: MobileStatsTotals(
                totalCalls: 50,
                incoming: 22,
                outgoing: 28,
                answered: 41,
                missed: 9,
                respondedCalls: 7,
                unrespondedCalls: 2,
                talkTimeSeconds: 4500,
              ),
              dialerTotals: MobileDialerTotals(
                totalSessions: 2,
                callsPlaced: 20,
              ),
            ))),
      ],
      child: MaterialApp(
        theme: AppTheme.dark,
        routes: {
          '/profile': (_) => const MyProfileScreen(),
          '/dashboard': (_) => const Scaffold(body: Text('Dashboard Route')),
          '/login': (_) => const Scaffold(body: Text('Login Route')),
        },
        home: const MyProfileScreen(),
      ),
    );
  }

  group('MyProfileScreen Widget Tests', () {
    testWidgets('renders all four required profile fields on success', (tester) async {
      final mockRepo = MockProfileRepository()..stubData = sampleProfile;

      await tester.pumpWidget(createProfileWidget(mockRepo));
      await tester.pumpAndSettle();

      // Heading in AppBar
      expect(find.widgetWithText(AppBar, 'My Profile'), findsOneWidget);

      // Four fields labels and values:
      expect(find.text('Organization Code'), findsOneWidget);
      expect(find.text('ORG1001'), findsWidgets);

      expect(find.text('Role'), findsOneWidget);
      expect(find.text('super_admin'), findsWidgets);

      expect(find.text('Organization Name'), findsOneWidget);
      expect(find.text('Shoption'), findsWidgets);

      expect(find.text('Organization Status'), findsOneWidget);
      expect(find.text('ACTIVE'), findsWidgets);
    });

    testWidgets('renders AppErrorView with retry button when fetch fails', (tester) async {
      final mockRepo = MockProfileRepository()
        ..stubError = const NetworkError();

      await tester.pumpWidget(createProfileWidget(mockRepo));
      await tester.pumpAndSettle();

      expect(find.byType(AppErrorView), findsOneWidget);
      expect(find.text('Profile Unavailable'), findsOneWidget);

      // Now fix stub and tap Try Again
      mockRepo.stubError = null;
      mockRepo.stubData = sampleProfile;

      await tester.tap(find.widgetWithText(ElevatedButton, 'Try Again'));
      await tester.pumpAndSettle();

      // Verified retry successfully loads data
      expect(find.text('Shoption'), findsWidgets);
    });

    testWidgets('responsive layout renders AppSidePanel on wide screens', (tester) async {
      final mockRepo = MockProfileRepository()..stubData = sampleProfile;

      // Set tablet/desktop screen size (width >= 800)
      tester.view.physicalSize = const Size(1024, 768);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(createProfileWidget(mockRepo));
      await tester.pumpAndSettle();

      // Persistent AppSidePanel should be visible directly in tree
      expect(find.byType(AppSidePanel), findsOneWidget);
    });
  });
}
