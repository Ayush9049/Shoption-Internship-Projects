import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../providers/company_phone_provider.dart';
import 'company_phone_setup_dialog.dart';

/// Card displayed on My Profile screen showing and allowing editing of
/// the employee's configured Company Phone Number and personal number.
class CompanyPhoneCard extends ConsumerWidget {
  const CompanyPhoneCard({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final phoneSettings = ref.watch(userPhoneProvider).valueOrNull;
    final matchedEmp = ref.watch(userPhoneProvider.notifier).matchedEmployee;

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    final hasCompanyPhone = phoneSettings != null && phoneSettings.companyPhone.isNotEmpty;
    final companyPhone = hasCompanyPhone ? phoneSettings.companyPhone : (matchedEmp?.companyPhone ?? '');
    final personalPhone = phoneSettings?.personalPhone.isNotEmpty == true
        ? phoneSettings!.personalPhone
        : (matchedEmp?.personalPhone ?? '');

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
            // ─── Header ────────────────────────────────────────────────
            Row(
              children: [
                CircleAvatar(
                  radius: 22,
                  backgroundColor: AppColors.brandPrimary.withValues(alpha: 0.15),
                  child: const Icon(
                    Icons.sim_card_outlined,
                    size: 22,
                    color: AppColors.brandPrimary,
                  ),
                ),
                const SizedBox(width: AppSpacing.md),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Company Phone Settings',
                        style: AppTypography.h3(color: textPrimary),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        'Line used for enterprise call categorisation',
                        style: AppTypography.caption(color: textSecondary),
                      ),
                    ],
                  ),
                ),
                OutlinedButton.icon(
                  icon: const Icon(Icons.edit_outlined, size: 16),
                  label: Text(hasCompanyPhone ? 'Edit' : 'Set Up'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppColors.brandPrimary,
                    side: const BorderSide(color: AppColors.brandPrimary),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(AppRadius.pill),
                    ),
                    minimumSize: Size.zero,
                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                  ),
                  onPressed: () => CompanyPhoneSetupDialog.show(context),
                ),
              ],
            ),
            const SizedBox(height: AppSpacing.lg),
            const Divider(),
            const SizedBox(height: AppSpacing.md),

            // ─── Company Phone Row ────────────────────────────────────
            Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                Icon(
                  Icons.business_center_rounded,
                  size: 20,
                  color: companyPhone.isNotEmpty ? const Color(0xFF0284C7) : textSecondary,
                ),
                const SizedBox(width: AppSpacing.md),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Company Mobile Number',
                        style: AppTypography.caption(color: textSecondary),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        companyPhone.isNotEmpty ? '+91 $companyPhone' : 'Not configured yet',
                        style: AppTypography.bodyMediumEmphasis(
                          color: companyPhone.isNotEmpty ? textPrimary : AppColors.warning,
                        ),
                      ),
                    ],
                  ),
                ),
                if (companyPhone.isNotEmpty)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: const Color(0xFF0284C7).withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(AppRadius.pill),
                      border: Border.all(
                        color: const Color(0xFF0284C7).withValues(alpha: 0.3),
                      ),
                    ),
                    child: const Text(
                      'ACTIVE SIM',
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFF0284C7),
                      ),
                    ),
                  ),
              ],
            ),
            const Divider(height: AppSpacing.lg),

            // ─── Personal Phone Row ───────────────────────────────────
            Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                Icon(
                  Icons.phone_android_rounded,
                  size: 20,
                  color: personalPhone.isNotEmpty ? const Color(0xFFD97706) : textSecondary,
                ),
                const SizedBox(width: AppSpacing.md),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Personal Mobile Number',
                        style: AppTypography.caption(color: textSecondary),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        personalPhone.isNotEmpty ? '+91 $personalPhone' : 'None provided',
                        style: AppTypography.bodyMediumEmphasis(
                          color: personalPhone.isNotEmpty ? textPrimary : textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),

            // ─── Matched Colleague Info ───────────────────────────────
            if (matchedEmp != null) ...[
              const Divider(height: AppSpacing.lg),
              Container(
                padding: const EdgeInsets.all(AppSpacing.md),
                decoration: BoxDecoration(
                  color: AppColors.chartPurple.withValues(alpha: 0.08),
                  borderRadius: BorderRadius.circular(AppRadius.md),
                  border: Border.all(
                    color: AppColors.chartPurple.withValues(alpha: 0.2),
                  ),
                ),
                child: Row(
                  children: [
                    const Icon(
                      Icons.badge_rounded,
                      color: AppColors.chartPurple,
                      size: 20,
                    ),
                    const SizedBox(width: AppSpacing.sm),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Matched Directory Employee: ${matchedEmp.fullName}',
                            style: AppTypography.bodySmall(color: textPrimary).copyWith(fontWeight: FontWeight.w600),
                          ),
                          Text(
                            'Designation: ${matchedEmp.designation} • Role: ${matchedEmp.defaultRole}',
                            style: AppTypography.caption(color: textSecondary),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
