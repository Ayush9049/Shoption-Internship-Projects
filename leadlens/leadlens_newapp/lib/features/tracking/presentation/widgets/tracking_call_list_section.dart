import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../domain/models/call_categorisation.dart';
import '../../domain/models/tracking_models.dart';
import '../providers/tracking_providers.dart';
import '../../domain/services/call_categorisation_service.dart';
import 'tracking_call_log_card.dart';

class TrackingCallListSection extends StatefulWidget {
  final List<TrackingCallLogItem> items;
  final bool isLoading;
  final bool isLoadingMore;
  final String? error;
  final TrackingCounts counts;
  final TrackingTabFilter activeTab;
  final ValueChanged<TrackingTabFilter>? onSelectTab;

  final bool isUnrespondedOnly;
  final int unrespondedCount;
  final VoidCallback onToggleUnresponded;
  final VoidCallback onRetry;

  const TrackingCallListSection({
    super.key,
    required this.items,
    required this.isLoading,
    required this.isLoadingMore,
    this.error,
    this.counts = const TrackingCounts(),
    this.activeTab = TrackingTabFilter.all,
    this.onSelectTab,

    required this.isUnrespondedOnly,
    required this.unrespondedCount,
    required this.onToggleUnresponded,
    required this.onRetry,
  });

  @override
  State<TrackingCallListSection> createState() => _TrackingCallListSectionState();
}

class _TrackingCallListSectionState extends State<TrackingCallListSection> {
  String _selectedCategory = 'all'; // 'all' | 'company' | 'personal' | 'colleague' | 'lead'

  List<TrackingCallLogItem> get _filteredItems {
    if (_selectedCategory == 'all') return widget.items;

    return widget.items.where((item) {
      final cat = CallCategorisationService.instance.resolveCategorisation(
        contactPhone: item.phoneNumber,
        callId: item.id.toString(),
        timestamp: item.callTimestamp,
        callSource: item.callSource,
      );

      switch (_selectedCategory) {
        case 'company':
          return cat.connectedTo == CallContactType.companyNumber;
        case 'personal':
          return cat.connectedTo == CallContactType.personalNumber;
        case 'colleague':
          return cat.connectedTo.isColleague;
        case 'lead':
          return cat.connectedTo == CallContactType.lead;
        default:
          return true;
      }
    }).toList();
  }

