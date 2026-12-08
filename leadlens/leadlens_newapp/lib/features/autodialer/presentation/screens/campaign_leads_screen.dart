import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/errors/app_error.dart';
import '../../../../core/network/network_info.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../../core/widgets/app_error_view.dart';
import '../../../../core/widgets/app_loaders.dart';
import '../../../../core/widgets/app_side_panel.dart';
import '../../../auth/domain/models/auth_state.dart';
import '../../../auth/presentation/providers/auth_providers.dart';
import '../../domain/models/campaign.dart';
import '../../domain/models/crm_stage_models.dart';
import '../../domain/models/lead_item.dart';
import '../providers/lead_providers.dart';
import '../providers/autodialer_providers.dart';
import '../widgets/lead_remarks_bottom_sheet.dart';
import '../widgets/leads_list_view.dart';
import '../widgets/manual_call_outcome_bottom_sheet.dart';
import 'lead_details_screen.dart';

/// LeadLens Enterprise — Campaign Leads & Leads Management Screen
///
/// Implements the Leads Management UI adhering to the design specifications:
/// 1. Top Mode Segment (Kanban Board vs. List View)
/// 2. Offline Banner when device is offline
/// 3. Horizontally scrollable Stage Chips Row with live counts
/// 4. Search box (300ms debounce, min 3 chars), Tag Filter button [+], Refresh button
/// 5. "TOTAL LEADS" Card with count badge
/// 6. Lead cards with stage chip, tags, custom columns, Remarks button, and View Details
/// 7. Infinite scrolling and in-place updates without full reload
class CampaignLeadsScreen extends ConsumerStatefulWidget {
  final Campaign campaign;
  final LeadStatusFilter? initialFilter;

  const CampaignLeadsScreen({
    super.key,
    required this.campaign,
    this.initialFilter,
  });

  @override
  ConsumerState<CampaignLeadsScreen> createState() => _CampaignLeadsScreenState();
}

