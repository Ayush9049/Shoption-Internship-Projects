import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../theme/app_colors.dart';
import '../theme/app_dimensions.dart';
import '../theme/app_typography.dart';
import '../../features/auth/presentation/providers/auth_providers.dart';
import '../../features/autodialer/presentation/providers/pending_dispositions_provider.dart';
import '../../features/profile/presentation/providers/profile_providers.dart';
import 'app_confirmation_dialog.dart';

/// Navigation target enum for the LeadLens Enterprise side panel.
enum AppNavDestination {
  dashboard(
    route: '/dashboard',
    label: 'Dashboard',
    icon: Icons.dashboard_outlined,
    selectedIcon: Icons.dashboard_rounded,
  ),
  tracking(
    route: '/tracking',
    label: 'My Tracking',
    icon: Icons.phone_callback_outlined,
    selectedIcon: Icons.phone_callback_rounded,
  ),
  autodialer(
    route: '/autodialer',
    label: 'Autodialer',
    icon: Icons.phone_in_talk_outlined,
    selectedIcon: Icons.phone_in_talk_rounded,
    requiredRole: 'employee',
  ),
  pendingOutcomes(
    route: '/autodialer/pending',
    label: 'Pending Outcomes',
    icon: Icons.assignment_late_outlined,
    selectedIcon: Icons.assignment_late_rounded,
    requiredRole: 'employee',
  ),
  reports(
    route: '/autodialer/report',
    label: 'Reports',
    icon: Icons.bar_chart_outlined,
    selectedIcon: Icons.bar_chart_rounded,
    requiredRole: 'employee',
  ),
  profile(
    route: '/profile',
    label: 'My Profile',
    icon: Icons.person_outline_rounded,
    selectedIcon: Icons.person_rounded,
  );

  final String route;
  final String label;
  final IconData icon;
  final IconData selectedIcon;
  final String? requiredRole;

  const AppNavDestination({
    required this.route,
    required this.label,
    required this.icon,
    required this.selectedIcon,
    this.requiredRole,
  });

  /// Returns true if this destination should be visible for the given user role.
  bool isVisibleForRole(String? userRole) {
    if (requiredRole == null) return true;
    final normalized = userRole?.trim().toLowerCase();
    return normalized == requiredRole!.toLowerCase();
  }
}

/// LeadLens Enterprise — Responsive Side Panel / Navigation Drawer
///
/// Can be rendered as an Android/iOS modal [Drawer] on compact screens
/// or as a persistent desktop/tablet sidebar.
class AppSidePanel extends ConsumerWidget {
  /// The current active route (e.g., `/dashboard` or `/profile`).
  final String currentRoute;

  /// Optional width for persistent mode.
  final double width;

  const AppSidePanel({
    super.key,
    required this.currentRoute,
    this.width = 280,
  });

  Future<void> _handleLogout(BuildContext context, WidgetRef ref) async {
    final confirmed = await AppConfirmationDialog.show(
      context,
      title: 'Sign Out',
      message: 'Are you sure you want to end your active session and sign out?',
      confirmLabel: 'Sign Out',
      cancelLabel: 'Cancel',
      icon: Icons.logout_rounded,
      isDestructive: true,
    );

    if (confirmed && context.mounted) {
      // Clear session securely and wipe in-memory state
      await ref.read(authControllerProvider.notifier).logout();

      if (context.mounted) {
        // Reset navigation stack completely to login screen
        Navigator.of(context).pushNamedAndRemoveUntil(
          '/login',
          (route) => false,
        );
      }
    }
  }