  int _countForCategory(String category) {
    if (category == 'all') return widget.items.length;
    return widget.items.where((item) {
      final cat = CallCategorisationService.instance.resolveCategorisation(
        contactPhone: item.phoneNumber,
        callId: item.id.toString(),
        timestamp: item.callTimestamp,
        callSource: item.callSource,
      );
      switch (category) {
        case 'company':
          return cat.connectedTo == CallContactType.companyNumber;
        case 'personal':
          return cat.connectedTo == CallContactType.personalNumber;
        case 'colleague':
          return cat.connectedTo.isColleague;
        case 'lead':
          return cat.connectedTo == CallContactType.lead;
        default:
          return true;
      }
    }).length;
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    final unrespondedLabel = widget.isUnrespondedOnly
        ? 'Unresponded (${widget.unrespondedCount})'
        : 'Filter Unresponded';

    final displayedItems = _filteredItems;

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // ─── Header: "Recent Call Logs" & "Filter Unresponded" Pill ─────────
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Recent Call Logs',
                style: AppTypography.bodyLarge(color: textPrimary).copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              InkWell(
                borderRadius: BorderRadius.circular(AppRadius.pill),
                onTap: widget.onToggleUnresponded,
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 200),
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(
                    color: widget.isUnrespondedOnly
                        ? AppColors.error
                        : (isDark ? AppColors.darkElevatedSurface : AppColors.lightElevatedSurface),
                    borderRadius: BorderRadius.circular(AppRadius.pill),
                    border: Border.all(
                      color: widget.isUnrespondedOnly
                          ? AppColors.error
                          : (isDark ? AppColors.darkBorder : AppColors.lightBorder),
                    ),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        widget.isUnrespondedOnly ? Icons.filter_alt : Icons.filter_alt_outlined,
                        size: 14,
                        color: widget.isUnrespondedOnly ? Colors.white : textSecondary,
                      ),
                      const SizedBox(width: 4),
                      Text(
                        unrespondedLabel,
                        style: AppTypography.small(
                          color: widget.isUnrespondedOnly ? Colors.white : textSecondary,
                        ).copyWith(
                          fontWeight: widget.isUnrespondedOnly ? FontWeight.w700 : FontWeight.w500,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),

          // ─── Dynamic Tracking Tab Bar (All / Missed / Callback Needed / Responded) ──
          _buildTrackingTabBar(isDark, textPrimary, textSecondary),
          const SizedBox(height: AppSpacing.md),


          // ─── Enterprise Category Filter / Sort Pills ────────────────────────
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                _buildCategoryPill(
                  id: 'all',
                  label: 'All',
                  count: _countForCategory('all'),
                  isDark: isDark,
                  textSecondary: textSecondary,
                ),
                const SizedBox(width: 6),
                _buildCategoryPill(
                  id: 'company',
                  label: '🏢 Company',
                  count: _countForCategory('company'),
                  isDark: isDark,
                  textSecondary: textSecondary,
                ),
                const SizedBox(width: 6),
                _buildCategoryPill(
                  id: 'personal',
                  label: '👤 Personal',
                  count: _countForCategory('personal'),
                  isDark: isDark,
                  textSecondary: textSecondary,
                ),
                const SizedBox(width: 6),
                _buildCategoryPill(
                  id: 'colleague',
                  label: '👥 Colleagues',
                  count: _countForCategory('colleague'),
                  isDark: isDark,
                  textSecondary: textSecondary,
                ),
                const SizedBox(width: 6),
                _buildCategoryPill(
                  id: 'lead',
                  label: '🎯 Leads',
                  count: _countForCategory('lead'),
                  isDark: isDark,
                  textSecondary: textSecondary,
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.md),

          // ─── Error State ───────────────────────────────────────────────────
          if (widget.error != null && widget.items.isEmpty && !widget.isLoading)
            Container(
              padding: const EdgeInsets.all(AppSpacing.lg),
              alignment: Alignment.center,
              child: Column(
                children: [
                  const Icon(Icons.error_outline_rounded, color: AppColors.error, size: 36),
                  const SizedBox(height: AppSpacing.sm),
                  Text(
                    widget.error!,
                    style: AppTypography.bodySmall(color: textSecondary),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: AppSpacing.md),
                  ElevatedButton(
                    onPressed: widget.onRetry,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.brandPrimary,
                      foregroundColor: Colors.white,
                    ),
                    child: const Text('Retry'),
                  ),
                ],
              ),
            )
          // ─── Empty State ───────────────────────────────────────────────────
          else if (displayedItems.isEmpty && !widget.isLoading)
            Container(
              padding: const EdgeInsets.symmetric(vertical: 40, horizontal: AppSpacing.lg),
              alignment: Alignment.center,
              child: Column(
                children: [
                  Container(
                    width: 56,
                    height: 56,
                    decoration: BoxDecoration(
                      color: (isDark ? AppColors.darkElevatedSurface : AppColors.lightElevatedSurface),
                      shape: BoxShape.circle,
                    ),
                    child: Icon(
                      Icons.call_end_outlined,
                      size: 28,
                      color: textSecondary,
                    ),
                  ),
                  const SizedBox(height: AppSpacing.md),
                  Text(
                    _selectedCategory == 'all'
                        ? 'No calls in this period'
                        : 'No ${_categoryTitle(_selectedCategory)} calls found',
                    style: AppTypography.bodyMediumEmphasis(color: textPrimary),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Try selecting a different date range or filter.',
                    style: AppTypography.caption(color: textSecondary),
                  ),
                ],
              ),
            )
          // ─── Call Items List ───────────────────────────────────────────────
          else ...[
            for (final item in displayedItems)
              TrackingCallLogCard(
                key: ValueKey(item.id),
                item: item,
              ),

            // Pagination loading footer
            if (widget.isLoadingMore)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: AppSpacing.md),
                child: Center(
                  child: SizedBox(
                    width: 24,
                    height: 24,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: AppColors.brandPrimary,
                    ),
                  ),
                ),
              ),
          ],
        ],
      ),
    );
  }

  
  Widget _buildTrackingTabBar(bool isDark, Color textPrimary, Color textSecondary) {
    final counts = widget.counts;
    final totalCount = counts.all > 0 ? counts.all : counts.total;

    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      physics: const BouncingScrollPhysics(),
      child: Row(
        children: [
          _buildTrackingTabPill(
            tab: TrackingTabFilter.all,
            label: 'All',
            count: totalCount,
            isSelected: widget.activeTab == TrackingTabFilter.all,
            isDark: isDark,
            textPrimary: textPrimary,
            textSecondary: textSecondary,
          ),
          const SizedBox(width: 8),
          _buildTrackingTabPill(
            tab: TrackingTabFilter.missed,
            label: 'Missed',
            count: counts.missed,
            isSelected: widget.activeTab == TrackingTabFilter.missed,
            badgeColor: counts.missed > 0 ? const Color(0xFFEF4444) : null,
            isDark: isDark,
            textPrimary: textPrimary,
            textSecondary: textSecondary,
          ),
          const SizedBox(width: 8),
          _buildTrackingTabPill(
            tab: TrackingTabFilter.unresponded,
            label: 'Callback Needed',
            count: counts.unresponded,
            isSelected: widget.activeTab == TrackingTabFilter.unresponded,
            badgeColor: counts.unresponded > 0 ? const Color(0xFFF97316) : null,
            isDark: isDark,
            textPrimary: textPrimary,
            textSecondary: textSecondary,
          ),
          const SizedBox(width: 8),
          _buildTrackingTabPill(
            tab: TrackingTabFilter.responded,
            label: 'Responded',
            count: counts.responded,
            isSelected: widget.activeTab == TrackingTabFilter.responded,
            badgeColor: counts.responded > 0 ? const Color(0xFF22C55E) : null,
            isDark: isDark,
            textPrimary: textPrimary,
            textSecondary: textSecondary,
          ),
        ],
      ),
    );
  }

  Widget _buildTrackingTabPill({
    required TrackingTabFilter tab,
    required String label,
    required int count,
    required bool isSelected,
    Color? badgeColor,
    required bool isDark,
    required Color textPrimary,
    required Color textSecondary,
  }) {
    final activeBg = isDark ? const Color(0xFF1E3A5F) : const Color(0xFFEAF3FF);
    final activeBorder = AppColors.brandPrimary;
    final inactiveBg = isDark ? const Color(0xFF131B2B) : const Color(0xFFF1F5F9);
    final inactiveBorder = isDark ? const Color(0xFF1E293B) : const Color(0xFFE2E8F0);

    return InkWell(
      borderRadius: BorderRadius.circular(10),
      onTap: () {
        if (widget.onSelectTab != null) {
          widget.onSelectTab!(tab);
        } else if (tab == TrackingTabFilter.unresponded) {
          widget.onToggleUnresponded();
        }
      },
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
        decoration: BoxDecoration(
          color: isSelected ? activeBg : inactiveBg,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(
            color: isSelected ? activeBorder : inactiveBorder,
            width: isSelected ? 1.5 : 1.0,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              label,
              style: AppTypography.bodyMedium(
                color: isSelected ? (isDark ? Colors.white : AppColors.brandPrimary) : textSecondary,
              ).copyWith(
                fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                fontSize: 13,
              ),
            ),
            const SizedBox(width: 6),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              decoration: BoxDecoration(
                color: badgeColor != null
                    ? badgeColor.withValues(alpha: isSelected ? 0.25 : 0.15)
                    : (isSelected
                        ? AppColors.brandPrimary.withValues(alpha: 0.2)
                        : (isDark ? const Color(0xFF243046) : const Color(0xFFE2E8F0))),
                borderRadius: BorderRadius.circular(8),
                border: badgeColor != null
                    ? Border.all(color: badgeColor.withValues(alpha: 0.5), width: 1)
                    : null,
              ),
              child: Text(
                '$count',
                style: TextStyle(
                  color: badgeColor ?? (isSelected ? (isDark ? Colors.white : AppColors.brandPrimary) : textSecondary),
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildCategoryPill({
    required String id,
    required String label,
    required int count,
    required bool isDark,
    required Color textSecondary,
  }) {
    final isSelected = _selectedCategory == id;
    final activeBg = AppColors.brandPrimary.withValues(alpha: 0.18);
    final activeBorder = AppColors.brandPrimary;
    final inactiveBg = isDark ? const Color(0xFF141C2E) : const Color(0xFFF1F5F9);
    final inactiveBorder = isDark ? const Color(0xFF26354D) : AppColors.lightBorder;

    return InkWell(
      borderRadius: BorderRadius.circular(AppRadius.pill),
      onTap: () {
        setState(() {
          _selectedCategory = id;
        });
      },
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 150),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4.5),
        decoration: BoxDecoration(
          color: isSelected ? activeBg : inactiveBg,
          borderRadius: BorderRadius.circular(AppRadius.pill),
          border: Border.all(
            color: isSelected ? activeBorder : inactiveBorder,
            width: isSelected ? 1.5 : 1.0,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              label,
              style: TextStyle(
                fontSize: 11,
                fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                color: isSelected ? AppColors.brandPrimary : textSecondary,
              ),
            ),
            const SizedBox(width: 4),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
              decoration: BoxDecoration(
                color: isSelected
                    ? AppColors.brandPrimary.withValues(alpha: 0.25)
                    : (isDark ? Colors.white.withValues(alpha: 0.08) : Colors.black.withValues(alpha: 0.05)),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text(
                '$count',
                style: TextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.w700,
                  color: isSelected ? AppColors.brandPrimary : textSecondary,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  String _categoryTitle(String cat) {
    switch (cat) {
      case 'company':
        return 'Company';
      case 'personal':
        return 'Personal';
      case 'colleague':
        return 'Colleague';
      case 'lead':
        return 'Lead';
      default:
        return '';
    }
  }
}
