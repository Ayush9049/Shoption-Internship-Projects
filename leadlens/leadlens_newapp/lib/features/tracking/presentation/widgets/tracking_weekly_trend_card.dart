import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../domain/models/tracking_models.dart';
import '../../domain/utils/tracking_formatters.dart';

class TrackingWeeklyTrendCard extends StatefulWidget {
  final TrackingWeeklyTrend trend;
  final String? lastCallAt; // from sync.last_call_at

  const TrackingWeeklyTrendCard({
    super.key,
    required this.trend,
    this.lastCallAt,
  });

  @override
  State<TrackingWeeklyTrendCard> createState() => _TrackingWeeklyTrendCardState();
}

class _TrackingWeeklyTrendCardState extends State<TrackingWeeklyTrendCard> {
  int? _selectedBarIndex;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final elevatedColor = isDark ? AppColors.darkElevatedSurface : AppColors.lightElevatedSurface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    final days = widget.trend.days;
    final maxCalls = days.isEmpty ? 1 : math.max(1, days.map((e) => e.calls).reduce(math.max));

    // Determine current weekday in IST (0 = Sun, 1 = Mon, ..., 6 = Sat)
    final nowIst = TrackingFormatters.nowIst();
    final todayWeekdayIndex = nowIst.weekday % 7;

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
      child: Card(
        elevation: 0,
        color: surfaceColor,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppRadius.lg),
          side: BorderSide(color: borderColor),
        ),
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.lg),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // ─── Header: Title & "This week" Pill ───────────────────────────
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      'Weekly Performance Trend',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTypography.bodyLarge(color: textPrimary).copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  const SizedBox(width: AppSpacing.sm),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: AppColors.brandPrimary.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(AppRadius.pill),
                      border: Border.all(
                        color: AppColors.brandPrimary.withValues(alpha: 0.3),
                      ),
                    ),
                    child: Text(
                      'This week',
                      style: AppTypography.small(color: AppColors.brandPrimary).copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.lg),

              // ─── 7 Vertical Gradient Bars (Sun to Sat) ──────────────────────
              SizedBox(
                height: 152,
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: List.generate(days.length, (index) {
                    final day = days[index];
                    final isToday = index == todayWeekdayIndex;
                    final isSelected = _selectedBarIndex == index;

                    // Compute bar height relative to maxCalls (min 6px for zero calls)
                    final ratio = day.calls / maxCalls;
                    final barHeight = math.max(6.0, ratio * 88);

                    final dayLabel = day.weekday.toUpperCase();

                    return Expanded(
                      child: GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onTap: () {
                          setState(() {
                            _selectedBarIndex = isSelected ? null : index;
                          });
                        },
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.end,
                          children: [
                            // Call count label on top of bar
                            Text(
                              '${day.calls}',
                              style: TextStyle(
                                fontSize: 10,
                                fontWeight: FontWeight.w600,
                                color: isToday ? AppColors.brandPrimary : textSecondary,
                              ),
                            ),
                            const SizedBox(height: 4),

                            // Gradient Bar
                            Container(
                              width: 22,
                              height: barHeight,
                              decoration: BoxDecoration(
                                gradient: const LinearGradient(
                                  begin: Alignment.topCenter,
                                  end: Alignment.bottomCenter,
                                  colors: [
                                    Color(0xFF10B981), // Teal
                                    Color(0xFF2F80ED), // Blue
                                  ],
                                ),
                                borderRadius: BorderRadius.circular(4),
                                border: isToday
                                    ? Border.all(color: Colors.white, width: 1.5)
                                    : (isSelected ? Border.all(color: AppColors.brandPrimary, width: 1.5) : null),
                                boxShadow: isToday
                                    ? [
                                        BoxShadow(
                                          color: AppColors.brandPrimary.withValues(alpha: 0.3),
                                          blurRadius: 6,
                                          spreadRadius: 1,
                                        ),
                                      ]
                                    : null,
                              ),
                            ),
                            const SizedBox(height: 8),

                            // Day Label below bar (highlighted for Today)
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
                              decoration: isToday
                                  ? BoxDecoration(
                                      color: AppColors.brandPrimary,
                                      borderRadius: BorderRadius.circular(AppRadius.compact),
                                    )
                                  : null,
                              child: Text(
                                dayLabel,
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: isToday ? FontWeight.bold : FontWeight.w500,
                                  color: isToday ? Colors.white : textSecondary,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    );
                  }),
                ),
              ),

              // ─── Selected Day Details Overlay ──────────────────────────────
              if (_selectedBarIndex != null && _selectedBarIndex! < days.length) ...[
                const SizedBox(height: AppSpacing.md),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(
                    color: elevatedColor,
                    borderRadius: BorderRadius.circular(AppRadius.md),
                    border: Border.all(color: borderColor),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        '${days[_selectedBarIndex!].weekday.toUpperCase()} • ${days[_selectedBarIndex!].date}',
                        style: AppTypography.bodySmall(color: textPrimary).copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      Text(
                        '${days[_selectedBarIndex!].calls} calls • ${TrackingFormatters.formatSummaryTalkTime(days[_selectedBarIndex!].talkTimeSeconds)}',
                        style: AppTypography.bodySmall(color: AppColors.brandPrimary).copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                ),
              ],

              // ─── Latest Call Line (Under Chart) ────────────────────────────
              // Per change request: "Show the CALL time everywhere, never the sync time.
              // Replace the line under the weekly chart with 'Latest call: 17 Oct, 9:27 AM' from sync.last_call_at (hidden when there are no calls)."
              if (widget.lastCallAt != null && widget.lastCallAt!.isNotEmpty) ...[
                const SizedBox(height: AppSpacing.md),
                const Divider(height: 1),
                const SizedBox(height: AppSpacing.sm),
                Row(
                  children: [
                    const Icon(
                      Icons.phone_in_talk_rounded,
                      size: 15,
                      color: AppColors.brandPrimary,
                    ),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        'Latest call: ${TrackingFormatters.formatCallTimestamp(widget.lastCallAt!)}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppTypography.caption(color: textSecondary).copyWith(
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
