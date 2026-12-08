import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../../core/widgets/app_loaders.dart';
import '../providers/maintenance_providers.dart';
import '../screens/maintenance_screen.dart';

/// LeadLens Enterprise — Application-Level Maintenance Guard
///
/// Wraps the root Navigator or application content.
/// Intercepts all routes when maintenance mode is active, preventing bypass.
/// Handles loading states without UI flickering, and provides a fail-safe error screen.
class MaintenanceGuard extends ConsumerWidget {
  final Widget child;

  const MaintenanceGuard({
    super.key,
    required this.child,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(maintenanceModeProvider);

    // 1. Loading State: Prevent flash of regular UI before status is known
    if (state.isLoading) {
      return const _MaintenanceInitializingScreen();
    }

    // 2. Error State: Fail-safe protection on Firestore connection/permission errors
    if (state.errorMessage != null && !state.isMaintenanceActive) {
      return _MaintenanceConnectionErrorScreen(
        errorMessage: state.errorMessage!,
        onRetry: () => ref.read(maintenanceModeProvider.notifier).refresh(),
      );
    }

    // 3. Maintenance Active: Lock interface and display dedicated screen
    if (state.isMaintenanceActive) {
      return MaintenanceScreen(
        message: state.message,
        onRefresh: () => ref.read(maintenanceModeProvider.notifier).refresh(),
      );
    }

    // 4. Maintenance Inactive: Display regular application normally
    return child;
  }
}

/// Graceful initialization view displayed during initial Firestore resolution
class _MaintenanceInitializingScreen extends StatelessWidget {
  const _MaintenanceInitializingScreen();

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      backgroundColor: AppColors.darkBackground,
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            AppLoader(size: 32, strokeWidth: 3),
            SizedBox(height: AppSpacing.lg),
            Text(
              'Connecting to LeadLens Enterprise...',
              style: TextStyle(
                color: AppColors.darkTextSecondary,
                fontSize: 13,
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Fail-safe screen displayed when Firestore read encounters an error
class _MaintenanceConnectionErrorScreen extends StatelessWidget {
  final String errorMessage;
  final VoidCallback onRetry;

  const _MaintenanceConnectionErrorScreen({
    required this.errorMessage,
    required this.onRetry,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final backgroundColor =
        isDark ? AppColors.darkBackground : AppColors.lightBackground;
    final surfaceColor =
        isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final borderColor =
        isDark ? AppColors.darkBorder : AppColors.lightBorder;
    final textPrimary =
        isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary =
        isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    return Scaffold(
      backgroundColor: backgroundColor,
      body: SafeArea(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(AppSpacing.xl),
            child: Container(
              constraints: const BoxConstraints(maxWidth: 440),
              padding: const EdgeInsets.all(AppSpacing.xl),
              decoration: BoxDecoration(
                color: surfaceColor,
                borderRadius: BorderRadius.circular(AppRadius.lg),
                border: Border.all(color: borderColor),
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 64,
                    height: 64,
                    decoration: BoxDecoration(
                      color: AppColors.error.withValues(alpha: 0.12),
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(
                      Icons.cloud_off_rounded,
                      color: AppColors.error,
                      size: 32,
                    ),
                  ),
                  const SizedBox(height: AppSpacing.lg),
                  Text(
                    'System Status Unavailable',
                    style: AppTypography.h3(color: textPrimary),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: AppSpacing.sm),
                  Text(
                    'Unable to verify maintenance status with the central server. Please check your network connection and try again.',
                    style: AppTypography.bodyMedium(color: textSecondary),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: AppSpacing.xl),
                  SizedBox(
                    width: double.infinity,
                    height: 44,
                    child: ElevatedButton.icon(
                      onPressed: onRetry,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.brandPrimary,
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(AppRadius.md),
                        ),
                      ),
                      icon: const Icon(Icons.refresh_rounded, size: 18),
                      label: Text(
                        'Retry Connection',
                        style: AppTypography.bodyMediumEmphasis(
                          color: Colors.white,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
