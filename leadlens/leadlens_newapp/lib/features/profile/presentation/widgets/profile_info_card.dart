import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../domain/models/profile_data.dart';

/// LeadLens Enterprise — Profile Information Card Component
///
/// Displays the four required profile attributes:
/// - Organization Code
/// - Role
/// - Organization Name
/// - Organization Status
class ProfileInfoCard extends StatelessWidget {
  final ProfileData profile;

  const ProfileInfoCard({
    super.key,
    required this.profile,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;

    return Card(
      color: surfaceColor,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppRadius.lg),
        side: BorderSide(color: borderColor, width: 1),
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.xl),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // ─── Header: Profile Avatar & Name ────────────────────────────────
            Row(
              children: [
                CircleAvatar(
                  radius: 28,
                  backgroundColor: AppColors.brandPrimary.withValues(alpha: 0.15),
                  child: const Icon(
                    Icons.person_rounded,
                    size: 30,
                    color: AppColors.brandPrimary,
                  ),
                ),
                const SizedBox(width: AppSpacing.md),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        profile.orgName,
                        style: AppTypography.h2(
                          color: isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        'Role: ${profile.role}',
                        style: AppTypography.bodyMedium(
                          color: isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
                _buildStatusPill(profile.status),
              ],
            ),

            const SizedBox(height: AppSpacing.lg),
            const Divider(),
            const SizedBox(height: AppSpacing.md),

            // ─── Four Required Enterprise Profile Fields ──────────────────────
            ProfileInfoRow(
              icon: Icons.tag_rounded,
              label: 'Organization Code',
              value: profile.orgCode,
            ),
            const Divider(height: AppSpacing.lg),

            ProfileInfoRow(
              icon: Icons.badge_outlined,
              label: 'Role',
              value: profile.role,
            ),
            const Divider(height: AppSpacing.lg),

            ProfileInfoRow(
              icon: Icons.apartment_rounded,
              label: 'Organization Name',
              value: profile.orgName,
            ),
            const Divider(height: AppSpacing.lg),

            ProfileInfoRow(
              icon: Icons.verified_user_outlined,
              label: 'Organization Status',
              valueWidget: _buildStatusPill(profile.status),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStatusPill(String status) {
    final isPositive = status.toLowerCase() == 'active' || status.toLowerCase() == 'approved';
    final pillBg = isPositive
        ? AppColors.success.withValues(alpha: 0.15)
        : AppColors.warning.withValues(alpha: 0.15);
    final pillBorder = isPositive
        ? AppColors.success.withValues(alpha: 0.4)
        : AppColors.warning.withValues(alpha: 0.4);
    final pillText = isPositive ? AppColors.success : AppColors.warning;

    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.sm + 2,
        vertical: AppSpacing.xs,
      ),
      decoration: BoxDecoration(
        color: pillBg,
        borderRadius: BorderRadius.circular(AppRadius.pill),
        border: Border.all(color: pillBorder),
      ),
      child: Text(
        status.toUpperCase(),
        style: AppTypography.small(color: pillText).copyWith(
          fontWeight: FontWeight.w700,
          letterSpacing: 1.1,
        ),
      ),
    );
  }
}

/// Reusable individual field row with icon, label, and formatted value.
class ProfileInfoRow extends StatelessWidget {
  final IconData icon;
  final String label;
  final String? value;
  final Widget? valueWidget;

  const ProfileInfoRow({
    super.key,
    required this.icon,
    required this.label,
    this.value,
    this.valueWidget,
  }) : assert(value != null || valueWidget != null, 'Either value or valueWidget must be provided');

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Container(
          padding: const EdgeInsets.all(AppSpacing.xs + 2),
          decoration: BoxDecoration(
            color: isDark ? AppColors.darkElevatedSurface : AppColors.lightElevatedSurface,
            borderRadius: BorderRadius.circular(AppRadius.sm),
          ),
          child: Icon(
            icon,
            size: 18,
            color: AppColors.brandPrimary,
          ),
        ),
        const SizedBox(width: AppSpacing.md),
        Expanded(
          flex: 2,
          child: Text(
            label,
            style: AppTypography.bodyMedium(color: textSecondary),
          ),
        ),
        const SizedBox(width: AppSpacing.sm),
        if (valueWidget != null)
          valueWidget!
        else
          Expanded(
            flex: 3,
            child: Text(
              value ?? 'Not available',
              style: AppTypography.bodyMedium(color: textPrimary).copyWith(
                fontWeight: FontWeight.w600,
              ),
              textAlign: TextAlign.end,
            ),
          ),
      ],
    );
  }
}
