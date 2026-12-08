import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/core/theme/app_theme.dart';
import 'package:leadlens_enterprise_app/core/widgets/app_confirmation_dialog.dart';
import 'package:leadlens_enterprise_app/core/widgets/app_side_panel.dart';
import 'package:leadlens_enterprise_app/features/auth/domain/models/auth_credentials.dart';
import 'package:leadlens_enterprise_app/features/auth/domain/models/auth_session.dart';
import 'package:leadlens_enterprise_app/features/auth/domain/models/auth_state.dart';
import 'package:leadlens_enterprise_app/features/auth/presentation/controllers/auth_controller.dart';
import 'package:leadlens_enterprise_app/features/auth/presentation/providers/auth_providers.dart';
import 'package:leadlens_enterprise_app/features/profile/data/repositories/profile_repository.dart';
import 'package:leadlens_enterprise_app/features/profile/domain/models/organization_profile.dart';
import 'package:leadlens_enterprise_app/features/profile/domain/models/profile_data.dart';
import 'package:leadlens_enterprise_app/features/profile/domain/models/user_profile.dart';
import 'package:leadlens_enterprise_app/features/profile/presentation/providers/profile_providers.dart';

class FakeNavController extends StateNotifier<AuthState> implements AuthController {
  bool didLogout = false;

  FakeNavController(super.initialState);

