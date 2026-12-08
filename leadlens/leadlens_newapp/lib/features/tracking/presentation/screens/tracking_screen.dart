import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../../core/widgets/app_bottom_nav_bar.dart';
import '../../../../core/widgets/app_error_view.dart';
import '../../../../core/widgets/app_side_panel.dart';
import '../../../auth/domain/models/auth_state.dart';
import '../../../auth/presentation/providers/auth_providers.dart';
import '../../../profile/presentation/providers/profile_providers.dart';
import '../../domain/models/tracking_models.dart';
import '../providers/tracking_providers.dart';
import '../widgets/tracking_call_list_section.dart';
import '../widgets/tracking_export_grid.dart';
import '../widgets/tracking_range_chips.dart';
import '../widgets/tracking_skeletons.dart';
import '../widgets/tracking_summary_cards.dart';
import '../widgets/tracking_weekly_trend_card.dart';

class TrackingScreen extends ConsumerStatefulWidget {
  const TrackingScreen({super.key});

  @override
  ConsumerState<TrackingScreen> createState() => _TrackingScreenState();
}

class _TrackingScreenState extends ConsumerState<TrackingScreen>
    with WidgetsBindingObserver {
  late final ScrollController _scrollController;
  bool _showBackToTop = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _scrollController = ScrollController();
    _scrollController.addListener(_onScroll);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _scrollController.removeListener(_onScroll);
    _scrollController.dispose();
    super.dispose();
  }

  void _onScroll() {
    // Check back to top visibility
    if (_scrollController.hasClients) {
      final shouldShow = _scrollController.offset > 300;
      if (shouldShow != _showBackToTop) {
        setState(() {
          _showBackToTop = shouldShow;
        });
      }

      // Check pagination trigger (near bottom)
      if (_scrollController.position.pixels >=
          _scrollController.position.maxScrollExtent - 250) {
        ref.read(trackingNotifierProvider.notifier).loadMoreLogs();
      }
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      ref.read(trackingNotifierProvider.notifier).checkAppResumed();
    }
  }

  void _scrollToTop() {
    _scrollController.animateTo(
      0,
      duration: const Duration(milliseconds: 350),
      curve: Curves.easeInOut,
    );
  }

  Future<void> _handleExport(
    BuildContext context,
    String formatKey,
    String format,
    String filter,
  ) async {
    final message = await ref.read(trackingNotifierProvider.notifier).exportAndShare(
          formatKey: formatKey,
          format: format,
          filter: filter,
        );

    if (message != null && mounted && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(message),
          backgroundColor: message.contains('failed') || message.contains('require')
              ? AppColors.error
              : AppColors.brandPrimary,
          duration: const Duration(seconds: 4),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final backgroundColor = isDark ? AppColors.darkBackground : AppColors.lightBackground;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    final state = ref.watch(trackingNotifierProvider);
    final notifier = ref.read(trackingNotifierProvider.notifier);
    final profileAsync = ref.watch(profileNotifierProvider);

    // Redirect to login if session unauthenticated
    ref.listen<AuthState>(authControllerProvider, (previous, next) {
      if (next is AuthUnauthenticated) {
        Navigator.of(context).pushNamedAndRemoveUntil('/login', (route) => false);
      }
    });

    // Calm account-level unavailability
    if (state.isUnavailableForAccount) {
      return _buildUnavailableState(context, isDark, textPrimary, textSecondary);
    }

    final userId = profileAsync.valueOrNull?.user.userId ?? '';
    final avatarInitials = userId.isNotEmpty
        ? (userId.length >= 2 ? userId.substring(0, 2).toUpperCase() : userId.toUpperCase())
        : 'LL';

    final isWide = MediaQuery.sizeOf(context).width >= 800;

    return Scaffold(
          backgroundColor: backgroundColor,
          appBar: AppBar(
            backgroundColor: isDark ? AppColors.darkSurface : AppColors.lightSurface,
            elevation: 0,
            leading: isWide
                ? null
                : Builder(
                    builder: (ctx) => IconButton(
                      icon: const Icon(Icons.menu_rounded),
                      tooltip: 'Open Navigation Drawer',
                      onPressed: () => Scaffold.of(ctx).openDrawer(),
                    ),
                  ),
            title: Row(
              children: [
                // Logo Icon
                Container(
                  width: 28,
                  height: 28,
                  decoration: BoxDecoration(
                    color: AppColors.brandPrimary.withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(AppRadius.compact),
                  ),
                  child: const Icon(
                    Icons.lens_outlined,
                    size: 18,
                    color: AppColors.brandPrimary,
                  ),
                ),
                const SizedBox(width: AppSpacing.sm),
                Text(
                  'My Tracking',
                  style: AppTypography.h3(color: textPrimary),
                ),
              ],
            ),
            actions: [
              // Avatar initials
              Padding(
                padding: const EdgeInsets.only(right: AppSpacing.md),
                child: Center(
                  child: Container(
                    width: 32,
                    height: 32,
                    decoration: BoxDecoration(
                      color: AppColors.brandPrimary,
                      shape: BoxShape.circle,
                    ),
                    alignment: Alignment.center,
                    child: Text(
                      avatarInitials,
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        color: Colors.white,
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
          drawer: isWide ? null : const Drawer(child: AppSidePanel(currentRoute: '/tracking')),
          bottomNavigationBar: isWide ? null : const AppBottomNavBar(currentRoute: '/tracking'),
          floatingActionButton: _showBackToTop
              ? FloatingActionButton.small(
                  backgroundColor: AppColors.brandPrimary,
                  foregroundColor: Colors.white,
                  tooltip: 'Scroll to top',
                  onPressed: _scrollToTop,
                  child: const Icon(Icons.keyboard_arrow_up_rounded, size: 22),
                )
              : null,
          body: Row(
            children: [
              if (isWide) const AppSidePanel(currentRoute: '/tracking'),
              Expanded(
                child: SafeArea(
                  child: RefreshIndicator(
                    onRefresh: () => notifier.refreshAll(),
                    child: SingleChildScrollView(
                      controller: _scrollController,
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.symmetric(vertical: AppSpacing.md),
                      child: Center(
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 900),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              // ─── Offline Banner ────────────────────────────
                              if (state.isOffline) ...[
                                Container(
                                  padding: const EdgeInsets.all(AppSpacing.md),
                                  margin: const EdgeInsets.symmetric(
                                    horizontal: AppSpacing.lg,
                                    vertical: AppSpacing.xs,
                                  ),
                                  decoration: BoxDecoration(
                                    color: AppColors.errorSoft.withValues(alpha: 0.15),
                                    borderRadius: BorderRadius.circular(AppRadius.md),
                                    border: Border.all(color: AppColors.error),
                                  ),
                                  child: Row(
                                    children: [
                                      const Icon(Icons.cloud_off_rounded, color: AppColors.error),
                                      const SizedBox(width: AppSpacing.md),
                                      Expanded(
                                        child: Text(
                                          'You are offline. Showing last loaded data. Exports are disabled until connection returns.',
                                          style: AppTypography.bodySmall(color: AppColors.error),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                const SizedBox(height: AppSpacing.md),
                              ],

                              // ─── 1. Range Preset Chips ─────────────────────
                              TrackingRangeChips(
                                selectedPreset: state.selectedPreset,
                                customFrom: state.customFrom,
                                customTo: state.customTo,
                                onSelectPreset: (preset, {from, to}) {
                                  notifier.setRangePreset(preset, from: from, to: to);
                                },
                              ),
                              const SizedBox(height: AppSpacing.lg),

                              // ─── 2. Export Options Grid ────────────────────
                              TrackingExportGrid(
                                counts: state.summary?.counts ?? const TrackingCounts(),
                                isOffline: state.isOffline,
                                activeExportKey: state.activeExportKey,
                                activeTab: state.activeTab,
                                onExport: (key, fmt, flt) => _handleExport(context, key, fmt, flt),
                              ),
                              const SizedBox(height: AppSpacing.lg),

                              // ─── Skeletons during initial loading ──────────
                              if (state.isSummaryLoading && state.summary == null)
                                const TrackingSkeletons()
                              else ...[
                                // ─── 3. Summary Cards ────────────────────────
                                TrackingSummaryCards(
                                  totals: state.summary?.totals ?? const TrackingTotals(),
                                  activeDirection: state.directionFilter,
                                  onToggleDirection: (dir) => notifier.toggleDirectionFilter(dir),
                                ),
                                const SizedBox(height: AppSpacing.lg),

                                // ─── 4. Weekly Performance Trend Card ────────
                                if (state.summary != null)
                                  TrackingWeeklyTrendCard(
                                    trend: state.summary!.weeklyTrend,
                                    lastCallAt: state.summary!.sync.lastCallAt,
                                  ),
                                const SizedBox(height: AppSpacing.xl),

                                // ─── 5. Recent Call Logs Section ─────────────
                                                                TrackingCallListSection(
                                  items: state.callLogs,
                                  isLoading: state.isListLoading,
                                  isLoadingMore: state.isLoadingMore,
                                  error: state.listError,
                                  counts: state.summary?.counts ?? const TrackingCounts(),
                                  activeTab: state.activeTab,
                                  onSelectTab: (tab) => notifier.setTabFilter(tab),
                                  isUnrespondedOnly: state.isUnrespondedOnly,
                                  unrespondedCount: state.summary?.counts.unresponded ?? 0,
                                  onToggleUnresponded: () => notifier.toggleUnrespondedFilter(),
                                  onRetry: () => notifier.loadInitialLogs(),
                                ),
                              ],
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

  Widget _buildUnavailableState(
    BuildContext context,
    bool isDark,
    Color textPrimary,
    Color textSecondary,
  ) {
    return Scaffold(
      appBar: AppBar(title: const Text('My Tracking')),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.xl),
          child: AppErrorView(
            title: "Feature Unavailable",
            message: "Call tracking isn't included in your current plan. Please contact your administrator.",
            onRetry: () => ref.read(trackingNotifierProvider.notifier).refreshAll(),
          ),
        ),
      ),
    );
  }
}
