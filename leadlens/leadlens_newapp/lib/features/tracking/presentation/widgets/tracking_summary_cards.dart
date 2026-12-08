import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../domain/models/tracking_models.dart';
import '../../domain/utils/tracking_formatters.dart';

class TrackingSummaryCards extends StatelessWidget {
  final TrackingTotals totals;
  final String? activeDirection; // 'incoming' | 'outgoing' | null
  final void Function(String direction) onToggleDirection;

  const TrackingSummaryCards({
    super.key,
    required this.totals,
    required this.activeDirection,
    required this.onToggleDirection,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
      child: Column(
        children: [
          // ─── 1. Main Summary Card (Total Talk Time & Total Logs) ───────────
          Card(
            elevation: 0,
            color: surfaceColor,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(AppRadius.lg),
              side: BorderSide(color: borderColor),
            ),
            child: Padding(
              padding: const EdgeInsets.all(AppSpacing.lg),
              child: Row(
                children: [
                  // Left side: Stopwatch icon + TOTAL TALK TIME
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      color: AppColors.infoSoft.withValues(alpha: 0.15),
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(
                      Icons.timer_outlined,
                      color: AppColors.info,
                      size: 24,
                    ),
                  ),
                  const SizedBox(width: AppSpacing.md),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'TOTAL TALK TIME',
                          style: AppTypography.small(color: textSecondary).copyWith(
                            fontWeight: FontWeight.w600,
                            letterSpacing: 0.8,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          TrackingFormatters.formatSummaryTalkTime(totals.talkTimeSeconds),
                          style: AppTypography.h3(color: textPrimary).copyWith(
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ],
                    ),
                  ),

                  // Vertical divider
                  Container(
                    height: 40,
                    width: 1,
                    color: borderColor,
                    margin: const EdgeInsets.symmetric(horizontal: AppSpacing.md),
                  ),

                  // Right side: TOTAL LOGS with large green number
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'TOTAL LOGS',
                        style: AppTypography.small(color: textSecondary).copyWith(
                          fontWeight: FontWeight.w600,
                          letterSpacing: 0.8,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        TrackingFormatters.formatCount(totals.totalLogs),
                        style: AppTypography.h2(color: AppColors.success).copyWith(
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: AppSpacing.md),

          // ─── 2. Incoming & Outgoing Side-by-Side Cards ──────────────────────
          Row(
            children: [
              // Incoming Card
              Expanded(
                child: _buildDirectionCard(
                  context: context,
                  title: 'Incoming',
                  icon: Icons.call_received_rounded,
                  iconColor: AppColors.success,
                  totalCount: totals.incoming,
                  answeredCount: totals.incomingAnswered,
                  answeredColor: AppColors.success,
                  isSelected: activeDirection == 'incoming',
                  onTap: () => onToggleDirection('incoming'),
                ),
              ),
              const SizedBox(width: AppSpacing.md),

              // Outgoing Card
              Expanded(
                child: _buildDirectionCard(
                  context: context,
                  title: 'Outgoing',
                  icon: Icons.call_made_rounded,
                  iconColor: AppColors.brandPrimary,
                  totalCount: totals.outgoing,
                  answeredCount: totals.outgoingAnswered,
                  answeredColor: AppColors.brandPrimary,
                  isSelected: activeDirection == 'outgoing',
                  onTap: () => onToggleDirection('outgoing'),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildDirectionCard({
    required BuildContext context,
    required String title,
    required IconData icon,
    required Color iconColor,
    required int totalCount,
    required int answeredCount,
    required Color answeredColor,
    required bool isSelected,
    required VoidCallback onTap,
  }) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final borderColor = isSelected
        ? iconColor
        : (isDark ? AppColors.darkBorder : AppColors.lightBorder);
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    return Card(
      elevation: 0,
      color: isSelected ? iconColor.withValues(alpha: 0.08) : surfaceColor,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppRadius.lg),
        side: BorderSide(
          color: borderColor,
          width: isSelected ? 2 : 1,
        ),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppRadius.lg),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.md),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 32,
                    height: 32,
                    decoration: BoxDecoration(
                      color: iconColor.withValues(alpha: 0.15),
                      shape: BoxShape.circle,
                    ),
                    child: Icon(icon, color: iconColor, size: 18),
                  ),
                  const SizedBox(width: AppSpacing.sm),
                  Text(
                    title,
                    style: AppTypography.bodyMediumEmphasis(color: textPrimary),
                  ),
                  const Spacer(),
                  if (isSelected)
                    Icon(Icons.check_circle_rounded, size: 16, color: iconColor),
                ],
              ),
              const SizedBox(height: AppSpacing.sm),
              Text(
                'Total: ${TrackingFormatters.formatCount(totalCount)}',
                style: AppTypography.bodySmall(color: textSecondary),
              ),
              const SizedBox(height: 2),
              Text(
                'Answered ${TrackingFormatters.formatCount(answeredCount)}',
                style: AppTypography.bodySmall(color: answeredColor).copyWith(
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
