import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../../core/utils/autodialer_formatters.dart';
import '../../../../core/widgets/app_bottom_nav_bar.dart';
import '../../../../core/widgets/app_by_day_bar_chart.dart';
import '../../../../core/widgets/app_loaders.dart';
import '../../../../core/widgets/app_side_panel.dart';
import '../../domain/models/autodialer_api_models.dart';
import '../providers/report_providers.dart';

/// LeadLens Enterprise — Agent Autodialer Report Screen
class AutodialerReportScreen extends ConsumerWidget {
  const AutodialerReportScreen({super.key});

  Future<void> _pickCustomRange(BuildContext context, WidgetRef ref) async {
    final now = DateTime.now();
    final picked = await showDateRangePicker(
      context: context,
      firstDate: now.subtract(const Duration(days: 365)),
      lastDate: now,
      initialDateRange: DateTimeRange(
        start: now.subtract(const Duration(days: 7)),
        end: now,
      ),
    );

    if (picked != null) {
      final success = ref.read(reportFilterProvider.notifier).setCustomRange(
            picked.start,
            picked.end,
          );
      if (!success && context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Custom date range cannot exceed 31 days.'),
            backgroundColor: AppColors.error,
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final filter = ref.watch(reportFilterProvider);
    final reportAsync = ref.watch(autodialerReportProvider);

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;
    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;

    final isWide = MediaQuery.sizeOf(context).width >= 800;

    return Scaffold(
          appBar: AppBar(
            leading: isWide
                ? null
                : Builder(
                    builder: (ctx) => IconButton(
                      icon: const Icon(Icons.menu_rounded),
                      tooltip: 'Open Navigation Drawer',
                      onPressed: () => Scaffold.of(ctx).openDrawer(),
                    ),
                  ),
            title: Text(
              'Campaign Reports',
              style: AppTypography.h3(color: textPrimary),
            ),
            actions: [
              IconButton(
                icon: const Icon(Icons.refresh_rounded),
                tooltip: 'Refresh Report',
                onPressed: () => ref.refresh(autodialerReportProvider),
              ),
            ],
          ),
          drawer: isWide
              ? null
              : const Drawer(
                  child: AppSidePanel(currentRoute: '/autodialer/report'),
                ),
          bottomNavigationBar: isWide ? null : const AppBottomNavBar(currentRoute: '/autodialer/report'),
          body: Row(
            children: [
              if (isWide) const AppSidePanel(currentRoute: '/autodialer/report'),
              Expanded(
                child: SafeArea(
                  child: RefreshIndicator(
                    onRefresh: () async => ref.refresh(autodialerReportProvider),
                    child: SingleChildScrollView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.all(AppSpacing.lg),
                      child: Center(
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 950),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              // ─── Range Chips Row ─────────────────────────────────
                              SingleChildScrollView(
                                scrollDirection: Axis.horizontal,
                                child: Row(
                                  children: [
                                    for (final preset in ReportRangePreset.values) ...[
                                      ChoiceChip(
                                        key: ValueKey('report_chip_${preset.key}'),
                                        label: Text(preset.label),
                                        selected: filter.preset == preset,
                                        selectedColor: AppColors.brandPrimary.withOpacity(0.15),
                                        backgroundColor: surfaceColor,
                                        labelStyle: filter.preset == preset
                                            ? AppTypography.bodyMediumEmphasis(
                                                color: AppColors.brandPrimary)
                                            : AppTypography.bodyMedium(color: textSecondary),
                                        side: BorderSide(
                                          color: filter.preset == preset
                                              ? AppColors.brandPrimary
                                              : borderColor,
                                        ),
                                        shape: RoundedRectangleBorder(
                                          borderRadius: BorderRadius.circular(AppRadius.pill),
                                        ),
                                        onSelected: (selected) {
                                          if (selected) {
                                            if (preset == ReportRangePreset.custom) {
                                              _pickCustomRange(context, ref);
                                            } else {
                                              ref
                                                  .read(reportFilterProvider.notifier)
                                                  .selectPreset(preset);
                                            }
                                          }
                                        },
                                      ),
                                      const SizedBox(width: AppSpacing.sm),
                                    ],
                                  ],
                                ),
                              ),
                              const SizedBox(height: AppSpacing.lg),

                              // ─── Report Content ──────────────────────────────────
                              reportAsync.when(
                                loading: () => const Center(
                                  child: Padding(
                                    padding: EdgeInsets.symmetric(vertical: 48),
                                    child: AppSkeletonBox(width: double.infinity, height: 300),
                                  ),
                                ),
                                error: (err, _) => Container(
                                  padding: const EdgeInsets.all(AppSpacing.lg),
                                  decoration: BoxDecoration(
                                    color: AppColors.errorSoft.withOpacity(0.15),
                                    borderRadius: BorderRadius.circular(AppRadius.md),
                                    border: Border.all(color: AppColors.error),
                                  ),
                                  child: Row(
                                    children: [
                                      const Icon(Icons.error_outline, color: AppColors.error),
                                      const SizedBox(width: AppSpacing.md),
                                      Expanded(
                                        child: Text(
                                          'Failed to load report: $err',
                                          style: AppTypography.bodyMedium(color: AppColors.error),
                                        ),
                                      ),
                                      TextButton(
                                        onPressed: () => ref.refresh(autodialerReportProvider),
                                        child: const Text('Retry'),
                                      ),
                                    ],
                                  ),
                                ),
                                data: (report) => _buildReportView(
                                  context,
                                  report,
                                  isDark: isDark,
                                  surfaceColor: surfaceColor,
                                  borderColor: borderColor,
                                  textPrimary: textPrimary,
                                  textSecondary: textSecondary,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        );
  }

  Widget _buildReportView(
    BuildContext context,
    AutodialerReportResponse report, {
    required bool isDark,
    required Color surfaceColor,
    required Color borderColor,
    required Color textPrimary,
    required Color textSecondary,
  }) {
    final totals = report.totals;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // ─── KPI Cards Grid ────────────────────────────────────────────────
        LayoutBuilder(
          builder: (context, constraints) {
            final colCount = constraints.maxWidth > 650 ? 3 : 2;
            return GridView.count(
              crossAxisCount: colCount,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              crossAxisSpacing: AppSpacing.md,
              mainAxisSpacing: AppSpacing.md,
              childAspectRatio: 1.5,
              children: [
                _buildKpiCard(
                  title: 'Calls Made',
                  value: AutodialerFormatters.formatIndianNumber(totals.callsMade),
                  icon: Icons.phone_forwarded_rounded,
                  iconColor: AppColors.brandPrimary,
                  surfaceColor: surfaceColor,
                  borderColor: borderColor,
                  textPrimary: textPrimary,
                  textSecondary: textSecondary,
                ),
                _buildKpiCard(
                  title: 'Connected',
                  value: AutodialerFormatters.formatIndianNumber(totals.connected),
                  icon: Icons.phone_in_talk_rounded,
                  iconColor: AppColors.success,
                  surfaceColor: surfaceColor,
                  borderColor: borderColor,
                  textPrimary: textPrimary,
                  textSecondary: textSecondary,
                ),
                _buildKpiCard(
                  title: 'Not Connected',
                  value: AutodialerFormatters.formatIndianNumber(totals.notConnected),
                  icon: Icons.phone_missed_rounded,
                  iconColor: AppColors.error,
                  surfaceColor: surfaceColor,
                  borderColor: borderColor,
                  textPrimary: textPrimary,
                  textSecondary: textSecondary,
                ),
                _buildKpiCard(
                  title: 'Talk Time',
                  value: AutodialerFormatters.formatDurationCompact(totals.talkTimeSeconds),
                  icon: Icons.access_time_rounded,
                  iconColor: AppColors.warning,
                  surfaceColor: surfaceColor,
                  borderColor: borderColor,
                  textPrimary: textPrimary,
                  textSecondary: textSecondary,
                ),
                _buildKpiCard(
                  title: 'Average Duration',
                  value: AutodialerFormatters.formatDurationClock(totals.avgTalkSeconds.round()),
                  icon: Icons.timelapse_rounded,
                  iconColor: AppColors.info,
                  surfaceColor: surfaceColor,
                  borderColor: borderColor,
                  textPrimary: textPrimary,
                  textSecondary: textSecondary,
                ),
                _buildKpiCard(
                  title: 'Pending Outcomes',
                  value: AutodialerFormatters.formatIndianNumber(totals.pendingDispositions),
                  icon: Icons.assignment_late_outlined,
                  iconColor: totals.pendingDispositions > 0 ? AppColors.warning : textSecondary,
                  surfaceColor: surfaceColor,
                  borderColor: borderColor,
                  textPrimary: textPrimary,
                  textSecondary: textSecondary,
                ),
              ],
            );
          },
        ),
        const SizedBox(height: AppSpacing.xl),

        // ─── "Why calls didn't connect" Breakdown ─────────────────────────
        _buildUnconnectedReasonSection(
          report.byReason,
          surfaceColor: surfaceColor,
          borderColor: borderColor,
          textPrimary: textPrimary,
          textSecondary: textSecondary,
        ),
        const SizedBox(height: AppSpacing.xl),

        // ─── By-Day Activity Chart ─────────────────────────────────────────
        Text(
          'Daily Calling Performance',
          style: AppTypography.h3(color: textPrimary),
        ),
        const SizedBox(height: AppSpacing.md),
        AppByDayBarChart(
          items: report.byDay
              .map(
                (d) => ChartBarData(
                  date: d.date,
                  total: d.callsMade,
                  secondary: d.connected,
                ),
              )
              .toList(),
          primaryLabel: 'Calls',
          secondaryLabel: 'Connected',
          primaryColor: AppColors.brandPrimary,
          secondaryColor: AppColors.success,
        ),
        const SizedBox(height: AppSpacing.xl),

        // ─── "Stops" Card ──────────────────────────────────────────────────
        _buildStopsCard(
          report.pauses,
          pauseCount: totals.pauseCount,
          totalPausedSeconds: totals.pausedSeconds,
          surfaceColor: surfaceColor,
          borderColor: borderColor,
          textPrimary: textPrimary,
          textSecondary: textSecondary,
        ),
        const SizedBox(height: AppSpacing.xl),

        // ─── Sessions List ─────────────────────────────────────────────────
        _buildSessionsCard(
          report.sessions,
          surfaceColor: surfaceColor,
          borderColor: borderColor,
          textPrimary: textPrimary,
          textSecondary: textSecondary,
        ),
      ],
    );
  }

  Widget _buildKpiCard({
    required String title,
    required String value,
    required IconData icon,
    required Color iconColor,
    required Color surfaceColor,
    required Color borderColor,
    required Color textPrimary,
    required Color textSecondary,
  }) {
    return Container(
      padding: const EdgeInsets.all(AppSpacing.md),
      decoration: BoxDecoration(
        color: surfaceColor,
        borderRadius: BorderRadius.circular(AppRadius.lg),
        border: Border.all(color: borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(title, style: AppTypography.caption(color: textSecondary)),
              Icon(icon, size: 18, color: iconColor),
            ],
          ),
          Text(
            value,
            style: AppTypography.h2(color: textPrimary).copyWith(fontSize: 22),
          ),
        ],
      ),
    );
  }

  Widget _buildUnconnectedReasonSection(
    ReportByReason reasons, {
    required Color surfaceColor,
    required Color borderColor,
    required Color textPrimary,
    required Color textSecondary,
  }) {
    final reasonMap = {
      'Not Answered': reasons.notAnswered,
      'Busy': reasons.busy,
      'Switched Off': reasons.switchedOff,
      'Voicemail': reasons.voicemail,
      'Invalid Number': reasons.invalidNumber,
      'Wrong Number': reasons.wrongNumber,
      'Number Disconnected': reasons.numberDisconnected,
      'Unknown': reasons.unknown,
    };

    final totalUnconnected = reasonMap.values.fold<int>(0, (a, b) => a + b);

    return Container(
      padding: const EdgeInsets.all(AppSpacing.lg),
      decoration: BoxDecoration(
        color: surfaceColor,
        borderRadius: BorderRadius.circular(AppRadius.lg),
        border: Border.all(color: borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                "Why calls didn't connect",
                style: AppTypography.h3(color: textPrimary),
              ),
              Text(
                '$totalUnconnected calls',
                style: AppTypography.caption(color: textSecondary),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            'Reasons are estimated from ring time',
            style: AppTypography.caption(color: textSecondary).copyWith(
              fontStyle: FontStyle.italic,
            ),
          ),
          const SizedBox(height: AppSpacing.md),
          const Divider(height: 1),
          const SizedBox(height: AppSpacing.md),

          // Items
          for (final entry in reasonMap.entries)
            if (entry.value > 0 || totalUnconnected == 0) ...[
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 4),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        entry.key,
                        style: AppTypography.bodyMedium(color: textPrimary),
                      ),
                    ),
                    Text(
                      '${entry.value}',
                      style: AppTypography.bodyMediumEmphasis(color: textPrimary),
                    ),
                    const SizedBox(width: 8),
                    SizedBox(
                      width: 44,
                      child: Text(
                        totalUnconnected > 0
                            ? '${((entry.value / totalUnconnected) * 100).toStringAsFixed(0)}%'
                            : '0%',
                        style: AppTypography.caption(color: textSecondary),
                        textAlign: TextAlign.end,
                      ),
                    ),
                  ],
                ),
              ),
            ],
        ],
      ),
    );
  }

  Widget _buildStopsCard(
    List<ReportPauseItem> pauses, {
    required int pauseCount,
    required int totalPausedSeconds,
    required Color surfaceColor,
    required Color borderColor,
    required Color textPrimary,
    required Color textSecondary,
  }) {
    return Container(
      padding: const EdgeInsets.all(AppSpacing.lg),
      decoration: BoxDecoration(
        color: surfaceColor,
        borderRadius: BorderRadius.circular(AppRadius.lg),
        border: Border.all(color: borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Stops ($pauseCount)',
                style: AppTypography.h3(color: textPrimary),
              ),
              Text(
                'Total Stopped: ${AutodialerFormatters.formatDurationCompact(totalPausedSeconds)}',
                style: AppTypography.caption(color: AppColors.warning).copyWith(
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.md),
          const Divider(height: 1),
          const SizedBox(height: AppSpacing.sm),

          if (pauses.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 16),
              child: Text(
                'No session stops recorded in this range.',
                style: AppTypography.bodyMedium(color: textSecondary),
              ),
            )
          else
            ListView.separated(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              itemCount: pauses.length,
              separatorBuilder: (_, _) => const Divider(height: 16),
              itemBuilder: (context, index) {
                final p = pauses[index];
                final durationStr = AutodialerFormatters.formatDurationCompact(p.seconds);
                final timeStr = AutodialerFormatters.formatTimeOfDay(p.pausedAt);

                return Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Icon(Icons.pause_circle_outline, size: 20, color: AppColors.warning),
                    const SizedBox(width: AppSpacing.md),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Text(
                                p.reason ?? 'Unknown',
                                style: AppTypography.bodyMediumEmphasis(color: textPrimary),
                              ),
                              const SizedBox(width: 8),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                                decoration: BoxDecoration(
                                  color: AppColors.warning.withOpacity(0.12),
                                  borderRadius: BorderRadius.circular(AppRadius.pill),
                                ),
                                child: Text(
                                  durationStr,
                                  style: AppTypography.small(color: AppColors.warning)
                                      .copyWith(fontWeight: FontWeight.bold),
                                ),
                              ),
                            ],
                          ),
                          if (p.notes != null && p.notes!.isNotEmpty) ...[
                            const SizedBox(height: 2),
                            Text(
                              p.notes!,
                              style: AppTypography.caption(color: textSecondary),
                            ),
                          ],
                          const SizedBox(height: 2),
                          Text(
                            '${p.campaignName} • At $timeStr',
                            style: AppTypography.small(color: textSecondary),
                          ),
                        ],
                      ),
                    ),
                  ],
                );
              },
            ),
        ],
      ),
    );
  }

  Widget _buildSessionsCard(
    List<ReportSessionItem> sessions, {
    required Color surfaceColor,
    required Color borderColor,
    required Color textPrimary,
    required Color textSecondary,
  }) {
    return Container(
      padding: const EdgeInsets.all(AppSpacing.lg),
      decoration: BoxDecoration(
        color: surfaceColor,
        borderRadius: BorderRadius.circular(AppRadius.lg),
        border: Border.all(color: borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Session Window & Punctuality',
            style: AppTypography.h3(color: textPrimary),
          ),
          const SizedBox(height: AppSpacing.md),
          const Divider(height: 1),
          const SizedBox(height: AppSpacing.sm),

          if (sessions.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 16),
              child: Text(
                'No sessions recorded in this range.',
                style: AppTypography.bodyMedium(color: textSecondary),
              ),
            )
          else
            ListView.separated(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              itemCount: sessions.length,
              separatorBuilder: (_, _) => const Divider(height: 16),
              itemBuilder: (context, index) {
                final s = sessions[index];
                final isLate = s.lateStartSeconds > 60;
                final lateStr = isLate
                    ? 'Late by ${AutodialerFormatters.formatDurationCompact(s.lateStartSeconds)}'
                    : 'On time';

                return Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(
                      isLate ? Icons.access_time_filled : Icons.check_circle_rounded,
                      size: 20,
                      color: isLate ? AppColors.warning : AppColors.success,
                    ),
                    const SizedBox(width: AppSpacing.md),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                s.campaignName,
                                style: AppTypography.bodyMediumEmphasis(color: textPrimary),
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                decoration: BoxDecoration(
                                  color: (isLate ? AppColors.warning : AppColors.success)
                                      .withOpacity(0.12),
                                  borderRadius: BorderRadius.circular(AppRadius.pill),
                                ),
                                child: Text(
                                  lateStr,
                                  style: AppTypography.small(
                                    color: isLate ? AppColors.warning : AppColors.success,
                                  ).copyWith(fontWeight: FontWeight.bold),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Planned Window: ${AutodialerFormatters.formatTimeOfDay(s.windowStart)} - ${AutodialerFormatters.formatTimeOfDay(s.windowEnd)}',
                            style: AppTypography.caption(color: textSecondary),
                          ),
                          Text(
                            'Actual Start: ${AutodialerFormatters.formatTimeOfDay(s.startedAt)}',
                            style: AppTypography.caption(color: textSecondary),
                          ),
                        ],
                      ),
                    ),
                  ],
                );
              },
            ),
        ],
      ),
    );
  }
}