  void _navigateTo(BuildContext context, String targetRoute) {
    if (currentRoute == targetRoute) {
      // Close drawer if open on mobile
      if (Navigator.of(context).canPop() && Scaffold.of(context).isDrawerOpen) {
        Navigator.of(context).pop();
      }
      return;
    }

    // Close drawer first if open
    if (Navigator.of(context).canPop() && Scaffold.of(context).isDrawerOpen) {
      Navigator.of(context).pop();
    }

    Navigator.of(context).pushReplacementNamed(targetRoute);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final session = ref.watch(currentSessionProvider);
    final profileAsync = ref.watch(profileNotifierProvider);
    final userRole = profileAsync.valueOrNull?.role;
    final orgName = profileAsync.valueOrNull?.orgName;
    final displayOrgName = (orgName != null && orgName.trim().isNotEmpty && orgName != 'Not available')
        ? orgName
        : (session?.orgCode ?? 'Enterprise User');

    final visibleDestinations = AppNavDestination.values
        .where((dest) => dest.isVisibleForRole(userRole))
        .toList();

    final backgroundColor = isDark ? AppColors.darkSidebar : AppColors.lightSurface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    return Container(
      width: width,
      decoration: BoxDecoration(
        color: backgroundColor,
        border: Border(
          right: BorderSide(color: borderColor, width: 1),
        ),
      ),
      child: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // ─── Header: Brand & Organization Context ─────────────────────────
            Padding(
              padding: const EdgeInsets.fromLTRB(
                AppSpacing.lg,
                AppSpacing.lg,
                AppSpacing.lg,
                AppSpacing.md,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Image.asset(
                        'assets/images/header_leadlens.png',
                        width: 32,
                        height: 32,
                        errorBuilder: (_, _, _) => const Icon(
                          Icons.pie_chart_rounded,
                          size: 32,
                          color: AppColors.brandPrimary,
                        ),
                      ),
                      const SizedBox(width: AppSpacing.sm),
                      RichText(
                        text: TextSpan(
                          children: [
                            TextSpan(
                              text: 'Lead',
                              style: AppTypography.h3(color: textPrimary),
                            ),
                            TextSpan(
                              text: 'Lens',
                              style: AppTypography.h3(color: AppColors.brandPrimary),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: AppSpacing.md),

                  // Organization Badge
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.symmetric(
                      horizontal: AppSpacing.md,
                      vertical: AppSpacing.sm,
                    ),
                    decoration: BoxDecoration(
                      color: isDark ? AppColors.darkSurface : AppColors.lightElevatedSurface,
                      borderRadius: BorderRadius.circular(AppRadius.md),
                      border: Border.all(color: borderColor),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'ORGANIZATION',
                          style: AppTypography.small(color: textSecondary).copyWith(
                            letterSpacing: 1.1,
                            fontSize: 10,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          displayOrgName,
                          style: AppTypography.caption(color: textPrimary).copyWith(
                            fontWeight: FontWeight.w700,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),

            const Divider(),

            // ─── Navigation Destinations ──────────────────────────────────────
            Expanded(
              child: ListView(
                padding: const EdgeInsets.symmetric(
                  horizontal: AppSpacing.md,
                  vertical: AppSpacing.sm,
                ),
                children: [
                  for (final item in visibleDestinations)
                    _buildNavItem(
                      context: context,
                      ref: ref,
                      item: item,
                      isSelected: currentRoute == item.route,
                      isDark: isDark,
                    ),
                ],
              ),
            ),

            const Divider(),

            // ─── Sign Out / Logout Option ─────────────────────────────────────
            Padding(
              padding: const EdgeInsets.all(AppSpacing.md),
              child: _buildLogoutButton(
                context: context,
                ref: ref,
                isDark: isDark,
              ),
            ),

            // Subtle Version Label
            Padding(
              padding: const EdgeInsets.only(bottom: AppSpacing.sm),
              child: Center(
                child: Text(
                  'LeadLens Enterprise v1.0.0',
                  style: AppTypography.small(
                    color: isDark ? AppColors.darkTextDisabled : AppColors.lightTextDisabled,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildNavItem({
    required BuildContext context,
    required WidgetRef ref,
    required AppNavDestination item,
    required bool isSelected,
    required bool isDark,
  }) {
    final activeBg = AppColors.brandPrimary.withValues(alpha: 0.12);
    final activeBorder = AppColors.brandPrimary;
    final activeTextColor = AppColors.brandPrimary;

    final inactiveTextColor =
        isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    final pendingCount = item == AppNavDestination.pendingOutcomes
        ? ref.watch(pendingDispositionsCountProvider)
        : 0;

    return Padding(
      padding: const EdgeInsets.only(bottom: AppSpacing.xs),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: () => _navigateTo(context, item.route),
          borderRadius: BorderRadius.circular(AppRadius.md),
          child: Container(
            padding: const EdgeInsets.symmetric(
              horizontal: AppSpacing.md,
              vertical: AppSpacing.md - 2,
            ),
            decoration: BoxDecoration(
              color: isSelected ? activeBg : Colors.transparent,
              borderRadius: BorderRadius.circular(AppRadius.md),
              border: isSelected
                  ? Border.all(color: activeBorder.withValues(alpha: 0.3), width: 1)
                  : null,
            ),
            child: Row(
              children: [
                Icon(
                  isSelected ? item.selectedIcon : item.icon,
                  size: 20,
                  color: isSelected ? activeTextColor : inactiveTextColor,
                ),
                const SizedBox(width: AppSpacing.md),
                Expanded(
                  child: Text(
                    item.label,
                    style: AppTypography.bodyMedium(
                      color: isSelected ? activeTextColor : inactiveTextColor,
                    ).copyWith(
                      fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
                    ),
                  ),
                ),
                if (pendingCount > 0) ...[
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                    decoration: BoxDecoration(
                      color: AppColors.warning.withOpacity(0.18),
                      borderRadius: BorderRadius.circular(AppRadius.pill),
                      border: Border.all(color: AppColors.warning.withOpacity(0.4)),
                    ),
                    child: Text(
                      '$pendingCount',
                      style: AppTypography.small(color: AppColors.warning).copyWith(
                        fontWeight: FontWeight.bold,
                        fontSize: 10,
                      ),
                    ),
                  ),
                  const SizedBox(width: 6),
                ],
                if (isSelected)
                  Container(
                    width: 6,
                    height: 6,
                    decoration: const BoxDecoration(
                      color: AppColors.brandPrimary,
                      shape: BoxShape.circle,
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildLogoutButton({
    required BuildContext context,
    required WidgetRef ref,
    required bool isDark,
  }) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: () => _handleLogout(context, ref),
        borderRadius: BorderRadius.circular(AppRadius.md),
        child: Container(
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.md,
            vertical: AppSpacing.md - 2,
          ),
          decoration: BoxDecoration(
            color: AppColors.error.withValues(alpha: 0.08),
            borderRadius: BorderRadius.circular(AppRadius.md),
            border: Border.all(
              color: AppColors.error.withValues(alpha: 0.2),
              width: 1,
            ),
          ),
          child: Row(
            children: [
              const Icon(
                Icons.logout_rounded,
                size: 20,
                color: AppColors.error,
              ),
              const SizedBox(width: AppSpacing.md),
              Text(
                'Sign Out',
                style: AppTypography.bodyMedium(color: AppColors.error).copyWith(
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
