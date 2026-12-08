import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../theme/app_colors.dart';
import '../theme/app_typography.dart';
import '../utils/autodialer_formatters.dart';

class ChartBarData {
  final String date;
  final int total;
  final int secondary;
  final String? label;

  const ChartBarData({
    required this.date,
    required this.total,
    this.secondary = 0,
    this.label,
  });
}

class AppByDayBarChart extends StatefulWidget {
  final List<ChartBarData> items;
  final String primaryLabel;
  final String secondaryLabel;
  final Color primaryColor;
  final Color secondaryColor;
  final double height;

  const AppByDayBarChart({
    super.key,
    required this.items,
    this.primaryLabel = 'Calls',
    this.secondaryLabel = 'Connected',
    this.primaryColor = AppColors.chartPrimary,
    this.secondaryColor = AppColors.chartSecondary,
    this.height = 180,
  });

  @override
  State<AppByDayBarChart> createState() => _AppByDayBarChartState();
}

class _AppByDayBarChartState extends State<AppByDayBarChart> {
  int? _hoveredIndex;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    if (widget.items.isEmpty) {
      return Container(
        height: widget.height,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: surfaceColor,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: borderColor),
        ),
        child: Text(
          'No activity recorded in this range',
          style: AppTypography.bodyMedium(color: textSecondary),
        ),
      );
    }

    final maxVal = widget.items.fold<int>(
      0,
      (max, item) => math.max(max, math.max(item.total, item.secondary)),
    );
    final effectiveMax = maxVal > 0 ? maxVal : 1;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: surfaceColor,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Legend
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              _LegendItem(color: widget.primaryColor, label: widget.primaryLabel),
              if (widget.secondaryLabel.isNotEmpty) ...[
                const SizedBox(width: 16),
                _LegendItem(color: widget.secondaryColor, label: widget.secondaryLabel),
              ],
            ],
          ),
          const SizedBox(height: 16),

          // Bars Container
          SizedBox(
            height: widget.height,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                for (int i = 0; i < widget.items.length; i++) ...[
                  Expanded(
                    child: _BarColumn(
                      item: widget.items[i],
                      maxVal: effectiveMax,
                      isSelected: _hoveredIndex == i,
                      primaryColor: widget.primaryColor,
                      secondaryColor: widget.secondaryColor,
                      onTap: () {
                        setState(() {
                          _hoveredIndex = (_hoveredIndex == i) ? null : i;
                        });
                      },
                    ),
                  ),
                  if (i < widget.items.length - 1) const SizedBox(width: 8),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _LegendItem extends StatelessWidget {
  final Color color;
  final String label;

  const _LegendItem({required this.color, required this.label});

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textColor = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 8,
          height: 8,
          decoration: BoxDecoration(
            color: color,
            borderRadius: BorderRadius.circular(2),
          ),
        ),
        const SizedBox(width: 6),
        Text(
          label,
          style: AppTypography.small(color: textColor),
        ),
      ],
    );
  }
}

class _BarColumn extends StatelessWidget {
  final ChartBarData item;
  final int maxVal;
  final bool isSelected;
  final Color primaryColor;
  final Color secondaryColor;
  final VoidCallback onTap;

  const _BarColumn({
    required this.item,
    required this.maxVal,
    required this.isSelected,
    required this.primaryColor,
    required this.secondaryColor,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textTertiary = isDark ? AppColors.darkTextTertiary : AppColors.lightTextTertiary;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;

    final primaryHeightRatio = (item.total / maxVal).clamp(0.05, 1.0);
    final secondaryHeightRatio = (item.secondary / maxVal).clamp(0.0, 1.0);

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(6),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.end,
        children: [
          // Value Tooltip on selection
          if (isSelected)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              margin: const EdgeInsets.only(bottom: 4),
              decoration: BoxDecoration(
                color: isDark ? AppColors.darkElevatedSurface : AppColors.lightElevatedSurface,
                borderRadius: BorderRadius.circular(4),
                border: Border.all(
                  color: isDark ? AppColors.darkBorder : AppColors.lightBorder,
                ),
              ),
              child: Text(
                '${item.total}${item.secondary > 0 ? " / ${item.secondary}" : ""}',
                style: AppTypography.small(color: textPrimary).copyWith(fontSize: 9),
              ),
            ),

          // Bars
          Expanded(
            child: Align(
              alignment: Alignment.bottomCenter,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  // Primary Bar
                  Flexible(
                    child: FractionallySizedBox(
                      heightFactor: primaryHeightRatio,
                      child: Container(
                        width: 10,
                        decoration: BoxDecoration(
                          color: primaryColor,
                          borderRadius: const BorderRadius.vertical(top: Radius.circular(3)),
                        ),
                      ),
                    ),
                  ),
                  if (item.secondary > 0) ...[
                    const SizedBox(width: 2),
                    Flexible(
                      child: FractionallySizedBox(
                        heightFactor: secondaryHeightRatio > 0 ? secondaryHeightRatio : 0.04,
                        child: Container(
                          width: 10,
                          decoration: BoxDecoration(
                            color: secondaryColor,
                            borderRadius: const BorderRadius.vertical(top: Radius.circular(3)),
                          ),
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
          const SizedBox(height: 8),

          // Date Label
          Text(
            AutodialerFormatters.formatByDayDate(item.date),
            style: AppTypography.small(color: textTertiary).copyWith(fontSize: 10),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
        ],
      ),
    );
  }
}
