import 'dart:async';
import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../../core/utils/autodialer_formatters.dart';
import '../../domain/models/crm_stage_models.dart';
import '../../domain/models/lead_item.dart';
import 'lead_card.dart';
import 'tag_filter_bottom_sheet.dart';

/// LeadLens Enterprise — Paginated Leads List View
///
/// Implements the exact layout of the Leads Management screen from the specification:
/// 1. Top Stage Chips Row ("All" first, then active server stages with color dots & counts)
/// 2. Search & Action Row (Search box with debounce, Tag Filter button [+], Refresh button)
/// 3. Total Leads Card (Soft icon container, "TOTAL LEADS", formatted count, "• Leads" badge)
/// 4. Lead Cards list with "Remarks (n)", "View Details", and custom columns
/// 5. Pull-to-refresh, infinite scroll, and backwards-compatible pagination footer
class LeadsListView extends StatefulWidget {
  final LeadsListData data;
  final LeadStatusFilter currentFilter;
  final ValueChanged<LeadStatusFilter> onFilterChanged;
  final ValueChanged<int> onPageChanged;
  final Future<void> Function() onRefresh;

  // CRM additions
  final int? campaignId;
  final List<LeadStage> stages;
  final String? selectedStageId;
  final ValueChanged<String?>? onStageFilterChanged;
  final int? selectedTagId;
  final ValueChanged<int?>? onTagFilterChanged;
  final String searchQuery;
  final ValueChanged<String>? onSearchChanged;
  final LeadStageCountsResponse? stageCounts;
  final ValueChanged<LeadItem>? onTapLeadDetails;
  final ValueChanged<LeadItem>? onTapLeadRemarks;
  final ValueChanged<LeadItem>? onTapLeadCall;
  final ValueChanged<LeadItem>? onLeadStageChanged;
  final ScrollController? scrollController;
  final bool isFetchingNextPage;

  const LeadsListView({
    super.key,
    required this.data,
    required this.currentFilter,
    required this.onFilterChanged,
    required this.onPageChanged,
    required this.onRefresh,
    this.campaignId,
    this.stages = const [],
    this.selectedStageId,
    this.onStageFilterChanged,
    this.selectedTagId,
    this.onTagFilterChanged,
    this.searchQuery = '',
    this.onSearchChanged,
    this.stageCounts,
    this.onTapLeadDetails,
    this.onTapLeadRemarks,
    this.onTapLeadCall,
    this.onLeadStageChanged,
    this.scrollController,
    this.isFetchingNextPage = false,
  });

  @override
  State<LeadsListView> createState() => _LeadsListViewState();
}

class _LeadsListViewState extends State<LeadsListView> {
  late final TextEditingController _searchController;
  Timer? _debounce;

  @override
  void initState() {
    super.initState();
    _searchController = TextEditingController(text: widget.searchQuery);
  }

