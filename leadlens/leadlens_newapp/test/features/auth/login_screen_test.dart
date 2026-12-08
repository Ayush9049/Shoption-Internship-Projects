import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/core/errors/app_error.dart';
import 'package:leadlens_enterprise_app/core/errors/app_error_messages.dart';
import 'package:leadlens_enterprise_app/core/theme/app_theme.dart';
import 'package:leadlens_enterprise_app/core/widgets/app_error_banner.dart';
import 'package:leadlens_enterprise_app/core/widgets/app_loaders.dart';
import 'package:leadlens_enterprise_app/features/auth/domain/models/auth_credentials.dart';
import 'package:leadlens_enterprise_app/features/auth/domain/models/auth_state.dart';
import 'package:leadlens_enterprise_app/features/auth/presentation/controllers/auth_controller.dart';
import 'package:leadlens_enterprise_app/features/auth/presentation/providers/auth_providers.dart';
import 'package:leadlens_enterprise_app/features/auth/presentation/screens/login_screen.dart';

class FakeAuthController extends StateNotifier<AuthState> implements AuthController {
  FakeAuthController(super.initialState);

  LoginCredentials? lastSubmittedCredentials;

  @override
  Future<void> login(LoginCredentials credentials) async {
    lastSubmittedCredentials = credentials;
  }

  @override
  void clearNotice() {
    state = const AuthUnauthenticated();
  }

  @override
  Future<void> logout() async {
    state = const AuthUnauthenticated();
  }

  @override
  Future<void> restoreSession({bool validateWithServer = false}) async {}

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  Widget buildTestWidget({
    AuthState state = const AuthUnauthenticated(),
    FakeAuthController? customController,
  }) {
    final controller = customController ?? FakeAuthController(state);

    return ProviderScope(
      overrides: [
        authControllerProvider.overrideWith((ref) => controller),
      ],
      child: MaterialApp(
        theme: AppTheme.dark,
        home: const LoginScreen(),
      ),
    );
  }

  group('LoginScreen Widget Tests', () {
    testWidgets('renders all expected UI elements according to LeadLens Design System', (tester) async {
      await tester.pumpWidget(buildTestWidget());

      // Heading and description
      expect(find.text('Welcome Back'), findsOneWidget);
      expect(
        find.text('Sign in with your organization credentials to access LeadLens Enterprise.'),
        findsOneWidget,
      );

      // Labels and fields
      expect(find.text('Organization Code'), findsOneWidget);
      expect(find.text('Email Address'), findsOneWidget);
      expect(find.text('Password'), findsOneWidget);

      // Sign In button
      expect(find.widgetWithText(ElevatedButton, 'Sign In'), findsOneWidget);

      // Security badge
      expect(find.text('Encrypted with Enterprise Grade TLS'), findsOneWidget);
    });

    testWidgets('displays validation errors when fields are empty', (tester) async {
      await tester.pumpWidget(buildTestWidget());

      // Tap Sign In button without entering data
      await tester.tap(find.widgetWithText(ElevatedButton, 'Sign In'));
      await tester.pumpAndSettle();

      expect(find.text(AppErrorMessages.orgCodeRequired), findsOneWidget);
      expect(find.text(AppErrorMessages.emailRequired), findsOneWidget);
      expect(find.text(AppErrorMessages.passwordRequired), findsOneWidget);
    });

    testWidgets('displays validation error for invalid email format', (tester) async {
      await tester.pumpWidget(buildTestWidget());

      await tester.enterText(
        find.widgetWithText(TextFormField, '').first,
        'ORG1001',
      );
      // Second field is Email
      final fields = find.byType(TextFormField);
      await tester.enterText(fields.at(1), 'invalid-email');
      await tester.enterText(fields.at(2), 'Password123');

      await tester.tap(find.widgetWithText(ElevatedButton, 'Sign In'));
      await tester.pumpAndSettle();

      expect(find.text(AppErrorMessages.emailInvalid), findsOneWidget);
    });

    testWidgets('password toggle switches obscureText', (tester) async {
      await tester.pumpWidget(buildTestWidget());

      final passwordFieldFinder = find.byType(EditableText).last;
      EditableText editable = tester.widget<EditableText>(passwordFieldFinder);
      expect(editable.obscureText, isTrue);

      // Tap toggle icon (initially visibility_off_outlined because password is obscured)
      await tester.tap(find.byIcon(Icons.visibility_off_outlined));
      await tester.pumpAndSettle();

      editable = tester.widget<EditableText>(passwordFieldFinder);
      expect(editable.obscureText, isFalse);

      // Tap toggle icon again (now visibility_outlined)
      await tester.tap(find.byIcon(Icons.visibility_outlined));
      await tester.pumpAndSettle();

      editable = tester.widget<EditableText>(passwordFieldFinder);
      expect(editable.obscureText, isTrue);
    });

    testWidgets('renders AppLoader when in AuthAuthenticating state', (tester) async {
      await tester.pumpWidget(buildTestWidget(state: const AuthAuthenticating()));

      expect(find.byType(AppLoader), findsOneWidget);
    });

    testWidgets('renders AppErrorBanner with exact onboarding message when in AuthIncompleteOnboarding state', (tester) async {
      await tester.pumpWidget(buildTestWidget(
        state: const AuthIncompleteOnboarding(),
      ));

      expect(find.byType(AppErrorBanner), findsOneWidget);
      expect(
        find.text('You are not fully onboarded. Please contact your administrator to complete the onboarding process.'),
        findsOneWidget,
      );
    });

    testWidgets('renders AppErrorBanner when in AuthErrorState', (tester) async {
      await tester.pumpWidget(buildTestWidget(
        state: const AuthErrorState(
          InvalidCredentialsError(),
        ),
      ));

      expect(find.byType(AppErrorBanner), findsOneWidget);
      expect(find.text(AppErrorMessages.invalidCredentials), findsOneWidget);
    });
  });
}
