import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../providers/auth_providers.dart';

/// Shown when the user's account has been deactivated by a Super Admin.
///
/// This screen is non-dismissable — the user cannot navigate back into
/// the app. The only available action is to return to the login screen
/// (e.g. to allow a different account to sign in).
class AccountDeactivatedScreen extends ConsumerWidget {
  /// The deactivation message returned from the server, or the default.
  final String message;

  const AccountDeactivatedScreen({
    super.key,
    required this.message,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // Lock status bar to match the dark background.
    SystemChrome.setSystemUIOverlayStyle(
      const SystemUiOverlayStyle(
        statusBarColor: Colors.transparent,
        statusBarIconBrightness: Brightness.light,
      ),
    );

    return PopScope(
      // Prevent back-navigation into the app.
      canPop: false,
      child: Scaffold(
        backgroundColor: AppColors.darkBackground,
        body: SafeArea(
          child: Padding(
            padding: const EdgeInsets.symmetric(
              horizontal: AppSpacing.xl,
              vertical: AppSpacing.xl2,
            ),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Spacer(),

                // ── Icon ──────────────────────────────────────────────────
                Container(
                  width: 88,
                  height: 88,
                  decoration: BoxDecoration(
                    color: AppColors.error.withValues(alpha: 0.12),
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: AppColors.error.withValues(alpha: 0.30),
                      width: 1.5,
                    ),
                  ),
                  child: const Icon(
                    Icons.block_rounded,
                    color: AppColors.error,
                    size: 40,
                  ),
                ),

                const SizedBox(height: AppSpacing.xl),

                // ── Title ─────────────────────────────────────────────────
                Text(
                  'Account Deactivated',
                  style: AppTypography.h1(
                    color: AppColors.darkTextPrimary,
                  ),
                  textAlign: TextAlign.center,
                ),

                const SizedBox(height: AppSpacing.md),

                // ── Message ───────────────────────────────────────────────
                Text(
                  message,
                  style: AppTypography.bodyMedium(
                    color: AppColors.darkTextSecondary,
                  ),
                  textAlign: TextAlign.center,
                ),

                const SizedBox(height: AppSpacing.xl),

                // ── Info card ─────────────────────────────────────────────
                Container(
                  padding: const EdgeInsets.all(AppSpacing.md),
                  decoration: BoxDecoration(
                    color: AppColors.darkSurface,
                    borderRadius: BorderRadius.circular(AppRadius.md),
                    border: Border.all(
                      color: AppColors.darkBorder,
                    ),
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Icon(
                        Icons.info_outline_rounded,
                        color: AppColors.brandPrimary,
                        size: 18,
                      ),
                      const SizedBox(width: AppSpacing.sm),
                      Expanded(
                        child: Text(
                          'Your access to LeadLens has been revoked. '
                          'All active sessions have been invalidated. '
                          'If you believe this is a mistake, please reach out to your organization administrator.',
                          style: AppTypography.bodySmall(
                            color: AppColors.darkTextSecondary,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),

                const Spacer(),

                // ── Back to login button ───────────────────────────────────
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: () => _returnToLogin(context, ref),
                    style: FilledButton.styleFrom(
                      backgroundColor: AppColors.brandPrimary,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(
                        vertical: AppSpacing.md,
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(AppRadius.md),
                      ),
                    ),
                    child: Text(
                      'Back to Login',
                      style: AppTypography.bodyMediumEmphasis(
                        color: Colors.white,
                      ),
                    ),
                  ),
                ),

                const SizedBox(height: AppSpacing.md),
              ],
            ),
          ),
        ),
      ),
    );
  }

  void _returnToLogin(BuildContext context, WidgetRef ref) {
    // Reset auth state to unauthenticated so the login screen shows clean.
    ref.read(authControllerProvider.notifier).clearNotice();
    Navigator.of(context).pushNamedAndRemoveUntil('/login', (_) => false);
  }
}
