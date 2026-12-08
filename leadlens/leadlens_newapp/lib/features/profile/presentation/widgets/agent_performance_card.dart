import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../../core/utils/autodialer_formatters.dart';
import '../../../autodialer/presentation/providers/stats_providers.dart';

/// LeadLens Enterprise — Agent Personal Performance Card Component
///
/// Displays personal daily performance stats powered by GET /mobile/stats/me:
/// - Total Calls (incoming vs outgoing)
/// - Connected & Missed calls
/// - Callback Needed (unresponded) & Responded counts
/// - Talk Time & Avg duration
/// - Dialer Sessions & Calls Placed from dialer_totals
class AgentPerformanceCard extends ConsumerWidget {
  const AgentPerformanceCard({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final statsAsync = ref.watch(mobileStatsProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final elevatedColor = isDark ? AppColors.darkElevatedSurface : AppColors.lightElevatedSurface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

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
            // ─── Header Row ─────────────────────────────────────────────────
            Row(
              children: [
                Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    color: AppColors.brandPrimary.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Icon(
                    Icons.insights_rounded,
                    color: AppColors.brandPrimary,
                    size: 24,
                  ),
                ),
                const SizedBox(width: AppSpacing.md),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Daily Performance',
                        style: AppTypography.h3(color: textPrimary).copyWith(
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        "Today's calling overview & dialer stats",
                        style: AppTypography.bodySmall(color: textSecondary),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.refresh_rounded, size: 20),
                  tooltip: 'Refresh Stats',
                  color: textSecondary,
                  onPressed: () => ref.refresh(mobileStatsProvider),
                ),
              ],
            ),
            const SizedBox(height: AppSpacing.lg),

            // ─── Content Body ───────────────────────────────────────────────
            statsAsync.when(
              loading: () => const Padding(
                padding: EdgeInsets.symmetric(vertical: 24),
                child: Center(
                  child: SizedBox(
                    width: 24,
                    height: 24,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  ),
                ),
              ),
              error: (err, _) => Container(
                padding: const EdgeInsets.all(AppSpacing.md),
                decoration: BoxDecoration(
                  color: AppColors.errorSoft.withValues(alpha: 0.15),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: AppColors.error.withValues(alpha: 0.3)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.error_outline_rounded, color: AppColors.error, size: 20),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Unable to load performance metrics',
                        style: AppTypography.bodySmall(color: AppColors.error),
                      ),
                    ),
                    TextButton(
                      onPressed: () => ref.refresh(mobileStatsProvider),
                      child: const Text('Retry'),
                    ),
                  ],
                ),
              ),
              data: (stats) {
                final totals = stats.totals;
                final dialerTotals = stats.dialerTotals;

                return Column(
                  children: [
                    // 2-column or 3-column stats grid
                    LayoutBuilder(
                      builder: (context, constraints) {
                        final isCompact = constraints.maxWidth < 450;
                        final colCount = isCompact ? 2 : 3;
                        final itemWidth = (constraints.maxWidth - ((colCount - 1) * 8)) / colCount;

                        final talkTimeDisplay = AutodialerFormatters.formatDurationCompact(totals.talkTimeSeconds);
                        final avgTalkDisplay = AutodialerFormatters.formatDurationCompact(totals.avgDurationSeconds.round());

                        return Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: [
                            _buildStatTile(
                              width: itemWidth,
                              elevatedColor: elevatedColor,
                              borderColor: borderColor,
                              textPrimary: textPrimary,
                              textSecondary: textSecondary,
                              label: 'Total Calls',
                              value: '${totals.totalCalls}',
                              subtitle: '${totals.outgoing} out • ${totals.incoming} in',
                              icon: Icons.phone_rounded,
                              iconColor: AppColors.brandPrimary,
                            ),
                            _buildStatTile(
                              width: itemWidth,
                              elevatedColor: elevatedColor,
                              borderColor: borderColor,
                              textPrimary: textPrimary,
                              textSecondary: textSecondary,
                              label: 'Connected',
                              value: '${totals.answered}',
                              subtitle: totals.totalCalls > 0
                                  ? '${((totals.answered / totals.totalCalls) * 100).round()}% connected'
                                  : '0% connected',
                              icon: Icons.phone_callback_rounded,
                              iconColor: AppColors.success,
                            ),
                            _buildStatTile(
                              width: itemWidth,
                              elevatedColor: elevatedColor,
                              borderColor: borderColor,
                              textPrimary: textPrimary,
                              textSecondary: textSecondary,
                              label: 'Missed Calls',
                              value: '${totals.missed}',
                              subtitle: totals.unrespondedCalls > 0
                                  ? '${totals.unrespondedCalls} pending'
                                  : 'All responded',
                              icon: Icons.phone_missed_rounded,
                              iconColor: totals.missed > 0 ? AppColors.error : textSecondary,
                            ),
                            _buildStatTile(
                              width: itemWidth,
                              elevatedColor: elevatedColor,
                              borderColor: borderColor,
                              textPrimary: textPrimary,
                              textSecondary: textSecondary,
                              label: 'Callback Needed',
                              value: '${totals.unrespondedCalls}',
                              subtitle: totals.unrespondedCalls > 0 ? 'Urgent attention' : 'Zero backlog',
                              icon: Icons.notification_important_rounded,
                              iconColor: totals.unrespondedCalls > 0 ? const Color(0xFFF97316) : textSecondary,
                              badgeColor: totals.unrespondedCalls > 0 ? const Color(0xFFF97316) : null,
                            ),
                            _buildStatTile(
                              width: itemWidth,
                              elevatedColor: elevatedColor,
                              borderColor: borderColor,
                              textPrimary: textPrimary,
                              textSecondary: textSecondary,
                              label: 'Responded',
                              value: '${totals.respondedCalls}',
                              subtitle: 'Callbacks made',
                              icon: Icons.check_circle_outline_rounded,
                              iconColor: AppColors.success,
                            ),
                            _buildStatTile(
                              width: itemWidth,
                              elevatedColor: elevatedColor,
                              borderColor: borderColor,
                              textPrimary: textPrimary,
                              textSecondary: textSecondary,
                              label: 'Talk Time',
                              value: talkTimeDisplay,
                              subtitle: 'avg $avgTalkDisplay',
                              icon: Icons.timer_outlined,
                              iconColor: const Color(0xFFF59E0B),
                            ),
                          ],
                        );
                      },
                    ),

                    // ─── Dialer Activity Banner (if sessions or calls placed > 0) ───
                    if (dialerTotals.totalSessions > 0 || dialerTotals.callsPlaced > 0) ...[
                      const SizedBox(height: AppSpacing.md),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                        decoration: BoxDecoration(
                          color: AppColors.brandPrimary.withValues(alpha: 0.08),
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: AppColors.brandPrimary.withValues(alpha: 0.25)),
                        ),
                        child: Row(
                          children: [
                            const Icon(
                              Icons.headset_mic_rounded,
                              color: AppColors.brandPrimary,
                              size: 20,
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Auto Dialer Activity',
                                    style: AppTypography.small(color: textPrimary).copyWith(
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  const SizedBox(height: 1),
                                  Text(
                                    '${dialerTotals.totalSessions} Sessions • ${dialerTotals.callsPlaced} Calls Placed',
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
                );
              },
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStatTile({
    required double width,
    required Color elevatedColor,
    required Color borderColor,
    required Color textPrimary,
    required Color textSecondary,
    required String label,
    required String value,
    required String subtitle,
    required IconData icon,
    required Color iconColor,
    Color? badgeColor,
  }) {
    return Container(
      width: width,
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
      decoration: BoxDecoration(
        color: elevatedColor,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(
          color: badgeColor != null ? badgeColor.withValues(alpha: 0.4) : borderColor,
          width: badgeColor != null ? 1.5 : 1.0,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  label,
                  style: AppTypography.caption(color: textSecondary).copyWith(
                    fontSize: 11,
                    fontWeight: FontWeight.w500,
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              const SizedBox(width: 4),
              Icon(icon, size: 14, color: iconColor),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            value,
            style: AppTypography.h3(color: textPrimary).copyWith(
              fontWeight: FontWeight.w700,
              fontSize: 17,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            subtitle,
            style: TextStyle(
              fontSize: 10,
              color: badgeColor ?? textSecondary,
              fontWeight: badgeColor != null ? FontWeight.w600 : FontWeight.w400,
            ),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
        ],
      ),
    );
  }
}
