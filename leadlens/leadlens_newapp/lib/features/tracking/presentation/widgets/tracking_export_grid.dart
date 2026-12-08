import '../providers/tracking_providers.dart';
import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../domain/models/tracking_models.dart';
import '../../domain/utils/tracking_formatters.dart';

class TrackingExportGrid extends StatelessWidget {
  final TrackingCounts counts;
  final bool isOffline;
  final String? activeExportKey;
  final TrackingTabFilter activeTab;
  final Future<void> Function(String key, String format, String filter) onExport;

  const TrackingExportGrid({
    super.key,
    required this.counts,
    required this.isOffline,
    required this.activeExportKey,
    this.activeTab = TrackingTabFilter.all,
    required this.onExport,
  });

  @override
  Widget build(BuildContext context) {
    final allCount = counts.all;
    final missedCount = counts.missed;
    final unrespondedCount = counts.unresponded;
    final respondedCount = counts.responded;

    final String secondKeyName;
    final String secondLabel;
    final Color secondAccent;
    final bool secondDisabled;
    final String secondFilter;

    switch (activeTab) {
      case TrackingTabFilter.unresponded:
        secondKeyName = 'unresponded_csv';
        secondLabel = 'Callback CSV (${TrackingFormatters.formatCount(unrespondedCount)})';
        secondAccent = AppColors.warning;
        secondDisabled = isOffline || unrespondedCount == 0;
        secondFilter = 'unresponded';
        break;
      case TrackingTabFilter.responded:
        secondKeyName = 'responded_csv';
        secondLabel = 'Responded CSV (${TrackingFormatters.formatCount(respondedCount)})';
        secondAccent = AppColors.success;
        secondDisabled = isOffline || respondedCount == 0;
        secondFilter = 'responded';
        break;
      case TrackingTabFilter.all:
      case TrackingTabFilter.missed:
        secondKeyName = 'missed_csv';
        secondLabel = 'Missed CSV (${TrackingFormatters.formatCount(missedCount)})';
        secondAccent = AppColors.error;
        secondDisabled = isOffline || missedCount == 0;
        secondFilter = 'missed';
        break;
    }

    final activeFilterKey = activeTab.apiKey;
    final isFiltered = activeTab != TrackingTabFilter.all;
    final currentTabCount = activeTab == TrackingTabFilter.all
        ? allCount
        : (activeTab == TrackingTabFilter.missed
            ? missedCount
            : (activeTab == TrackingTabFilter.unresponded ? unrespondedCount : respondedCount));

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Blue small caps header
          Text(
            'EXPORT OPTIONS',
            style: AppTypography.small(
              color: AppColors.brandPrimary,
            ).copyWith(
              fontWeight: FontWeight.w700,
              letterSpacing: 1.2,
            ),
          ),
          const SizedBox(height: AppSpacing.sm),

          // 2x2 Grid of export buttons
          Column(
            children: [
              Row(
                children: [
                  // 1. Outlined green "All CSV (n)"
                  Expanded(
                    child: _buildExportButton(
                      context: context,
                      keyName: 'all_csv',
                      label: 'All CSV (${TrackingFormatters.formatCount(allCount)})',
                      icon: Icons.download_rounded,
                      isOutlined: true,
                      accentColor: AppColors.success,
                      isDisabled: isOffline || allCount == 0,
                      onPressed: () => onExport('all_csv', 'csv', 'all'),
                    ),
                  ),
                  const SizedBox(width: AppSpacing.md),

                  // 2. Dynamic secondary CSV button based on active tab
                  Expanded(
                    child: _buildExportButton(
                      context: context,
                      keyName: secondKeyName,
                      label: secondLabel,
                      icon: Icons.download_rounded,
                      isOutlined: true,
                      accentColor: secondAccent,
                      isDisabled: secondDisabled,
                      onPressed: () => onExport(secondKeyName, 'csv', secondFilter),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.sm),
              Row(
                children: [
                  // 3. Solid blue "Export Excel" (exports all or active tab filter)
                  Expanded(
                    child: _buildExportButton(
                      context: context,
                      keyName: 'excel',
                      label: isFiltered ? 'Excel (${activeTab.label})' : 'Export Excel',
                      icon: Icons.table_chart_outlined,
                      isOutlined: false,
                      accentColor: AppColors.brandPrimary,
                      isDisabled: isOffline || currentTabCount == 0,
                      onPressed: () => onExport('excel', 'xlsx', activeFilterKey),
                    ),
                  ),
                  const SizedBox(width: AppSpacing.md),

                  // 4. Solid purple "Export PDF" (exports all or active tab filter)
                  Expanded(
                    child: _buildExportButton(
                      context: context,
                      keyName: 'pdf',
                      label: isFiltered ? 'PDF (${activeTab.label})' : 'Export PDF',
                      icon: Icons.picture_as_pdf_outlined,
                      isOutlined: false,
                      accentColor: AppColors.chartPurple,
                      isDisabled: isOffline || currentTabCount == 0,
                      onPressed: () => onExport('pdf', 'pdf', activeFilterKey),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildExportButton({
    required BuildContext context,
    required String keyName,
    required String label,
    required IconData icon,
    required bool isOutlined,
    required Color accentColor,
    required bool isDisabled,
    required VoidCallback onPressed,
  }) {
    final isLoading = activeExportKey == keyName;
    final anyLoading = activeExportKey != null;
    final effectivelyDisabled = isDisabled || anyLoading;

    if (isOutlined) {
      return OutlinedButton(
        style: OutlinedButton.styleFrom(
          side: BorderSide(
            color: effectivelyDisabled
                ? accentColor.withValues(alpha: 0.25)
                : accentColor,
            width: 1.2,
          ),
          backgroundColor: accentColor.withValues(alpha: 0.04),
          foregroundColor: effectivelyDisabled
              ? accentColor.withValues(alpha: 0.4)
              : accentColor,
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm, vertical: 10),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AppRadius.md),
          ),
        ),
        onPressed: effectivelyDisabled ? null : onPressed,
        child: isLoading
            ? SizedBox(
                width: 16,
                height: 16,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: accentColor,
                ),
              )
            : Row(
                mainAxisAlignment: MainAxisAlignment.center,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(icon, size: 16),
                  const SizedBox(width: 6),
                  Flexible(
                    child: Text(
                      label,
                      style: AppTypography.small(
                        color: effectivelyDisabled
                            ? accentColor.withValues(alpha: 0.4)
                            : accentColor,
                      ).copyWith(fontWeight: FontWeight.w600),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
      );
    } else {
      return ElevatedButton(
        style: ElevatedButton.styleFrom(
          backgroundColor: effectivelyDisabled
              ? accentColor.withValues(alpha: 0.3)
              : accentColor,
          foregroundColor: Colors.white,
          elevation: 0,
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm, vertical: 10),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AppRadius.md),
          ),
        ),
        onPressed: effectivelyDisabled ? null : onPressed,
        child: isLoading
            ? const SizedBox(
                width: 16,
                height: 16,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: Colors.white,
                ),
              )
            : Row(
                mainAxisAlignment: MainAxisAlignment.center,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(icon, size: 16),
                  const SizedBox(width: 6),
                  Flexible(
                    child: Text(
                      label,
                      style: AppTypography.small(color: Colors.white).copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
      );
    }
  }
}