class _CampaignLeadsScreenState extends ConsumerState<CampaignLeadsScreen> {
  final ScrollController _scrollController = ScrollController();

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScroll);
    if (widget.initialFilter != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        ref.read(campaignLeadsProvider(widget.campaign.id).notifier).setStatusFilter(widget.campaign.id, widget.initialFilter!);
      });
    }
  }

  @override
  void dispose() {
    _scrollController.removeListener(_onScroll);
    _scrollController.dispose();
    super.dispose();
  }

  void _onScroll() {
    if (_scrollController.position.pixels >= _scrollController.position.maxScrollExtent - 250) {
      ref.read(campaignLeadsProvider(widget.campaign.id).notifier).loadMore(widget.campaign.id);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(campaignLeadsProvider(widget.campaign.id));
    final notifier = ref.read(campaignLeadsProvider(widget.campaign.id).notifier);

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    final isOnline = ref.watch(isOnlineProvider).valueOrNull ?? true;

    // Listen for logout / unauthenticated session state
    ref.listen<AuthState>(authControllerProvider, (previous, next) {
      if (next is AuthUnauthenticated) {
        Navigator.of(context).pushNamedAndRemoveUntil(
          '/login',
          (route) => false,
        );
      }
    });

    final isWide = MediaQuery.sizeOf(context).width >= 800;

    return Scaffold(
          appBar: AppBar(
            leading: Navigator.canPop(context)
                ? IconButton(
                    icon: const Icon(Icons.arrow_back_rounded),
                    tooltip: 'Back to Campaigns',
                    onPressed: () => Navigator.of(context).pop(),
                  )
                : null,
            title: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  widget.campaign.name,
                  style: AppTypography.h3(color: textPrimary).copyWith(fontWeight: FontWeight.w700),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                Text(
                  'Assigned Leads',
                  style: AppTypography.caption(color: textSecondary),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
            actions: [
              _buildStageFilterButton(context, state, notifier),
              IconButton(
                icon: const Icon(Icons.refresh_rounded),
                tooltip: 'Refresh Leads',
                onPressed: () => notifier.refresh(widget.campaign.id),
              ),
            ],
          ),
          body: Row(
            children: [
              if (isWide) const AppSidePanel(currentRoute: '/autodialer'),
              Expanded(
                child: SafeArea(
                  child: Column(
                    children: [
                      // ─── Offline Banner ───
                      if (!isOnline)
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                          decoration: BoxDecoration(
                            color: AppColors.warning.withValues(alpha: 0.12),
                            border: Border(bottom: BorderSide(color: AppColors.warning.withValues(alpha: 0.3))),
                          ),
                          child: const Text(
                            'Offline — Showing cached data. Stage, tags and remarks changes are disabled.',
                            style: TextStyle(fontSize: 12, color: AppColors.warning, fontWeight: FontWeight.w600),
                            textAlign: TextAlign.center,
                          ),
                        ),

                      // ─── Content Area ───────────────────────────────────────
                      Expanded(
                        child: _buildListContent(
                          state: state,
                          notifier: notifier,
                          campaignId: widget.campaign.id,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        );
  }

  Widget _buildStageFilterButton(
    BuildContext context,
    CampaignLeadsState state,
    CampaignLeadsNotifier notifier,
  ) {
    final stages = state.stages.valueOrNull?.items ?? <LeadStage>[];
    final stageCounts = state.stageCounts.valueOrNull;
    final totalCount = stageCounts?.total ?? state.listData.valueOrNull?.totalCount ?? 0;
    final hasFilter = state.selectedStageId != null && state.selectedStageId != 'all';

    return PopupMenuButton<String?>(
      tooltip: 'Filter by Stage',
      onSelected: (stageId) => notifier.setStageFilter(widget.campaign.id, stageId),
      icon: Stack(
        clipBehavior: Clip.none,
        alignment: Alignment.center,
        children: [
          const Icon(Icons.more_vert_rounded),
          if (hasFilter)
            Positioned(
              top: 0,
              right: 0,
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
      itemBuilder: (context) => [
        PopupMenuItem<String?>(
          value: 'all',
          child: _stagePopupItem(
            label: 'All',
            count: totalCount,
            isSelected: !hasFilter,
            color: AppColors.brandPrimary,
          ),
        ),
        ...stages.map(
          (stage) => PopupMenuItem<String?>(
            value: stage.id.toString(),
            child: _stagePopupItem(
              label: stage.name,
              count: stageCounts?.countForStage(stage.id) ?? 0,
              isSelected: state.selectedStageId == stage.id.toString(),
              color: stage.color,
            ),
          ),
        ),
      ],
    );
  }

  Widget _stagePopupItem({
    required String label,
    required int count,
    required bool isSelected,
    required Color color,
  }) {
    return Row(
      children: [
        SizedBox(
          width: 20,
          child: isSelected
              ? const Icon(Icons.check_rounded, size: 16, color: AppColors.brandPrimary)
              : null,
        ),
        const SizedBox(width: 4),
        if (label != 'All') ...[
          Container(
            width: 8,
            height: 8,
            decoration: BoxDecoration(color: color, shape: BoxShape.circle),
          ),
          const SizedBox(width: 8),
        ],
        Expanded(child: Text(label, style: const TextStyle(fontSize: 14))),
        const SizedBox(width: 12),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
          decoration: BoxDecoration(
            color: color.withValues(alpha: 0.15),
            borderRadius: BorderRadius.circular(20),
          ),
          child: Text(
            '$count',
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w700,
              color: color,
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildListContent({
    required CampaignLeadsState state,
    required CampaignLeadsNotifier notifier,
    required int campaignId,
  }) {
    return state.listData.when(
      loading: () => const Center(
        child: AppLoader(size: 36, color: AppColors.brandPrimary),
      ),
      error: (error, _) {
        final message = error is AppError
            ? error.message
            : 'Unable to load leads list. Please try again.';
        return AppErrorView(
          title: 'Leads Unavailable',
          message: message,
          onRetry: () => notifier.fetchList(campaignId: campaignId),
        );
      },
      data: (listData) {
        final stages = state.stages.valueOrNull?.items ?? [];
        final stageCounts = state.stageCounts.valueOrNull;

        return LeadsListView(
          data: listData,
          currentFilter: state.statusFilter,
          onFilterChanged: (filter) => notifier.setStatusFilter(campaignId, filter),
          onPageChanged: (page) => notifier.fetchList(campaignId: campaignId, page: page),
          onRefresh: () => notifier.refresh(campaignId),
          campaignId: campaignId,
          stages: stages,
          selectedStageId: state.selectedStageId,
          onStageFilterChanged: (stageId) => notifier.setStageFilter(campaignId, stageId),
          selectedTagId: state.selectedTagId,
          onTagFilterChanged: (tagId) => notifier.setTagFilter(campaignId, tagId),
          searchQuery: state.searchQuery,
          onSearchChanged: (query) => notifier.setSearchQuery(campaignId, query),
          stageCounts: stageCounts,
          scrollController: _scrollController,
          isFetchingNextPage: state.isFetchingNextPage,
          onTapLeadDetails: (lead) async {
            await Navigator.of(context).push(
              MaterialPageRoute(
                builder: (_) => LeadDetailsScreen(
                  initialLead: lead,
                  onLeadUpdated: (updated) => notifier.updateLeadInList(updated),
                ),
              ),
            );
            if (mounted) {
              notifier.refresh(campaignId);
            }
          },
          onTapLeadRemarks: (lead) {
            LeadRemarksBottomSheet.show(
              context,
              leadId: lead.id,
              leadName: lead.fullName,
              onRemarkAdded: (remark) {
                final updated = lead.copyWith(
                  remarksCount: lead.remarksCount + 1,
                  lastRemark: remark,
                );
                notifier.updateLeadInList(updated);
              },
            );
          },
          onLeadStageChanged: (updated) {
            notifier.removeAndRefreshAfterStageChange(campaignId, updated.id);
          },
          onTapLeadCall: (lead) async {
            final messenger = ScaffoldMessenger.of(context);
            final wasMissed = lead.isMissed || state.statusFilter == LeadStatusFilter.missed;

            // 1. Copy phone number to clipboard so user can paste it anywhere
            await Clipboard.setData(ClipboardData(text: lead.phone));

            // 2. Open device dialer via Intent.ACTION_DIAL (zero permissions required)
            try {
              final dialer = ref.read(nativeDialerProvider);
              await dialer.openDialer(lead.phone);
              messenger.showSnackBar(
                SnackBar(
                  content: Text(
                    wasMissed
                        ? 'Dialing ${lead.phone} • Moved to Called section with "Called Back" tag'
                        : 'Copied ${lead.phone} to clipboard & opening dialer',
                  ),
                  duration: const Duration(seconds: 3),
                  backgroundColor: wasMissed ? AppColors.success : AppColors.brandPrimary,
                ),
              );
            } catch (_) {
              messenger.showSnackBar(
                SnackBar(
                  content: Text('Phone number copied to clipboard: ${lead.phone}'),
                  duration: const Duration(seconds: 2),
                ),
              );
            }

            // If the lead was in Missed section, immediately move to Call Done with Called Back tag
            LeadItem activeLead = lead;
            if (wasMissed) {
              activeLead = await notifier.markLeadAsCalledBack(campaignId, lead);
            }

            // 3. Prompt call outcome bottom sheet so call attempt is tracked and saved to backend
            if (!mounted) return;
            await ManualCallOutcomeBottomSheet.show(
              context,
              lead: activeLead,
              campaignId: campaignId,
              stages: stages,
              onCallLogged: (updated) {
                notifier.updateLeadInList(updated);
              },
            );
          },
        );
      },
    );
  }
}