  @override
  void didUpdateWidget(covariant LeadsListView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.searchQuery != widget.searchQuery && _searchController.text != widget.searchQuery) {
      _searchController.text = widget.searchQuery;
    }
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _searchController.dispose();
    super.dispose();
  }

  void _onSearchInputChanged(String text) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 300), () {
      final clean = text.trim();
      if (clean.isEmpty || clean.length >= 3) {
        widget.onSearchChanged?.call(clean);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;
    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;
    final actionBtnColor = isDark ? const Color(0xFF1E293B) : const Color(0xFF1E293B);

    final totalCount = widget.data.assignedCount;
    final missedCount = widget.data.summary['missed'] ??
        widget.data.items.where((i) => i.isMissed && !i.isCalledBack).length;

    if (widget.stages.isEmpty) {
      return _buildLegacyLayout(
        context,
        isDark: isDark,
        textPrimary: textPrimary,
        textSecondary: textSecondary,
        surfaceColor: surfaceColor,
        borderColor: borderColor,
      );
    }

    return RefreshIndicator(
      onRefresh: widget.onRefresh,
      color: AppColors.brandPrimary,
      child: CustomScrollView(
        controller: widget.scrollController,
        physics: const AlwaysScrollableScrollPhysics(),
        slivers: [
          // ─── 1. Header: Status Filter Chips + Search + Total Card ───
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // ─── Status Filter Chips Row (All, Pending, Missed, Call Done, Failed) ───
                  _buildFilterChipRow(
                    isDark: isDark,
                    textPrimary: textPrimary,
                    textSecondary: textSecondary,
                    surfaceColor: surfaceColor,
                    borderColor: borderColor,
                  ),


                  // ─── 2. Search & Action Buttons Row ───
                  Row(
                    children: [
                      Expanded(
                        child: Container(
                          height: 48,
                          decoration: BoxDecoration(
                            color: surfaceColor,
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: borderColor),
                          ),
                          child: TextField(
                            controller: _searchController,
                            onChanged: _onSearchInputChanged,
                            style: TextStyle(color: textPrimary, fontSize: 14),
                            decoration: InputDecoration(
                              hintText: 'Search by Deal...',
                              hintStyle: TextStyle(color: textSecondary, fontSize: 14),
                              prefixIcon: Icon(Icons.search, size: 20, color: textSecondary),
                              suffixIcon: _searchController.text.isNotEmpty
                                  ? IconButton(
                                      icon: const Icon(Icons.close, size: 16),
                                      onPressed: () {
                                        _searchController.clear();
                                        widget.onSearchChanged?.call('');
                                      },
                                    )
                                  : null,
                              border: InputBorder.none,
                              contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      InkWell(
                        onTap: () {
                          TagFilterBottomSheet.show(
                            context,
                            currentSelectedTagId: widget.selectedTagId,
                            onSelectTag: (tagId) => widget.onTagFilterChanged?.call(tagId),
                          );
                        },
                        borderRadius: BorderRadius.circular(12),
                        child: Container(
                          width: 48,
                          height: 48,
                          decoration: BoxDecoration(
                            color: actionBtnColor,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Stack(
                            alignment: Alignment.center,
                            children: [
                              const Icon(Icons.add, color: Colors.white, size: 22),
                              if (widget.selectedTagId != null)
                                Positioned(
                                  top: 8,
                                  right: 8,
                                  child: Container(
                                    width: 8,
                                    height: 8,
                                    decoration: const BoxDecoration(
                                      color: AppColors.brandPrimary,
                                      shape: BoxShape.circle,
                                    ),
                                  ),
                                ),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      InkWell(
                        onTap: widget.onRefresh,
                        borderRadius: BorderRadius.circular(12),
                        child: Container(
                          width: 48,
                          height: 48,
                          decoration: BoxDecoration(
                            color: actionBtnColor,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: const Icon(Icons.refresh_rounded, color: Colors.white, size: 22),
                        ),
                      ),
                    ],
                  ),

                  const SizedBox(height: 12),

                  // ─── 3. Metric Summary Cards Row (Total Leads & Missed Calls Blocks) ───
                  Row(
                    children: [
                      // Total Leads Block
                      Expanded(
                        child: InkWell(
                          onTap: () => widget.onFilterChanged(LeadStatusFilter.all),
                          borderRadius: BorderRadius.circular(16),
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                            decoration: BoxDecoration(
                              color: surfaceColor,
                              borderRadius: BorderRadius.circular(16),
                              border: Border.all(
                                color: widget.currentFilter == LeadStatusFilter.all
                                    ? AppColors.brandPrimary
                                    : borderColor,
                                width: widget.currentFilter == LeadStatusFilter.all ? 1.5 : 1,
                              ),
                            ),
                            child: Row(
                              children: [
                                Container(
                                  width: 40,
                                  height: 40,
                                  decoration: BoxDecoration(
                                    color: const Color(0xFFFEF3C7),
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  child: const Icon(
                                    Icons.people_outline_rounded,
                                    color: Color(0xFFB45309),
                                    size: 20,
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        'TOTAL LEADS',
                                        style: TextStyle(
                                          fontSize: 10,
                                          fontWeight: FontWeight.w700,
                                          letterSpacing: 0.5,
                                          color: textSecondary,
                                        ),
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        AutodialerFormatters.formatIndianNumber(totalCount),
                                        style: TextStyle(
                                          fontSize: 20,
                                          fontWeight: FontWeight.w800,
                                          color: textPrimary,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      // Missed Calls Block (interactive, shows missed count, filters on tap)
                      Expanded(
                        child: InkWell(
                          onTap: () => widget.onFilterChanged(LeadStatusFilter.missed),
                          borderRadius: BorderRadius.circular(16),
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                            decoration: BoxDecoration(
                              color: widget.currentFilter == LeadStatusFilter.missed
                                  ? AppColors.error.withValues(alpha: 0.10)
                                  : surfaceColor,
                              borderRadius: BorderRadius.circular(16),
                              border: Border.all(
                                color: widget.currentFilter == LeadStatusFilter.missed
                                    ? AppColors.error
                                    : borderColor,
                                width: widget.currentFilter == LeadStatusFilter.missed ? 1.5 : 1,
                              ),
                            ),
                            child: Row(
                              children: [
                                Container(
                                  width: 40,
                                  height: 40,
                                  decoration: BoxDecoration(
                                    color: AppColors.error.withValues(alpha: 0.15),
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  child: const Icon(
                                    Icons.phone_missed_rounded,
                                    color: AppColors.error,
                                    size: 20,
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Row(
                                        children: [
                                          Expanded(
                                            child: Text(
                                              'MISSED',
                                              style: TextStyle(
                                                fontSize: 10,
                                                fontWeight: FontWeight.w700,
                                                letterSpacing: 0.5,
                                                color: widget.currentFilter == LeadStatusFilter.missed
                                                    ? AppColors.error
                                                    : textSecondary,
                                              ),
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                            ),
                                          ),
                                          if (widget.currentFilter == LeadStatusFilter.missed)
                                            Container(
                                              width: 6,
                                              height: 6,
                                              decoration: const BoxDecoration(
                                                color: AppColors.error,
                                                shape: BoxShape.circle,
                                              ),
                                            ),
                                        ],
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        AutodialerFormatters.formatIndianNumber(missedCount),
                                        style: TextStyle(
                                          fontSize: 20,
                                          fontWeight: FontWeight.w800,
                                          color: missedCount > 0 ? AppColors.error : textPrimary,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),

                  const SizedBox(height: 16),
                ],
              ),
            ),
          ),

          // ─── 4. Leads List Cards (lazy) ───
          if (widget.data.items.isEmpty)
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 40, horizontal: 16),
                child: Center(
                  child: Column(
                    children: [
                      Icon(Icons.search_off_rounded, size: 48, color: textSecondary.withValues(alpha: 0.5)),
                      const SizedBox(height: 12),
                      Text(
                        'No leads found matching current filters',
                        style: TextStyle(color: textPrimary, fontWeight: FontWeight.w600, fontSize: 15),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Try resetting your search query or selecting a different stage.',
                        style: TextStyle(color: textSecondary, fontSize: 13),
                      ),
                    ],
                  ),
                ),
              ),
            )
          else
            SliverPadding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              sliver: SliverList.builder(
                itemCount: widget.data.items.length,
                itemBuilder: (context, index) {
                  final lead = widget.data.items[index];
                  return LeadCard(
                    key: ValueKey(lead.id),
                    lead: lead,
                    onTapDetails: () => widget.onTapLeadDetails?.call(lead),
                    onTapRemarks: () => widget.onTapLeadRemarks?.call(lead),
                    onTapCall: () => widget.onTapLeadCall?.call(lead),
                    onStageChanged: (updated) => widget.onLeadStageChanged?.call(updated),
                  );
                },
              ),
            ),

          // ─── 5. Footer: Loading indicator + Pagination ───
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
              child: Column(
                children: [
                  if (widget.isFetchingNextPage)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 16),
                      child: Center(
                        child: SizedBox(
                          width: 24,
                          height: 24,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        ),
                      ),
                    ),
                  if (widget.data.totalPages > 1) ...[
                    const SizedBox(height: 12),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                      decoration: BoxDecoration(
                        color: surfaceColor,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: borderColor),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          IconButton(
                            icon: const Icon(Icons.chevron_left_rounded),
                            tooltip: 'Previous Page',
                            onPressed: widget.data.hasPreviousPage
                                ? () => widget.onPageChanged(widget.data.page - 1)
                                : null,
                          ),
                          Text(
                            'Page ${widget.data.page} of ${widget.data.totalPages} (${widget.data.totalCount} leads)',
                            style: TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w600,
                              color: textSecondary,
                            ),
                          ),
                          IconButton(
                            icon: const Icon(Icons.chevron_right_rounded),
                            tooltip: 'Next Page',
                            onPressed: widget.data.hasNextPage
                                ? () => widget.onPageChanged(widget.data.page + 1)
                                : null,
                          ),
                        ],
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }


  Widget _buildFilterChipRow({
    required bool isDark,
    required Color textPrimary,
    required Color textSecondary,
    required Color surfaceColor,
    required Color borderColor,
  }) {
    final missedCount = widget.data.summary['missed'] ??
        widget.data.items.where((i) => i.isMissed && !i.isCalledBack).length;
    final filterOptions = [
      _FilterOption(filter: LeadStatusFilter.all, count: widget.data.totalCount),
      _FilterOption(
        filter: LeadStatusFilter.retryPending,
        count: widget.data.summary['retry_pending'] ?? 0,
      ),
      _FilterOption(
        filter: LeadStatusFilter.missed,
        count: missedCount,
      ),
      _FilterOption(
        filter: LeadStatusFilter.callDone,
        count: widget.data.summary['call_done'] ?? 0,
      ),
      _FilterOption(
        filter: LeadStatusFilter.failed,
        count: widget.data.summary['failed'] ?? 0,
      ),
    ];

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        physics: const BouncingScrollPhysics(),
        child: Row(
          children: filterOptions.map((opt) {
            final isSelected = widget.currentFilter == opt.filter;
            Color activeColor;
            IconData? chipIcon;
            switch (opt.filter) {
              case LeadStatusFilter.missed:
                activeColor = AppColors.error;
                chipIcon = Icons.phone_missed_rounded;
                break;
              case LeadStatusFilter.callDone:
                activeColor = AppColors.success;
                chipIcon = Icons.check_circle_outline_rounded;
                break;
              case LeadStatusFilter.retryPending:
                activeColor = AppColors.warning;
                chipIcon = Icons.replay_rounded;
                break;
              case LeadStatusFilter.assigned:
                activeColor = AppColors.info;
                chipIcon = Icons.person_pin_rounded;
                break;
              case LeadStatusFilter.failed:
                activeColor = AppColors.error;
                chipIcon = Icons.cancel_outlined;
                break;
              case LeadStatusFilter.all:
                activeColor = AppColors.brandPrimary;
                chipIcon = Icons.apps_rounded;
                break;
            }

            final chipBg = isSelected
                ? activeColor.withValues(alpha: 0.15)
                : surfaceColor;
            final chipTextColor = isSelected ? activeColor : textPrimary;
            final chipBorder = isSelected
                ? BorderSide(color: activeColor, width: 1.5)
                : BorderSide(color: borderColor, width: 1);

            return Padding(
              padding: const EdgeInsets.only(right: 8),
              child: InkWell(
                onTap: () => widget.onFilterChanged(opt.filter),
                borderRadius: BorderRadius.circular(12),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(
                    color: chipBg,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.fromBorderSide(chipBorder),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(chipIcon, size: 14, color: isSelected ? activeColor : textSecondary),
                      const SizedBox(width: 6),
                      Text(
                        opt.filter.label,
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: isSelected ? FontWeight.w700 : FontWeight.w600,
                          color: chipTextColor,
                        ),
                      ),
                      const SizedBox(width: 6),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1.5),
                        decoration: BoxDecoration(
                          color: isSelected
                              ? activeColor.withValues(alpha: 0.20)
                              : (isDark ? AppColors.darkElevatedSurface : AppColors.lightElevatedSurface),
                          borderRadius: BorderRadius.circular(AppRadius.pill),
                        ),
                        child: Text(
                          '${opt.count}',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: isSelected ? activeColor : textSecondary,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            );
          }).toList(),
        ),
      ),
    );
  }


  Widget _buildLegacyLayout(
    BuildContext context, {
    required bool isDark,
    required Color textPrimary,
    required Color textSecondary,
    required Color surfaceColor,
    required Color borderColor,
  }) {
    final filterOptions = [
      _FilterOption(filter: LeadStatusFilter.all, count: widget.data.totalCount),
      _FilterOption(
        filter: LeadStatusFilter.assigned,
        count: widget.data.summary['assigned'] ?? 0,
      ),
      _FilterOption(
        filter: LeadStatusFilter.retryPending,
        count: widget.data.summary['retry_pending'] ?? 0,
      ),
      _FilterOption(
        filter: LeadStatusFilter.missed,
        count: widget.data.summary['missed'] ?? widget.data.items.where((i) => i.isMissed).length,
      ),
      _FilterOption(
        filter: LeadStatusFilter.callDone,
        count: widget.data.summary['call_done'] ?? 0,
      ),
      _FilterOption(
        filter: LeadStatusFilter.failed,
        count: widget.data.summary['failed'] ?? 0,
      ),
    ];

    return Column(
      children: [
        Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.md,
            vertical: AppSpacing.sm,
          ),
          decoration: BoxDecoration(
            color: surfaceColor,
            border: Border(
              bottom: BorderSide(color: borderColor),
            ),
          ),
          child: SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: filterOptions.map((opt) {
                final isSelected = widget.currentFilter == opt.filter;
                return Padding(
                  padding: const EdgeInsets.only(right: AppSpacing.xs),
                  child: FilterChip(
                    selected: isSelected,
                    showCheckmark: false,
                    label: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          opt.filter.label,
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                            color: isSelected ? AppColors.brandPrimary : textPrimary,
                          ),
                        ),
                        const SizedBox(width: 6),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1.5),
                          decoration: BoxDecoration(
                            color: isSelected
                                ? AppColors.brandPrimary.withValues(alpha: 0.18)
                                : (isDark ? AppColors.darkElevatedSurface : AppColors.lightElevatedSurface),
                            borderRadius: BorderRadius.circular(AppRadius.pill),
                          ),
                          child: Text(
                            '${opt.count}',
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w700,
                              color: isSelected ? AppColors.brandPrimary : textSecondary,
                            ),
                          ),
                        ),
                      ],
                    ),
                    backgroundColor: isDark ? AppColors.darkBackground : AppColors.lightBackground,
                    selectedColor: AppColors.brandPrimary.withValues(alpha: 0.15),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(AppRadius.pill),
                      side: BorderSide(
                        color: isSelected ? AppColors.brandPrimary : borderColor,
                      ),
                    ),
                    onSelected: (_) => widget.onFilterChanged(opt.filter),
                  ),
                );
              }).toList(),
            ),
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: widget.onRefresh,
            color: AppColors.brandPrimary,
            child: widget.data.items.isEmpty
                ? const Center(child: Text('No leads found'))
                : ListView.builder(
                    controller: widget.scrollController,
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.all(AppSpacing.md),
                    itemCount: widget.data.items.length,
                    itemBuilder: (context, index) {
                      final lead = widget.data.items[index];
                      return LeadCard(
                        key: ValueKey(lead.id),
                        lead: lead,
                        onTapDetails: () => widget.onTapLeadDetails?.call(lead),
                        onTapRemarks: () => widget.onTapLeadRemarks?.call(lead),
                        onTapCall: () => widget.onTapLeadCall?.call(lead),
                      );
                    },
                  ),
          ),
        ),
        if (widget.data.totalCount > 0)
          Container(
            padding: const EdgeInsets.symmetric(
              horizontal: AppSpacing.md,
              vertical: AppSpacing.sm,
            ),
            decoration: BoxDecoration(
              color: surfaceColor,
              border: Border(
                top: BorderSide(color: borderColor),
              ),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Page ${widget.data.page} of ${widget.data.totalPages} (${widget.data.totalCount} leads)',
                  style: AppTypography.caption(color: textSecondary).copyWith(
                    fontWeight: FontWeight.w500,
                  ),
                ),
                Row(
                  children: [
                    IconButton(
                      icon: const Icon(Icons.chevron_left_rounded),
                      tooltip: 'Previous Page',
                      onPressed: widget.data.hasPreviousPage
                          ? () => widget.onPageChanged(widget.data.page - 1)
                          : null,
                    ),
                    IconButton(
                      icon: const Icon(Icons.chevron_right_rounded),
                      tooltip: 'Next Page',
                      onPressed: widget.data.hasNextPage
                          ? () => widget.onPageChanged(widget.data.page + 1)
                          : null,
                    ),
                  ],
                ),
              ],
            ),
          ),
      ],
    );
  }
}

class _FilterOption {
  final LeadStatusFilter filter;
  final int count;

  const _FilterOption({required this.filter, required this.count});
}
