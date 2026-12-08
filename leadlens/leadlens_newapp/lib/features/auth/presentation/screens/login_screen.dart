import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/errors/app_error_messages.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../../core/widgets/app_error_banner.dart';
import '../../../../core/widgets/app_loaders.dart';
import '../../domain/models/auth_credentials.dart';
import '../../domain/models/auth_state.dart';
import '../providers/auth_providers.dart';

/// LeadLens Enterprise — Login Screen
///
/// Implements enterprise authentication against POST /auth/login with
/// organization code, email, and password. Follows the LeadLens UI/UX design system.
class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _formKey = GlobalKey<FormState>();

  final _orgCodeController = TextEditingController();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();

  bool _obscurePassword = true;

  // Simple email regex for client-side formatting validation
  static final RegExp _emailRegex = RegExp(
    r'^[a-zA-Z0-9.!#$%&’*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$',
  );

  @override
  void dispose() {
    _orgCodeController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  void _handleSubmit() {
    // Clear any previous notice when submitting again
    ref.read(authControllerProvider.notifier).clearNotice();

    if (!_formKey.currentState!.validate()) {
      return;
    }

    final credentials = LoginCredentials(
      orgCode: _orgCodeController.text,
      email: _emailController.text,
      password: _passwordController.text,
    );

    ref.read(authControllerProvider.notifier).login(credentials);
  }

  @override
  Widget build(BuildContext context) {
    final authState = ref.watch(authControllerProvider);
    final isLoading = authState is AuthAuthenticating;

    // Listen for successful authentication and navigate to dashboard
    ref.listen<AuthState>(authControllerProvider, (previous, next) {
      if (next is AuthAuthenticated) {
        // Step 7: Remove login screen from stack to prevent returning via back button
        Navigator.of(context).pushNamedAndRemoveUntil(
          '/dashboard',
          (route) => false,
        );
      }
    });

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;
    final textMuted = isDark ? AppColors.darkTextTertiary : AppColors.lightTextTertiary;

    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            padding: const EdgeInsets.symmetric(
              horizontal: AppSpacing.lg,
              vertical: AppSpacing.xl,
            ),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // ─── Brand Logo & Header ──────────────────────────────────
                    Center(
                      child: Container(
                        padding: const EdgeInsets.all(AppSpacing.sm),
                        decoration: BoxDecoration(
                          color: surfaceColor,
                          shape: BoxShape.circle,
                          border: Border.all(
                            color: isDark ? AppColors.darkBorder : AppColors.lightBorder,
                          ),
                        ),
                        child: Image.asset(
                          'assets/images/header_leadlens.png',
                          width: 56,
                          height: 56,
                          errorBuilder: (_, _, _) => const Icon(
                            Icons.pie_chart_rounded,
                            size: 44,
                            color: AppColors.brandPrimary,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: AppSpacing.lg),

                    Center(
                      child: Text(
                        'Welcome Back',
                        style: AppTypography.h1(color: textPrimary),
                      ),
                    ),
                    const SizedBox(height: AppSpacing.xs),

                    Center(
                      child: Text(
                        'Sign in with your organization credentials to access LeadLens Enterprise.',
                        style: AppTypography.bodyMedium(color: textSecondary),
                        textAlign: TextAlign.center,
                      ),
                    ),
                    const SizedBox(height: AppSpacing.xl),

                    // ─── Error / Onboarding Notice Presentation ───────────────
                    if (authState is AuthIncompleteOnboarding) ...[
                      AppErrorBanner(
                        message: authState.message,
                        onDismiss: () =>
                            ref.read(authControllerProvider.notifier).clearNotice(),
                      ),
                      const SizedBox(height: AppSpacing.lg),
                    ] else if (authState is AuthErrorState) ...[
                      AppErrorBanner(
                        message: authState.error.message,
                        onDismiss: () =>
                            ref.read(authControllerProvider.notifier).clearNotice(),
                      ),
                      const SizedBox(height: AppSpacing.lg),
                    ],

                    // ─── Organization Code Field ──────────────────────────────
                    Text(
                      'Organization Code',
                      style: AppTypography.caption(color: textSecondary).copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: AppSpacing.xs),
                    TextFormField(
                      controller: _orgCodeController,
                      enabled: !isLoading,
                      textInputAction: TextInputAction.next,
                      style: AppTypography.bodyMedium(color: textPrimary),
                      decoration: InputDecoration(
                        hintText: 'e.g. ORG1001',
                        hintStyle: AppTypography.bodyMedium(color: textMuted),
                        prefixIcon: Icon(
                          Icons.business_outlined,
                          size: 20,
                          color: textMuted,
                        ),
                      ),
                      validator: (value) {
                        if (value == null || value.trim().isEmpty) {
                          return AppErrorMessages.orgCodeRequired;
                        }
                        return null;
                      },
                    ),
                    const SizedBox(height: AppSpacing.md),

                    // ─── Email Address Field ──────────────────────────────────
                    Text(
                      'Email Address',
                      style: AppTypography.caption(color: textSecondary).copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: AppSpacing.xs),
                    TextFormField(
                      controller: _emailController,
                      enabled: !isLoading,
                      keyboardType: TextInputType.emailAddress,
                      textInputAction: TextInputAction.next,
                      style: AppTypography.bodyMedium(color: textPrimary),
                      decoration: InputDecoration(
                        hintText: 'name@company.com',
                        hintStyle: AppTypography.bodyMedium(color: textMuted),
                        prefixIcon: Icon(
                          Icons.email_outlined,
                          size: 20,
                          color: textMuted,
                        ),
                      ),
                      validator: (value) {
                        if (value == null || value.trim().isEmpty) {
                          return AppErrorMessages.emailRequired;
                        }
                        if (!_emailRegex.hasMatch(value.trim())) {
                          return AppErrorMessages.emailInvalid;
                        }
                        return null;
                      },
                    ),
                    const SizedBox(height: AppSpacing.md),

                    // ─── Password Field ───────────────────────────────────────
                    Text(
                      'Password',
                      style: AppTypography.caption(color: textSecondary).copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: AppSpacing.xs),
                    TextFormField(
                      controller: _passwordController,
                      enabled: !isLoading,
                      obscureText: _obscurePassword,
                      textInputAction: TextInputAction.done,
                      onFieldSubmitted: (_) => _handleSubmit(),
                      style: AppTypography.bodyMedium(color: textPrimary),
                      decoration: InputDecoration(
                        hintText: 'Enter your password',
                        hintStyle: AppTypography.bodyMedium(color: textMuted),
                        prefixIcon: Icon(
                          Icons.lock_outline_rounded,
                          size: 20,
                          color: textMuted,
                        ),
                        suffixIcon: IconButton(
                          icon: Icon(
                            _obscurePassword
                                ? Icons.visibility_off_outlined
                                : Icons.visibility_outlined,
                            size: 20,
                            color: textMuted,
                          ),
                          onPressed: () {
                            setState(() {
                              _obscurePassword = !_obscurePassword;
                            });
                          },
                          tooltip: _obscurePassword ? 'Show password' : 'Hide password',
                        ),
                      ),
                      validator: (value) {
                        if (value == null || value.isEmpty) {
                          return AppErrorMessages.passwordRequired;
                        }
                        return null;
                      },
                    ),
                    const SizedBox(height: AppSpacing.xl),

                    // ─── Submit Button ────────────────────────────────────────
                    SizedBox(
                      height: 50,
                      child: ElevatedButton(
                        onPressed: isLoading ? null : _handleSubmit,
                        child: isLoading
                            ? const AppLoader(
                                color: Colors.white,
                                size: 20,
                              )
                            : const Text('Sign In'),
                      ),
                    ),
                    const SizedBox(height: AppSpacing.xl2),

                    // ─── Footer Security Badge ────────────────────────────────
                    Center(
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            Icons.shield_outlined,
                            size: 14,
                            color: textMuted,
                          ),
                          const SizedBox(width: AppSpacing.xs),
                          Text(
                            'Encrypted with Enterprise Grade TLS',
                            style: AppTypography.small(color: textMuted),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
