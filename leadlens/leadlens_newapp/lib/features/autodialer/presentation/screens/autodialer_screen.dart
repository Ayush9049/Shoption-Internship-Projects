import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/errors/app_error.dart';
import '../../../../core/network/network_info.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../../core/widgets/app_bottom_nav_bar.dart';
import '../../../../core/widgets/app_error_view.dart';
import '../../../../core/widgets/app_loaders.dart';
import '../../../../core/widgets/app_side_panel.dart';
import '../../../auth/domain/models/auth_state.dart';
import '../../../auth/presentation/providers/auth_providers.dart';
import '../../domain/models/autodialer_api_models.dart';
import '../../domain/models/campaign.dart';
import '../providers/active_session_provider.dart';
import '../providers/autodialer_providers.dart';
import '../providers/campaign_providers.dart';
import '../widgets/campaign_card.dart';
import '../widgets/stop_session_bottom_sheet.dart';

/// LeadLens Enterprise — Autodialer Screen
///
/// Displays campaigns retrieved via `GET /api/v1/autodialer/campaigns`.
/// Features a 4-column horizontal status filter row:
/// 1. Upcoming — Scheduled in the future
/// 2. Ongoing — Currently active
/// 3. Completed — Finished execution
/// 4. Deleted — Soft-deleted campaigns
///
/// Also handles active session monitoring (10s polling while visible),
/// live Stop/Resume actions, offline banners, and account unavailability states.
class AutodialerScreen extends ConsumerStatefulWidget {
  const AutodialerScreen({super.key});

  @override
  ConsumerState<AutodialerScreen> createState() => _AutodialerScreenState();
}

