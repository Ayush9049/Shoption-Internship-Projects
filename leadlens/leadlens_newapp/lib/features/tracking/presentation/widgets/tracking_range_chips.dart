import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../domain/models/tracking_models.dart';
import '../../domain/utils/tracking_formatters.dart';

class TrackingRangeChips extends StatelessWidget {
  final TrackingRangePreset selectedPreset;
  final String? customFrom;
  final String? customTo;
  final void Function(TrackingRangePreset preset, {String? from, String? to}) onSelectPreset;

  const TrackingRangeChips({
    super.key,
    required this.selectedPreset,
    this.customFrom,
    this.customTo,
    required this.onSelectPreset,
  });

  Future<void> _handleCustomDateRange(BuildContext context) async {
    final nowIst = TrackingFormatters.nowIst();
    final firstDate = nowIst.subtract(const Duration(days: 366));

    final picked = await showDateRangePicker(
      context: context,
      firstDate: firstDate,
      lastDate: nowIst,
      initialDateRange: DateTimeRange(
        start: nowIst.subtract(const Duration(days: 7)),
        end: nowIst,
      ),
      builder: (context, child) {
        return Theme(
          data: Theme.of(context).copyWith(
            colorScheme: Theme.of(context).colorScheme.copyWith(
                  primary: AppColors.brandPrimary,
                  onPrimary: Colors.white,
                  surface: AppColors.darkSurface,
                  onSurface: AppColors.darkTextPrimary,
                ),
          ),
          child: child ?? const SizedBox.shrink(),
        );
      },
    );

    if (picked != null) {
      final fromStr =
          '${picked.start.year}-${picked.start.month.toString().padLeft(2, '0')}-${picked.start.day.toString().padLeft(2, '0')}';
      final toStr =
          '${picked.end.year}-${picked.end.month.toString().padLeft(2, '0')}-${picked.end.day.toString().padLeft(2, '0')}';
      onSelectPreset(TrackingRangePreset.custom, from: fromStr, to: toStr);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surfaceColor = isDark ? AppColors.darkElevatedSurface : AppColors.lightElevatedSurface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      physics: const BouncingScrollPhysics(),
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
      child: Row(
        children: TrackingRangePreset.values.map((preset) {
          final isSelected = selectedPreset == preset;

          String label = preset.label;
          if (preset == TrackingRangePreset.custom && customFrom != null && customTo != null) {
            label = '$customFrom → $customTo';
          }

          return Padding(
            padding: const EdgeInsets.only(right: AppSpacing.sm),
            child: InkWell(
              borderRadius: BorderRadius.circular(AppRadius.pill),
              onTap: () {
                if (preset == TrackingRangePreset.custom) {
                  _handleCustomDateRange(context);
                } else {
                  onSelectPreset(preset);
                }
              },
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 200),
                padding: const EdgeInsets.symmetric(
                  horizontal: AppSpacing.md,
                  vertical: AppSpacing.sm,
                ),
                decoration: BoxDecoration(
                  color: isSelected ? AppColors.brandPrimary : surfaceColor,
                  borderRadius: BorderRadius.circular(AppRadius.pill),
                  border: Border.all(
                    color: isSelected ? AppColors.brandPrimary : borderColor,
                  ),
                ),
                child: Text(
                  label,
                  style: AppTypography.bodySmall(
                    color: isSelected ? Colors.white : textSecondary,
                  ).copyWith(
                    fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
                  ),
                ),
              ),
            ),
          );
        }).toList(),
      ),
    );
  }
}
