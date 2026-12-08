import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../domain/models/call_categorisation.dart';

/// Compact badge row for call log cards (e.g. [TrackingCallLogCard])
class CallCategorisationBadgeRow extends StatelessWidget {
  final CallCategorisation categorisation;

  const CallCategorisationBadgeRow({
    super.key,
    required this.categorisation,
  });

  @override
  Widget build(BuildContext context) {
    final connColor = categorisation.contactBadgeColor;

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Flexible(
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2.5),
            decoration: BoxDecoration(
              color: connColor.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(AppRadius.compact),
              border: Border.all(
                color: connColor.withValues(alpha: 0.35),
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  categorisation.connectedTo.icon,
                  size: 11,
                  color: connColor,
                ),
                const SizedBox(width: 4),
                Flexible(
                  child: Text(
                    categorisation.contactDisplayLabel,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w700,
                      color: connColor,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

/// Detailed categorisation card for call details views (e.g. [RecordingAnalysisBottomSheet])
class CallCategorisationDetailCard extends StatelessWidget {
  final CallCategorisation categorisation;

  const CallCategorisationDetailCard({
    super.key,
    required this.categorisation,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surfaceColor = isDark ? const Color(0xFF141C2E) : const Color(0xFFF8FAFC);
    final borderColor = isDark ? const Color(0xFF26354D) : AppColors.lightBorder;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? const Color(0xFF94A3B8) : AppColors.lightTextSecondary;

    final initColor = categorisation.initiatorBadgeColor;
    final connColor = categorisation.contactBadgeColor;

    return Container(
      decoration: BoxDecoration(
        color: surfaceColor,
        borderRadius: BorderRadius.circular(AppRadius.md),
        border: Border.all(color: borderColor),
      ),
      padding: const EdgeInsets.all(AppSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Section Title
          Row(
            children: [
              Icon(
                Icons.category_rounded,
                size: 16,
                color: AppColors.brandPrimary,
              ),
              const SizedBox(width: 6),
              Text(
                'Call Categorisation Details',
                style: AppTypography.bodySmall(color: textPrimary).copyWith(fontWeight: FontWeight.w600),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),
          const Divider(height: 1),
          const SizedBox(height: AppSpacing.sm),

          // 2 Column Grid: Initiator & Recipient
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Initiated From
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Initiated From',
                      style: AppTypography.caption(color: textSecondary),
                    ),
                    const SizedBox(height: 4),
                    Row(
                      children: [
                        Icon(
                          categorisation.initiatedFrom?.icon ?? Icons.phone_in_talk_rounded,
                          size: 14,
                          color: initColor,
                        ),
                        const SizedBox(width: 4),
                        Flexible(
                          child: Text(
                            categorisation.initiatedFrom?.label ?? 'Line Unspecified',
                            style: AppTypography.bodySmall(color: initColor).copyWith(fontWeight: FontWeight.w600),
                          ),
                        ),
                      ],
                    ),
                    if (categorisation.initiatorNumber != null) ...[
                      const SizedBox(height: 2),
                      Text(
                        '+91 ${categorisation.initiatorNumber}',
                        style: AppTypography.caption(color: textSecondary),
                      ),
                    ],
                  ],
                ),
              ),

              Container(
                width: 1,
                height: 48,
                color: borderColor,
                margin: const EdgeInsets.symmetric(horizontal: AppSpacing.sm),
              ),

              // Connected To
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Connected To',
                      style: AppTypography.caption(color: textSecondary),
                    ),
                    const SizedBox(height: 4),
                    Row(
                      children: [
                        Icon(
                          categorisation.connectedTo.icon,
                          size: 14,
                          color: connColor,
                        ),
                        const SizedBox(width: 4),
                        Flexible(
                          child: Text(
                            categorisation.connectedTo.label,
                            style: AppTypography.bodySmall(color: connColor).copyWith(fontWeight: FontWeight.w600),
                          ),
                        ),
                      ],
                    ),
                    if (categorisation.colleagueName != null) ...[
                      const SizedBox(height: 2),
                      Text(
                        categorisation.colleagueName!,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppTypography.caption(color: textPrimary).copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      if (categorisation.colleagueDesignation != null)
                        Text(
                          categorisation.colleagueDesignation!,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: AppTypography.small(color: textSecondary),
                        ),
                    ] else if (categorisation.contactNumber != null) ...[
                      const SizedBox(height: 2),
                      Text(
                        categorisation.contactNumber!,
                        style: AppTypography.caption(color: textSecondary),
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// Interactive selector widget used inside [OutcomeBottomSheet] and [ManualCallOutcomeBottomSheet]
class CallCategorisationSelectorWidget extends StatelessWidget {
  final CallInitiatorType selectedInitiator;
  final ValueChanged<CallInitiatorType> onInitiatorChanged;
  final CallContactType selectedContactType;
  final ValueChanged<CallContactType> onContactTypeChanged;
  final String? colleagueName;
  final String? companyPhone;

  const CallCategorisationSelectorWidget({
    super.key,
    required this.selectedInitiator,
    required this.onInitiatorChanged,
    required this.selectedContactType,
    required this.onContactTypeChanged,
    this.colleagueName,
    this.companyPhone,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surfaceColor = isDark ? const Color(0xFF141C2E) : const Color(0xFFF1F5F9);
    final borderColor = isDark ? const Color(0xFF26354D) : AppColors.lightBorder;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? const Color(0xFF94A3B8) : AppColors.lightTextSecondary;

    return Container(
      padding: const EdgeInsets.all(AppSpacing.md),
      decoration: BoxDecoration(
        color: surfaceColor,
        borderRadius: BorderRadius.circular(AppRadius.md),
        border: Border.all(color: borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.tune_rounded,
                size: 15,
                color: AppColors.brandPrimary,
              ),
              const SizedBox(width: 6),
              Text(
                'Call Categorisation',
                style: AppTypography.bodySmall(color: textPrimary).copyWith(fontWeight: FontWeight.w600),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),

          // ─── 1. Call Initiated From ───────────────────────────────────────
          Text(
            'Call Initiated From:',
            style: AppTypography.caption(color: textSecondary),
          ),
          const SizedBox(height: 6),
          Row(
            children: [
              Expanded(
                child: _buildChoiceChip(
                  context,
                  title: 'Company Number',
                  subtitle: companyPhone != null && companyPhone!.isNotEmpty ? companyPhone! : null,
                  icon: Icons.business_center_rounded,
                  isSelected: selectedInitiator == CallInitiatorType.company,
                  activeColor: const Color(0xFF0284C7),
                  onTap: () => onInitiatorChanged(CallInitiatorType.company),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _buildChoiceChip(
                  context,
                  title: 'Personal Number',
                  subtitle: null,
                  icon: Icons.phone_android_rounded,
                  isSelected: selectedInitiator == CallInitiatorType.personal,
                  activeColor: const Color(0xFFD97706),
                  onTap: () => onInitiatorChanged(CallInitiatorType.personal),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.md),

          // ─── 2. Call Connected To ─────────────────────────────────────────
          Text(
            'Call Connected To:',
            style: AppTypography.caption(color: textSecondary),
          ),
          const SizedBox(height: 6),
          Row(
            children: [
              Expanded(
                child: _buildChoiceChip(
                  context,
                  title: 'Lead',
                  subtitle: null,
                  icon: Icons.gps_fixed_rounded,
                  isSelected: selectedContactType == CallContactType.lead,
                  activeColor: AppColors.brandPrimary,
                  onTap: () => onContactTypeChanged(CallContactType.lead),
                ),
              ),
              const SizedBox(width: 6),
              Expanded(
                child: _buildChoiceChip(
                  context,
                  title: 'Colleague',
                  subtitle: colleagueName,
                  icon: Icons.people_alt_rounded,
                  isSelected: selectedContactType == CallContactType.colleague,
                  activeColor: AppColors.chartPurple,
                  onTap: () => onContactTypeChanged(CallContactType.colleague),
                ),
              ),
              const SizedBox(width: 6),
              Expanded(
                child: _buildChoiceChip(
                  context,
                  title: 'Unknown',
                  subtitle: null,
                  icon: Icons.help_outline_rounded,
                  isSelected: selectedContactType == CallContactType.unknown,
                  activeColor: const Color(0xFF64748B),
                  onTap: () => onContactTypeChanged(CallContactType.unknown),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildChoiceChip(
    BuildContext context, {
    required String title,
    required String? subtitle,
    required IconData icon,
    required bool isSelected,
    required Color activeColor,
    required VoidCallback onTap,
  }) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final unselectedBg = isDark ? const Color(0xFF0F172A) : Colors.white;
    final unselectedBorder = isDark ? const Color(0xFF334155) : const Color(0xFFCBD5E1);

    return InkWell(
      borderRadius: BorderRadius.circular(AppRadius.compact),
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 150),
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 7),
        decoration: BoxDecoration(
          color: isSelected ? activeColor.withValues(alpha: 0.15) : unselectedBg,
          borderRadius: BorderRadius.circular(AppRadius.compact),
          border: Border.all(
            color: isSelected ? activeColor : unselectedBorder,
            width: isSelected ? 1.5 : 1.0,
          ),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  icon,
                  size: 13,
                  color: isSelected ? activeColor : (isDark ? Colors.white70 : Colors.black87),
                ),
                const SizedBox(width: 4),
                Flexible(
                  child: Text(
                    title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                      color: isSelected ? activeColor : (isDark ? Colors.white70 : Colors.black87),
                    ),
                  ),
                ),
              ],
            ),
            if (subtitle != null && subtitle.isNotEmpty) ...[
              const SizedBox(height: 2),
              Text(
                subtitle,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 9,
                  color: isSelected ? activeColor : (isDark ? Colors.white38 : Colors.black45),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