class _AutodialerScreenState extends ConsumerState<AutodialerScreen>
    with WidgetsBindingObserver {
  CampaignStatusFilter _selectedFilter = CampaignStatusFilter.upcoming;
  ActiveSessionNotifier? _activeSessionNotifier;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        _activeSessionNotifier = ref.read(activeSessionNotifierProvider.notifier);
        _activeSessionNotifier?.onScreenVisibilityChanged(true);
      }
    });
  }

  @override
  void dispose() {
    _activeSessionNotifier?.onScreenVisibilityChanged(false);
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _activeSessionNotifier?.loadSession();
      ref.read(campaignNotifierProvider.notifier).refreshCampaigns();
    }
  }

  @override
  Widget build(BuildContext context) {
    final campaignsAsync = ref.watch(campaignNotifierProvider);
    final sessionState = ref.watch(activeSessionNotifierProvider);
    final isOnline = ref.watch(isOnlineProvider).valueOrNull ?? true;

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;
    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;

    // Listen for logout / unauthenticated session state
    ref.listen<AuthState>(authControllerProvider, (previous, next) {
      if (next is AuthUnauthenticated) {
        Navigator.of(context).pushNamedAndRemoveUntil(
          '/login',
          (route) => false,
        );
      }
    });

    // Check calm account-level unavailability (SUBSCRIPTION_INACTIVE, FEATURE_NOT_IN_PLAN, AUTODIALING_DISABLED)
    if (sessionState.isUnavailableForAccount) {
      return _buildUnavailableState(context, isDark, textPrimary, textSecondary);
    }

    final meAsync = ref.watch(autodialerMeProvider(null));
    final canPause = meAsync.valueOrNull?.permissions.canPause ?? true;
    final canResume = meAsync.valueOrNull?.permissions.canResume ?? true;

    final isWide = MediaQuery.sizeOf(context).width >= 800;

    return Scaffold(
          appBar: AppBar(
            leading: isWide
                ? null
                : Builder(
                    builder: (ctx) {
                      final canPop = ModalRoute.of(ctx)?.canPop ?? false;
                      return IconButton(
                        icon: const Icon(Icons.arrow_back_rounded, color: Colors.white),
                        tooltip: canPop ? 'Back' : 'Open Navigation Drawer',
                        onPressed: () {
                          if (canPop) {
                            Navigator.of(ctx).pop();
                          } else {
                            Scaffold.of(ctx).openDrawer();
                          }
                        },
                      );
                    },
                  ),
            title: Text(
              'Autodialer',
              style: AppTypography.h3(color: textPrimary),
            ),
            actions: [
              IconButton(
                icon: const Icon(Icons.refresh_rounded),
                tooltip: 'Refresh Campaigns',
                onPressed: () async {
                  await Future.wait([
                    ref.read(campaignNotifierProvider.notifier).refreshCampaigns(),
                    ref.read(activeSessionNotifierProvider.notifier).loadSession(),
                  ]);
                },
              ),
            ],
          ),
          drawer: isWide
              ? null
              : const Drawer(
                  child: AppSidePanel(currentRoute: '/autodialer'),
                ),
          bottomNavigationBar: isWide ? null : const AppBottomNavBar(currentRoute: '/autodialer'),
          body: Row(
            children: [
              if (isWide) const AppSidePanel(currentRoute: '/autodialer'),
              Expanded(
                child: SafeArea(
                  child: RefreshIndicator(
                    onRefresh: () async {
                      await Future.wait([
                        ref.read(campaignNotifierProvider.notifier).refreshCampaigns(),
                        ref.read(activeSessionNotifierProvider.notifier).loadSession(),
                      ]);
                    },
                    child: campaignsAsync.when(
                      // ─── Loading State ──────────────────────────────────────
                      loading: () => const Center(
                        child: AppLoader(
                          size: 36,
                          color: AppColors.brandPrimary,
                        ),
                      ),

                      // ─── Error State ────────────────────────────────────────
                      error: (error, _) {
                        final errorMessage = error is AppError
                            ? error.message
                            : 'Unable to load campaigns. Please try again.';
                        return AppErrorView(
                          title: 'Campaigns Unavailable',
                          message: errorMessage,
                          onRetry: () =>
                              ref.read(campaignNotifierProvider.notifier).refreshCampaigns(),
                        );
                      },

                      // ─── Success State ──────────────────────────────────────
                      data: (allCampaigns) {
                        final filteredCampaigns = allCampaigns
                            .where((c) => _selectedFilter.matches(c))
                            .toList();

                        return SingleChildScrollView(
                          physics: const AlwaysScrollableScrollPhysics(),
                          padding: const EdgeInsets.all(AppSpacing.lg),
                          child: Center(
                            child: ConstrainedBox(
                              constraints: const BoxConstraints(maxWidth: 900),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  // ─── Offline Banner ────────────────────────────────
                                  if (!isOnline) ...[
                                    Container(
                                      padding: const EdgeInsets.all(AppSpacing.md),
                                      margin: const EdgeInsets.only(bottom: AppSpacing.md),
                                      decoration: BoxDecoration(
                                        color: AppColors.errorSoft.withOpacity(0.15),
                                        borderRadius: BorderRadius.circular(AppRadius.md),
                                        border: Border.all(color: AppColors.error),
                                      ),
                                      child: Row(
                                        children: [
                                          const Icon(Icons.cloud_off_rounded, color: AppColors.error),
                                          const SizedBox(width: AppSpacing.md),
                                          Expanded(
                                            child: Text(
                                              'You are offline. Stop and Resume are disabled until connection returns.',
                                              style: AppTypography.bodyMedium(color: AppColors.error),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],

                                  // ─── Backend Notice Banner (e.g. Campaign Deleted) ─
                                  if (sessionState.notice != null && sessionState.notice!.isNotEmpty) ...[
                                    Container(
                                      padding: const EdgeInsets.all(AppSpacing.md),
                                      margin: const EdgeInsets.only(bottom: AppSpacing.md),
                                      decoration: BoxDecoration(
                                        color: AppColors.warningSoft.withOpacity(0.15),
                                        borderRadius: BorderRadius.circular(AppRadius.md),
                                        border: Border.all(color: AppColors.warning),
                                      ),
                                      child: Row(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          const Icon(Icons.notifications_active_outlined,
                                              color: AppColors.warning),
                                          const SizedBox(width: AppSpacing.md),
                                          Expanded(
                                            child: Text(
                                              sessionState.notice!,
                                              style: AppTypography.bodyMedium(color: textPrimary),
                                            ),
                                          ),
                                          IconButton(
                                            icon: const Icon(Icons.close_rounded, size: 18, color: AppColors.warning),
                                            padding: EdgeInsets.zero,
                                            constraints: const BoxConstraints(),
                                            tooltip: 'Dismiss notice',
                                            onPressed: () => ref
                                                .read(activeSessionNotifierProvider.notifier)
                                                .clearNotice(),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],

                                  // ─── Header: Title & Description ────────────
                                  Row(
                                    children: [
                                      Container(
                                        padding: const EdgeInsets.all(AppSpacing.md),
                                        decoration: BoxDecoration(
                                          color: AppColors.brandPrimary.withValues(alpha: 0.12),
                                          borderRadius: BorderRadius.circular(AppRadius.md),
                                        ),
                                        child: const Icon(
                                          Icons.phone_in_talk_rounded,
                                          color: AppColors.brandPrimary,
                                          size: 28,
                                        ),
                                      ),
                                      const SizedBox(width: AppSpacing.md),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              'Autodialer',
                                              style: AppTypography.h2(color: textPrimary),
                                            ),
                                            const SizedBox(height: 2),
                                            Text(
                                              'View and manage your assigned campaigns.',
                                              style: AppTypography.bodyMedium(color: textSecondary),
                                            ),
                                          ],
                                        ),
                                      ),
                                      if (allCampaigns.isNotEmpty)
                                        Container(
                                          padding: const EdgeInsets.symmetric(
                                            horizontal: AppSpacing.md,
                                            vertical: AppSpacing.xs,
                                          ),
                                          decoration: BoxDecoration(
                                            color: isDark
                                                ? AppColors.darkElevatedSurface
                                                : AppColors.lightElevatedSurface,
                                            borderRadius: BorderRadius.circular(AppRadius.pill),
                                            border: Border.all(color: borderColor),
                                          ),
                                          child: Text(
                                            '${allCampaigns.length} Total',
                                            style: AppTypography.caption(color: textSecondary).copyWith(
                                              fontWeight: FontWeight.w600,
                                            ),
                                          ),
                                        ),
                                    ],
                                  ),
                                  const SizedBox(height: AppSpacing.lg),

                                  // ─── 4 Equal-Width Status Filters in a Single Row ───
                                  _buildStatusFilterRow(
                                    allCampaigns: allCampaigns,
                                    isDark: isDark,
                                    textPrimary: textPrimary,
                                    textSecondary: textSecondary,
                                    surfaceColor: surfaceColor,
                                    borderColor: borderColor,
                                  ),
                                  const SizedBox(height: AppSpacing.lg),

                                  // ─── Campaign List / Category Empty State ───
                                  if (filteredCampaigns.isEmpty)
                                    _buildCategoryEmptyState(
                                      filter: _selectedFilter,
                                      hasTotalCampaigns: allCampaigns.isNotEmpty,
                                      isDark: isDark,
                                      textPrimary: textPrimary,
                                      textSecondary: textSecondary,
                                      surfaceColor: surfaceColor,
                                      borderColor: borderColor,
                                    )
                                  else ...[
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        Expanded(
                                          child: Text(
                                            'ASSIGNED CAMPAIGNS',
                                            overflow: TextOverflow.ellipsis,
                                            style: TextStyle(
                                              color: textSecondary,
                                              fontSize: 12,
                                              fontWeight: FontWeight.w700,
                                              letterSpacing: 0.8,
                                            ),
                                          ),
                                        ),
                                        const Text(
                                          'View Schedule',
                                          style: TextStyle(
                                            color: AppColors.brandPrimary,
                                            fontSize: 12,
                                            fontWeight: FontWeight.w600,
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 12),
                                    for (final campaign in filteredCampaigns)
                                      CampaignCard(
                                        key: ValueKey(campaign.id),
                                        campaign: campaign,
                                        activeSession: sessionState.session?.campaignId == campaign.id
                                            ? sessionState.session
                                            : null,
                                        isOnline: isOnline,
                                        isActionLoading: sessionState.isActionLoading,
                                        canPause: canPause,
                                        canResume: canResume,
                                        onStop: () => _handleStopCampaign(campaign, sessionState.session),
                                        onResume: () => _handleResumeCampaign(campaign, sessionState.session),
                                      ),
                                  ],
                                ],
                              ),
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                ),
              ),
            ],
          ),
        );
  }

  Future<void> _handleStopCampaign(
    Campaign campaign,
    ActiveSessionDetail? session,
  ) async {
    final sessionId = session?.sessionId ?? campaign.mySession?.sessionId;
    if (sessionId == null) return;

    await StopSessionBottomSheet.show(
      context,
      sessionId: sessionId,
      campaignId: campaign.id,
    );
  }

  Future<void> _handleResumeCampaign(
    Campaign campaign,
    ActiveSessionDetail? session,
  ) async {
    final sessionId = session?.sessionId ?? campaign.mySession?.sessionId;
    if (sessionId == null) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('No active or paused session found to resume for this campaign.'),
          backgroundColor: AppColors.warning,
        ),
      );
      return;
    }

    try {
      await ref.read(activeSessionNotifierProvider.notifier).resumeSession(
            sessionId: sessionId,
          );
      await Future.wait([
        ref.read(campaignNotifierProvider.notifier).refreshCampaigns(),
        ref.read(activeSessionNotifierProvider.notifier).loadSession(campaignId: campaign.id),
      ]);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Text('Session resumed successfully.'),
          backgroundColor: AppColors.success,
          action: SnackBarAction(
            label: 'Open Dialer',
            textColor: Colors.white,
            onPressed: () {
              Navigator.of(context).pushNamed(
                '/autodialer/dialer',
                arguments: campaign,
              );
            },
          ),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      final msg = e is AppError ? e.message : 'Unable to resume session.';
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(msg),
          backgroundColor: AppColors.error,
        ),
      );
    }
  }

  Widget _buildUnavailableState(
    BuildContext context,
    bool isDark,
    Color textPrimary,
    Color textSecondary,
  ) {
    return Scaffold(
      appBar: AppBar(title: const Text('Auto Dialer')),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.xl),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(
                Icons.block_rounded,
                size: 56,
                color: AppColors.darkTextDisabled,
              ),
              const SizedBox(height: AppSpacing.lg),
              Text(
                "Auto-dialer isn't available for your account",
                style: AppTypography.h2(color: textPrimary),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: AppSpacing.sm),
              Text(
                'Please contact your organization administrator to upgrade your subscription plan.',
                style: AppTypography.bodyMedium(color: textSecondary),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: AppSpacing.xl),
              ElevatedButton(
                onPressed: () => Navigator.of(context).pushReplacementNamed('/dashboard'),
                style: ElevatedButton.styleFrom(
                  minimumSize: const Size(0, 48),
                  backgroundColor: AppColors.brandPrimary,
                  foregroundColor: Colors.white,
                ),
                child: const Text('Back to Dashboard'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  /// Builds a single horizontal row containing 4 equal-width filter columns
  Widget _buildStatusFilterRow({
    required List<Campaign> allCampaigns,
    required bool isDark,
    required Color textPrimary,
    required Color textSecondary,
    required Color surfaceColor,
    required Color borderColor,
  }) {
    return Row(
      children: CampaignStatusFilter.values.map((filter) {
        final count = allCampaigns.where((c) => filter.matches(c)).length;
        final isSelected = _selectedFilter == filter;

        return Expanded(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 4.0),
            child: _buildFilterColumn(
              filter: filter,
              count: count,
              isSelected: isSelected,
              isDark: isDark,
              textPrimary: textPrimary,
              textSecondary: textSecondary,
              surfaceColor: surfaceColor,
              borderColor: borderColor,
            ),
          ),
        );
      }).toList(),
    );
  }

  /// Builds an individual filter column button with highlight and count badge
  Widget _buildFilterColumn({
    required CampaignStatusFilter filter,
    required int count,
    required bool isSelected,
    required bool isDark,
    required Color textPrimary,
    required Color textSecondary,
    required Color surfaceColor,
    required Color borderColor,
  }) {
    final activeBg = const Color(0xFF2F80ED);
    final inactiveBg = surfaceColor;

    final activeBorder = const Color(0xFF2F80ED);
    final inactiveBorder = borderColor;

    final badgeBg = isSelected
        ? Colors.white.withValues(alpha: 0.25)
        : (isDark ? AppColors.darkElevatedSurface : AppColors.lightElevatedSurface);
    final badgeTextColor = isSelected
        ? Colors.white
        : textSecondary;

    return Semantics(
      button: true,
      selected: isSelected,
      label: '${filter.label} filter, $count campaigns',
      child: Material(
        color: isSelected ? activeBg : inactiveBg,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppRadius.pill),
          side: BorderSide(
            color: isSelected ? activeBorder : inactiveBorder,
            width: isSelected ? 1.5 : 1.0,
          ),
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(AppRadius.pill),
          onTap: () {
            setState(() {
              _selectedFilter = filter;
            });
          },
          child: Container(
            constraints: const BoxConstraints(minHeight: 44),
            padding: const EdgeInsets.symmetric(
              horizontal: AppSpacing.xs,
              vertical: AppSpacing.sm,
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Flexible(
                  child: Text(
                    filter.label,
                    style: AppTypography.bodySmall(
                      color: isSelected ? Colors.white : textPrimary,
                    ).copyWith(
                      fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                const SizedBox(width: 6),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                  decoration: BoxDecoration(
                    color: badgeBg,
                    borderRadius: BorderRadius.circular(AppRadius.pill),
                  ),
                  child: Text(
                    '$count',
                    style: TextStyle(
                      color: badgeTextColor,
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  /// Empty state widget tailored to the selected status category
  Widget _buildCategoryEmptyState({
    required CampaignStatusFilter filter,
    required bool hasTotalCampaigns,
    required bool isDark,
    required Color textPrimary,
    required Color textSecondary,
    required Color surfaceColor,
    required Color borderColor,
  }) {
    final IconData icon;
    final String title;
    final String subtitle;

    if (!hasTotalCampaigns) {
      icon = Icons.campaign_outlined;
      title = 'No campaigns have been assigned to you yet.';
      subtitle = 'When campaigns are assigned to your account, they will appear here.';
    } else {
      switch (filter) {
        case CampaignStatusFilter.upcoming:
          icon = Icons.schedule_rounded;
          title = 'No upcoming campaigns';
          subtitle = 'There are no campaigns scheduled to start in the future.';
          break;
        case CampaignStatusFilter.ongoing:
          icon = Icons.play_circle_outline_rounded;
          title = 'No ongoing campaigns';
          subtitle = 'There are currently no active campaigns in execution.';
          break;
        case CampaignStatusFilter.completed:
          icon = Icons.task_alt_rounded;
          title = 'No completed campaigns';
          subtitle = 'Campaigns that have finished will appear here.';
          break;
        case CampaignStatusFilter.deleted:
          icon = Icons.delete_outline_rounded;
          title = 'No deleted campaigns';
          subtitle = 'Deleted or archived campaigns will appear here.';
          break;
      }
    }

    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppRadius.lg),
        side: BorderSide(color: borderColor),
      ),
      color: surfaceColor,
      child: Padding(
        padding: const EdgeInsets.symmetric(
          vertical: AppSpacing.xl3,
          horizontal: AppSpacing.lg,
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 56,
              height: 56,
              decoration: BoxDecoration(
                color: AppColors.brandPrimary.withValues(alpha: 0.10),
                shape: BoxShape.circle,
              ),
              child: Icon(
                icon,
                size: 28,
                color: AppColors.brandPrimary,
              ),
            ),
            const SizedBox(height: AppSpacing.md),
            Text(
              title,
              style: AppTypography.bodyMediumEmphasis(color: textPrimary),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: AppSpacing.xs),
            Text(
              subtitle,
              style: AppTypography.caption(color: textSecondary),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }
}