  @override
  Future<void> logout() async {
    didLogout = true;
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

class FakeProfileRepo implements ProfileRepository {
  final ProfileData? data;
  const FakeProfileRepo([this.data]);

  @override
  Future<ProfileData> getProfileData() async {
    if (data != null) return data!;
    throw Exception('No profile');
  }
}

void main() {
  const activeSession = AuthSession(
    accessToken: 'test_token',
    tokenType: 'bearer',
    orgCode: 'ORG1001',
    orgId: 1,
  );

  const mockProfile = ProfileData(
    user: UserProfile(userId: '1', orgCode: 'ORG1001', role: 'super_admin'),
    organization: OrganizationProfile(
      orgCode: 'ORG1001',
      orgName: 'Shoption Tech',
      status: 'active',
    ),
  );

  Widget createTestWidget({
    required FakeNavController controller,
    String currentRoute = '/dashboard',
    ProfileRepository? profileRepository,
  }) {
    return ProviderScope(
      overrides: [
        authControllerProvider.overrideWith((ref) => controller),
        profileRepositoryProvider.overrideWithValue(
          profileRepository ?? const FakeProfileRepo(mockProfile),
        ),
      ],
      child: MaterialApp(
        theme: AppTheme.dark,
        routes: {
          '/dashboard': (_) => const Scaffold(body: Text('Dashboard Screen')),
          '/autodialer': (_) => const Scaffold(body: Text('Autodialer Screen')),
          '/profile': (_) => const Scaffold(body: Text('Profile Screen')),
          '/login': (_) => const Scaffold(body: Text('Login Screen')),
        },
        home: Scaffold(
          body: AppSidePanel(currentRoute: currentRoute),
        ),
      ),
    );
  }

  group('AppSidePanel Navigation & Logout Tests (Scenario 11 - 13)', () {
    testWidgets('side panel displays Organization Name when profile is loaded', (tester) async {
      final controller = FakeNavController(const AuthAuthenticated(activeSession));

      await tester.pumpWidget(createTestWidget(controller: controller));
      await tester.pumpAndSettle();

      expect(find.text('My Profile'), findsOneWidget);
      expect(find.text('Sign Out'), findsOneWidget);
      expect(find.text('Dashboard'), findsOneWidget);
      expect(find.text('Shoption Tech'), findsOneWidget);
    });

    testWidgets('side panel falls back to org code if profile data is unavailable', (tester) async {
      final controller = FakeNavController(const AuthAuthenticated(activeSession));

      await tester.pumpWidget(createTestWidget(
        controller: controller,
        profileRepository: const FakeProfileRepo(null),
      ));
      await tester.pumpAndSettle();

      expect(find.text('ORG1001'), findsOneWidget);
      // Non-employee / unavailable role must NOT show Autodialer
      expect(find.text('Autodialer'), findsNothing);
    });

    testWidgets('Autodialer option is visible when role is employee and navigates to /autodialer', (tester) async {
      final controller = FakeNavController(const AuthAuthenticated(activeSession));

      const employeeProfile = ProfileData(
        user: UserProfile(userId: '2', orgCode: 'ORG1001', role: 'employee'),
        organization: OrganizationProfile(
          orgCode: 'ORG1001',
          orgName: 'Shoption Tech',
          status: 'active',
        ),
      );

      await tester.pumpWidget(createTestWidget(
        controller: controller,
        profileRepository: const FakeProfileRepo(employeeProfile),
      ));
      await tester.pumpAndSettle();

      expect(find.text('Autodialer'), findsOneWidget);

      // Tap Autodialer and verify navigation
      await tester.tap(find.text('Autodialer'));
      await tester.pumpAndSettle();
      expect(find.text('Autodialer Screen'), findsOneWidget);
    });

    testWidgets('Autodialer option is NOT visible when role is super_admin', (tester) async {
      final controller = FakeNavController(const AuthAuthenticated(activeSession));

      const superAdminProfile = ProfileData(
        user: UserProfile(userId: '1', orgCode: 'ORG1001', role: 'super_admin'),
        organization: OrganizationProfile(
          orgCode: 'ORG1001',
          orgName: 'Shoption Tech',
          status: 'active',
        ),
      );

      await tester.pumpWidget(createTestWidget(
        controller: controller,
        profileRepository: const FakeProfileRepo(superAdminProfile),
      ));
      await tester.pumpAndSettle();

      expect(find.text('Autodialer'), findsNothing);
      expect(find.text('Dashboard'), findsOneWidget);
      expect(find.text('My Profile'), findsOneWidget);
    });

    testWidgets('Autodialer option is NOT visible when role is admin', (tester) async {
      final controller = FakeNavController(const AuthAuthenticated(activeSession));

      const adminProfile = ProfileData(
        user: UserProfile(userId: '3', orgCode: 'ORG1001', role: 'admin'),
        organization: OrganizationProfile(
          orgCode: 'ORG1001',
          orgName: 'Shoption Tech',
          status: 'active',
        ),
      );

      await tester.pumpWidget(createTestWidget(
        controller: controller,
        profileRepository: const FakeProfileRepo(adminProfile),
      ));
      await tester.pumpAndSettle();

      expect(find.text('Autodialer'), findsNothing);
    });

    // ─── Scenario 11 ─────────────────────────────────────────────────────────
    testWidgets('Scenario 11: Logout confirmation can be cancelled (session retained)', (tester) async {
      final controller = FakeNavController(const AuthAuthenticated(activeSession));

      await tester.pumpWidget(createTestWidget(controller: controller));
      await tester.pumpAndSettle();

      // Tap Sign Out button
      await tester.tap(find.text('Sign Out'));
      await tester.pumpAndSettle();

      // Dialog is displayed
      expect(find.byType(AppConfirmationDialog), findsOneWidget);
      expect(find.text('Are you sure you want to end your active session and sign out?'), findsOneWidget);

      // Tap Cancel in dialog
      await tester.tap(find.widgetWithText(TextButton, 'Cancel'));
      await tester.pumpAndSettle();

      // Dialog closed, logout NOT triggered, session intact
      expect(find.byType(AppConfirmationDialog), findsNothing);
      expect(controller.didLogout, isFalse);
      expect(controller.state, isA<AuthAuthenticated>());
    });

    // ─── Scenario 12 & 13 ────────────────────────────────────────────────────
    testWidgets('Scenario 12-13: Confirmed logout clears session and navigates to login', (tester) async {
      final controller = FakeNavController(const AuthAuthenticated(activeSession));

      await tester.pumpWidget(createTestWidget(controller: controller));
      await tester.pumpAndSettle();

      // Tap Sign Out button
      await tester.tap(find.text('Sign Out'));
      await tester.pumpAndSettle();

      expect(find.byType(AppConfirmationDialog), findsOneWidget);

      // Tap Sign Out button inside dialog
      await tester.tap(find.widgetWithText(ElevatedButton, 'Sign Out'));
      await tester.pumpAndSettle();

      // Logout called, redirected to login
      expect(controller.didLogout, isTrue);
      expect(find.text('Login Screen'), findsOneWidget);
      expect(find.byType(AppSidePanel), findsNothing);
    });
  });
}
