import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../../core/utils/autodialer_formatters.dart';
import '../../../../core/widgets/app_bottom_nav_bar.dart';
import '../../../../core/widgets/app_loaders.dart';
import '../../../../core/widgets/app_side_panel.dart';
import '../../auth/domain/models/auth_state.dart';
import '../../auth/presentation/providers/auth_providers.dart';
import '../../autodialer/domain/models/autodialer_api_models.dart';
import '../../autodialer/domain/models/campaign.dart';
import '../../autodialer/presentation/providers/active_session_provider.dart';
import '../../autodialer/presentation/providers/campaign_providers.dart';
import '../../autodialer/presentation/providers/pending_dispositions_provider.dart';
import '../../autodialer/presentation/providers/stats_providers.dart';
import '../../profile/presentation/providers/profile_providers.dart';
import '../../profile/presentation/providers/company_phone_provider.dart';
import '../../profile/presentation/widgets/company_phone_setup_dialog.dart';
import '../../tracking/presentation/providers/tracking_providers.dart';

/// LeadLens Enterprise — Home / My Stats Dashboard Screen
///
/// Implements the high-fidelity enterprise dark design shown in mobile specs:
/// - App header with brand aperture logo, quick dialer action, notifications, and user avatar
/// - Greeting header with real user / org name, date capsule, and Org ID
/// - Auto Dialer Workspace card with dynamic active campaign indicator and Open action
/// - Period filter pills (Today / This Week) + All Campaigns dropdown
/// - 3-column metric cards grid with real counts and dynamic context subtitles
/// - Avg call duration & vibrant Open Auto Dialer action card
/// - Call Source Breakdown with dynamic counts and durations
/// - Daily Calling Activity chart with dynamic bars from stats.byDay
/// - Persistent bottom navigation bar with active Home tab
class DashboardScreen extends ConsumerWidget {
  const DashboardScreen({super.key});

  String _getUserGreeting() {
    final hour = DateTime.now().hour;
    if (hour < 12) return 'Good Morning,';
    if (hour < 17) return 'Good Afternoon,';
    return 'Good Evening,';
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final session = ref.watch(currentSessionProvider);
    final profileAsync = ref.watch(profileNotifierProvider);
    final filterState = ref.watch(statsFilterProvider);
    final statsAsync = ref.watch(mobileStatsProvider);
    final pendingCount = ref.watch(pendingDispositionsCountProvider);
    final phoneSettings = ref.watch(userPhoneProvider).valueOrNull;

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final backgroundColor = isDark ? const Color(0xFF0A0F18) : AppColors.lightBackground;
    final surfaceColor = isDark ? const Color(0xFF101726) : AppColors.lightSurface;
    final borderColor = isDark ? const Color(0xFF1E293B) : AppColors.lightBorder;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? const Color(0xFF94A3B8) : AppColors.lightTextSecondary;

    // Listen for logout / unauthenticated state and return to login
    ref.listen<AuthState>(authControllerProvider, (previous, next) {
      if (next is AuthUnauthenticated) {
        Navigator.of(context).pushNamedAndRemoveUntil(
          '/login',
          (route) => false,
        );
      }
    });

    final profile = profileAsync.valueOrNull;
    final orgName = profile?.orgName;
    final orgCode = profile?.orgCode ?? session?.orgCode ?? 'ORG1001';
    final rawUserId = profile?.user.userId;

    String displayName;
    if (orgName != null && orgName.trim().isNotEmpty && orgName != 'Not available') {
      displayName = orgName.trim();
    } else if (rawUserId != null && rawUserId.trim().isNotEmpty && int.tryParse(rawUserId.trim()) == null) {
      final trimmed = rawUserId.trim();
      displayName = trimmed[0].toUpperCase() + trimmed.substring(1);
    } else {
      displayName = orgCode;
    }

    String initials;
    final cleanName = displayName.replaceAll(RegExp(r'[^a-zA-Z0-9\s]'), '').trim();
    final nameParts = cleanName.split(RegExp(r'\s+'));
    if (nameParts.length > 1 && nameParts[0].isNotEmpty && nameParts[1].isNotEmpty) {
      initials = '${nameParts[0][0]}${nameParts[1][0]}'.toUpperCase();
    } else if (cleanName.length >= 2) {
      initials = cleanName.substring(0, 2).toUpperCase();
    } else if (cleanName.isNotEmpty) {
      initials = cleanName[0].toUpperCase();
    } else {
      initials = 'LL';
    }

    final dateString = DateFormat('EEE, d MMM yyyy').format(DateTime.now());

    final isWide = MediaQuery.sizeOf(context).width >= 800;

    return Scaffold(
          backgroundColor: backgroundColor,
          appBar: AppBar(
            backgroundColor: backgroundColor,
            elevation: 0,
            leading: isWide
                ? null
                : Builder(
                    builder: (ctx) => IconButton(
                      icon: const Icon(Icons.menu_rounded, color: Colors.white, size: 24),
                      tooltip: 'Open Navigation Drawer',
                      onPressed: () => Scaffold.of(ctx).openDrawer(),
                    ),
                  ),
            titleSpacing: 0,
            title: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                // Aperture / Camera target logo green icon
                Container(
                  width: 26,
                  height: 26,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    border: Border.all(color: const Color(0xFF22C55E), width: 2.2),
                  ),
                  child: Center(
                    child: Container(
                      width: 10,
                      height: 10,
                      decoration: const BoxDecoration(
                        color: Color(0xFF22C55E),
                        shape: BoxShape.circle,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                RichText(
                  text: const TextSpan(
                    style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800, letterSpacing: -0.2),
                    children: [
                      TextSpan(text: 'Lead', style: TextStyle(color: Colors.white)),
                      TextSpan(text: 'Lens', style: TextStyle(color: Color(0xFF2F80ED))),
                    ],
                  ),
                ),
              ],
            ),
            actions: [
              // Phone icon action
              IconButton(
                icon: const Icon(Icons.phone_in_talk_rounded, color: Color(0xFF2F80ED), size: 22),
                tooltip: 'Auto Dialer',
                onPressed: () => Navigator.of(context).pushNamed('/autodialer'),
              ),
              // Notifications bell with red badge dot
              Stack(
                alignment: Alignment.center,
                children: [
                  IconButton(
                    icon: const Icon(Icons.notifications_none_rounded, color: Color(0xFFCBD5E1), size: 23),
                    tooltip: 'Notifications',
                    onPressed: () {
                      if (pendingCount > 0) {
                        Navigator.of(context).pushNamed('/autodialer/pending');
                      }
                    },
                  ),
                  Positioned(
                    top: 14,
                    right: 14,
                    child: Container(
                      width: 7,
                      height: 7,
                      decoration: const BoxDecoration(
                        color: Color(0xFFEF4444),
                        shape: BoxShape.circle,
                      ),
                    ),
                  ),
                ],
              ),
              // User initials avatar circle
              InkWell(
                onTap: () => Navigator.of(context).pushNamed('/profile'),
                borderRadius: BorderRadius.circular(16),
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 8),
                  child: CircleAvatar(
                    radius: 16,
                    backgroundColor: const Color(0xFF8B5CF6),
                    child: Text(
                      initials,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 8),
            ],
          ),
          drawer: isWide
              ? null
              : const Drawer(
                  child: AppSidePanel(currentRoute: '/dashboard'),
                ),
          bottomNavigationBar: isWide ? null : const AppBottomNavBar(currentRoute: '/dashboard'),
          body: Row(
            children: [
              if (isWide) const AppSidePanel(currentRoute: '/dashboard'),
              Expanded(
                child: SafeArea(
                  child: RefreshIndicator(
                    onRefresh: () async => ref.refresh(mobileStatsProvider),
                    child: SingleChildScrollView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                      child: Center(
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 800),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              // ─── 1. Greeting & Date Header ─────────────────────────
                              Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          _getUserGreeting(),
                                          style: TextStyle(
                                            color: textSecondary,
                                            fontSize: 13,
                                            fontWeight: FontWeight.w500,
                                          ),
                                        ),
                                        const SizedBox(height: 2),
                                        Text(
                                          '$displayName 👋',
                                          style: const TextStyle(
                                            color: Colors.white,
                                            fontSize: 24,
                                            fontWeight: FontWeight.w800,
                                            letterSpacing: -0.3,
                                          ),
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                        ),
                                        const SizedBox(height: 2),
                                        Text(
                                          "Let's make an impact today!",
                                          style: TextStyle(
                                            color: textSecondary,
                                            fontSize: 12,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Column(
                                    crossAxisAlignment: CrossAxisAlignment.end,
                                    children: [
                                      // Date Capsule
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                        decoration: BoxDecoration(
                                          color: surfaceColor,
                                          borderRadius: BorderRadius.circular(16),
                                          border: Border.all(color: borderColor),
                                        ),
                                        child: Row(
                                          mainAxisSize: MainAxisSize.min,
                                          children: [
                                            const Icon(Icons.calendar_today_outlined, size: 12, color: Color(0xFF94A3B8)),
                                            const SizedBox(width: 6),
                                            Text(
                                              dateString,
                                              style: const TextStyle(
                                                color: Color(0xFFE2E8F0),
                                                fontSize: 11,
                                                fontWeight: FontWeight.w600,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                      const SizedBox(height: 4),
                                      Text(
                                        'Org: $orgCode',
                                        style: const TextStyle(
                                          color: Color(0xFF64748B),
                                          fontSize: 11,
                                          fontWeight: FontWeight.w500,
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                              const SizedBox(height: 14),

                              // Company Phone Number Setup Banner
                              if (phoneSettings == null || !phoneSettings.isConfigured || phoneSettings.companyPhone.isEmpty)
                                _buildCompanyPhoneSetupBanner(context, ref, borderColor),

                              const SizedBox(height: 6),

                              // ─── 2. Auto Dialer Workspace Card ─────────────────────
                              _buildAutoDialerWorkspaceCard(
                                context: context,
                                ref: ref,
                                surfaceColor: surfaceColor,
                                borderColor: borderColor,
                                textPrimary: textPrimary,
                                textSecondary: textSecondary,
                                dialerTotals: statsAsync.valueOrNull?.dialerTotals,
                              ),
                              const SizedBox(height: 16),

                              // ─── 3. Filter Toggle & Campaigns Dropdown ──────────────
                              Row(
                                children: [
                                  // Capsule Segmented Control: Today vs This Week
                                  Container(
                                    padding: const EdgeInsets.all(3),
                                    decoration: BoxDecoration(
                                      color: surfaceColor,
                                      borderRadius: BorderRadius.circular(20),
                                      border: Border.all(color: borderColor),
                                    ),
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        _buildToggleSegment(
                                          label: 'Today',
                                          isSelected: filterState.preset == StatsRangePreset.today,
                                          onTap: () {
                                            ref.read(statsFilterProvider.notifier).selectPreset(StatsRangePreset.today);
                                          },
                                        ),
                                        _buildToggleSegment(
                                          label: 'This Week',
                                          isSelected: filterState.preset == StatsRangePreset.thisWeek,
                                          onTap: () {
                                            ref.read(statsFilterProvider.notifier).selectPreset(StatsRangePreset.thisWeek);
                                          },
                                        ),
                                      ],
                                    ),
                                  ),
                                  const Spacer(),
                                  // Dropdown Pill: All Campaigns
                                  Flexible(
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                                      decoration: BoxDecoration(
                                        color: surfaceColor,
                                        borderRadius: BorderRadius.circular(16),
                                        border: Border.all(color: borderColor),
                                      ),
                                      child: const Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Flexible(
                                            child: Text(
                                              'All Campaigns',
                                              style: TextStyle(
                                                color: Color(0xFFE2E8F0),
                                                fontSize: 12,
                                                fontWeight: FontWeight.w600,
                                              ),
                                              overflow: TextOverflow.ellipsis,
                                            ),
                                          ),
                                          SizedBox(width: 4),
                                          Icon(Icons.keyboard_arrow_down_rounded, size: 16, color: Color(0xFF94A3B8)),
                                        ],
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 16),

                              // ─── 4. Stats Content ──────────────────────────────────
                              statsAsync.when(
                                loading: () => const Center(
                                  child: Padding(
                                    padding: EdgeInsets.symmetric(vertical: 48),
                                    child: AppSkeletonBox(width: double.infinity, height: 260),
                                  ),
                                ),
                                error: (err, _) => _buildErrorCard(context, ref, err),
                                data: (stats) => _buildStatsContent(
                                  context: context,
                                  ref: ref,
                                  stats: stats,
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

  // ─── Auto Dialer Workspace Hero Card ───────────────────────────────────────
  Widget _buildAutoDialerWorkspaceCard({
    required BuildContext context,
    required WidgetRef ref,
    required Color surfaceColor,
    required Color borderColor,
    required Color textPrimary,
    required Color textSecondary,
    MobileDialerTotals? dialerTotals,
  }) {
    final campaignsAsync = ref.watch(campaignNotifierProvider);
    final sessionState = ref.watch(activeSessionNotifierProvider);
    final campaigns = campaignsAsync.valueOrNull ?? const <Campaign>[];

    // Determine status: 1) Active running/paused session, 2) Ongoing/Ready campaign, 3) Assigned campaign, 4) Idle
    String campaignTitle = 'Auto Dialer Workspace';
    String campaignSubtitle = 'View assigned campaigns and dial leads.';
    String timingText = '';
    String badgeText = 'Idle';
    Color badgeColor = const Color(0xFF64748B);

    if (sessionState.hasActiveSession && sessionState.session != null) {
      final session = sessionState.session!;
      Campaign? activeCampaign;
      for (final c in campaigns) {
        if (c.id == session.campaignId) {
          activeCampaign = c;
          break;
        }
      }

      campaignTitle = activeCampaign?.name ?? 'Campaign #${session.campaignId}';
      final isPaused = session.status.toLowerCase() == 'paused';
      badgeText = isPaused ? 'Paused' : 'Live';
      badgeColor = isPaused ? const Color(0xFFF59E0B) : const Color(0xFF22C55E);
      campaignSubtitle = isPaused ? 'Session temporarily paused' : 'Calling session active';
      final win = activeCampaign?.callingWindow;
      if (win != null && win.callingHoursStart.isNotEmpty) {
        timingText = '${win.callingHoursStart} - ${win.callingHoursEnd} (${win.timezone})';
      } else {
        timingText = isPaused ? 'Paused' : 'Active Session';
      }
    } else if (campaigns.isNotEmpty) {
      Campaign? candidateCampaign;
      for (final c in campaigns) {
        if (c.callingWindow?.isOpenNow == true ||
            c.status.toLowerCase() == 'ongoing' ||
            c.status.toLowerCase() == 'active') {
          candidateCampaign = c;
          break;
        }
      }
      final ongoingCampaign = candidateCampaign ?? campaigns.first;

      campaignTitle = ongoingCampaign.name;
      final win = ongoingCampaign.callingWindow;
      final isOpen = win?.isOpenNow ?? false;
      if (isOpen) {
        badgeText = 'Ready';
        badgeColor = const Color(0xFF22C55E);
        campaignSubtitle = 'Calling window is open now';
      } else if (ongoingCampaign.status.toLowerCase() == 'ongoing') {
        badgeText = 'Ongoing';
        badgeColor = const Color(0xFF2F80ED);
        campaignSubtitle = 'Assigned outbound campaign';
      } else {
        badgeText = 'Assigned';
        badgeColor = const Color(0xFF2F80ED);
        campaignSubtitle = 'Scheduled calling campaign';
      }

      if (win != null && win.callingHoursStart.isNotEmpty) {
        timingText = '${win.callingHoursStart} - ${win.callingHoursEnd} (${win.timezone})';
      } else {
        timingText = 'Window: ${ongoingCampaign.status}';
      }
    }

    return Container(
      decoration: BoxDecoration(
        color: surfaceColor,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: borderColor),
      ),
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Glowing Blue Squircle Icon
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  color: AppColors.brandPrimary,
                  borderRadius: BorderRadius.circular(12),
                  boxShadow: [
                    BoxShadow(
                      color: AppColors.brandPrimary.withValues(alpha: 0.35),
                      blurRadius: 10,
                      offset: const Offset(0, 3),
                    ),
                  ],
                ),
                child: const Icon(
                  Icons.phone_rounded,
                  color: Colors.white,
                  size: 22,
                ),
              ),
              const SizedBox(width: 12),
              // Content
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      campaignTitle,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const SizedBox(height: 2),
                    Text(
                      campaignSubtitle,
                      style: TextStyle(
                        color: textSecondary,
                        fontSize: 12,
                        height: 1.3,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              // Open Button
              InkWell(
                onTap: () => Navigator.of(context).pushNamed('/autodialer'),
                borderRadius: BorderRadius.circular(16),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                  decoration: BoxDecoration(
                    color: AppColors.brandPrimary,
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: const Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        'Open',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      SizedBox(width: 2),
                      Icon(Icons.chevron_right_rounded, color: Colors.white, size: 16),
                    ],
                  ),
                ),
              ),
            ],
          ),
          if (timingText.isNotEmpty) ...[
            const SizedBox(height: 10),
            Row(
              children: [
                const SizedBox(width: 54), // Align with text
                Container(
                  width: 6,
                  height: 6,
                  decoration: BoxDecoration(
                    color: badgeColor,
                    shape: BoxShape.circle,
                  ),
                ),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    timingText,
                    style: TextStyle(
                      color: textSecondary,
                      fontSize: 11,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                const SizedBox(width: 8),
                // Dynamic Badge
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                  decoration: BoxDecoration(
                    color: badgeColor.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(
                      color: badgeColor.withValues(alpha: 0.3),
                    ),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.circle, color: badgeColor, size: 6),
                      const SizedBox(width: 4),
                      Text(
                        badgeText,
                        style: TextStyle(
                          color: badgeColor,
                          fontSize: 10,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ],
          if (dialerTotals != null && (dialerTotals.totalSessions > 0 || dialerTotals.callsPlaced > 0)) ...[
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
              decoration: BoxDecoration(
                color: const Color(0xFF2F80ED).withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(
                  color: const Color(0xFF2F80ED).withValues(alpha: 0.3),
                ),
              ),
              child: FittedBox(
                fit: BoxFit.scaleDown,
                alignment: Alignment.centerLeft,
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.bolt_rounded, size: 14, color: Color(0xFF2F80ED)),
                    const SizedBox(width: 5),
                    Text(
                      'Today: ${dialerTotals.totalSessions} Sessions · ${dialerTotals.callsPlaced} Calls Placed',
                      style: const TextStyle(
                        color: Color(0xFF2F80ED),
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildToggleSegment({
    required String label,
    required bool isSelected,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        decoration: BoxDecoration(
          color: isSelected ? AppColors.brandPrimary : Colors.transparent,
          borderRadius: BorderRadius.circular(16),
        ),
        child: Text(
          label,
          style: TextStyle(
            color: isSelected ? Colors.white : const Color(0xFF94A3B8),
            fontSize: 12,
            fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
          ),
        ),
      ),
    );
  }

  // ─── Stats Main Content ────────────────────────────────────────────────────
  Widget _buildStatsContent({
    required BuildContext context,
    required WidgetRef ref,
    required MobileStatsResponse stats,
    required Color surfaceColor,
    required Color borderColor,
    required Color textPrimary,
    required Color textSecondary,
  }) {
    final totals = stats.totals;

    final totalCallsVal = totals.totalCalls;
    final answeredVal = totals.answered;
    final missedVal = totals.missed;
    final outgoingVal = totals.outgoing;
    final incomingVal = totals.incoming;
    final talkTimeVal = totals.talkTimeSeconds > 0
        ? AutodialerFormatters.formatDurationCompact(totals.talkTimeSeconds)
        : '0s';

    final avgDurationVal = totals.avgDurationSeconds > 0
        ? AutodialerFormatters.formatDurationClock(totals.avgDurationSeconds.round())
        : '00:00';

    final connectRate = totalCallsVal > 0 ? ((answeredVal / totalCallsVal) * 100).round() : 0;
    final missedRate = totalCallsVal > 0 ? ((missedVal / totalCallsVal) * 100).round() : 0;
    final outRate = totalCallsVal > 0 ? ((outgoingVal / totalCallsVal) * 100).round() : 0;
    final inRate = totalCallsVal > 0 ? ((incomingVal / totalCallsVal) * 100).round() : 0;
    final avgTalkSec = answeredVal > 0 ? (totals.talkTimeSeconds / answeredVal).round() : 0;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // ─── 3 Columns x 2 Rows Metrics Grid ─────────────────────────────────
        LayoutBuilder(
          builder: (context, constraints) {
            final colCount = constraints.maxWidth >= 600 ? 6 : 3;
            final itemWidth = (constraints.maxWidth - ((colCount - 1) * 8)) / colCount;

            return Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                _buildMetricTile(
                  width: itemWidth,
                  surfaceColor: surfaceColor,
                  borderColor: borderColor,
                  icon: Icons.phone_rounded,
                  iconColor: const Color(0xFF2F80ED),
                  iconBg: const Color(0xFF2F80ED).withValues(alpha: 0.15),
                  label: 'Total Calls',
                  value: totalCallsVal.toString(),
                  trend: totalCallsVal > 0 ? '$outgoingVal out, $incomingVal in' : '0 in range',
                  isPositiveTrend: totalCallsVal > 0,
                  onTap: () {
                    ref.read(trackingNotifierProvider.notifier).setTabFilter(TrackingTabFilter.all);
                    Navigator.of(context).pushNamed('/tracking');
                  },
                ),
                _buildMetricTile(
                  width: itemWidth,
                  surfaceColor: surfaceColor,
                  borderColor: borderColor,
                  icon: Icons.phone_callback_rounded,
                  iconColor: const Color(0xFF22C55E),
                  iconBg: const Color(0xFF22C55E).withValues(alpha: 0.15),
                  label: 'Answered',
                  value: answeredVal.toString(),
                  trend: '$connectRate% connected',
                  isPositiveTrend: answeredVal > 0,
                ),
                _buildMetricTile(
                  width: itemWidth,
                  surfaceColor: surfaceColor,
                  borderColor: borderColor,
                  icon: Icons.error_outline_rounded,
                  iconColor: const Color(0xFFEF4444),
                  iconBg: const Color(0xFFEF4444).withValues(alpha: 0.15),
                  label: 'Missed',
                  value: missedVal.toString(),
                  trend: totals.unrespondedCalls > 0
                      ? '${totals.unrespondedCalls} pending callback'
                      : (totals.respondedCalls > 0
                          ? '${totals.respondedCalls} called back'
                          : (missedVal > 0 ? '$missedRate% missed' : 'None missed')),
                  isPositiveTrend: totals.unrespondedCalls == 0,
                  onTap: () {
                    ref.read(trackingNotifierProvider.notifier).setTabFilter(TrackingTabFilter.missed);
                    Navigator.of(context).pushNamed('/tracking');
                  },
                ),
                _buildMetricTile(
                  width: itemWidth,
                  surfaceColor: surfaceColor,
                  borderColor: borderColor,
                  icon: Icons.arrow_outward_rounded,
                  iconColor: const Color(0xFF2F80ED),
                  iconBg: const Color(0xFF2F80ED).withValues(alpha: 0.15),
                  label: 'Outgoing',
                  value: outgoingVal.toString(),
                  trend: '$outRate% outgoing',
                  isPositiveTrend: outgoingVal > 0,
                ),
                _buildMetricTile(
                  width: itemWidth,
                  surfaceColor: surfaceColor,
                  borderColor: borderColor,
                  icon: Icons.south_west_rounded,
                  iconColor: const Color(0xFF8B5CF6),
                  iconBg: const Color(0xFF8B5CF6).withValues(alpha: 0.15),
                  label: 'Incoming',
                  value: incomingVal.toString(),
                  trend: '$inRate% incoming',
                  isPositiveTrend: incomingVal > 0,
                ),
                _buildMetricTile(
                  width: itemWidth,
                  surfaceColor: surfaceColor,
                  borderColor: borderColor,
                  icon: Icons.access_time_rounded,
                  iconColor: const Color(0xFFF59E0B),
                  iconBg: const Color(0xFFF59E0B).withValues(alpha: 0.15),
                  label: 'Talk Time',
                  value: talkTimeVal,
                  trend: answeredVal > 0
                      ? 'avg ${AutodialerFormatters.formatDurationCompact(avgTalkSec)}/call'
                      : '0s avg',
                  isPositiveTrend: totals.talkTimeSeconds > 0,
                ),
              ],
            );
          },
        ),
        const SizedBox(height: 12),

        // ─── Missed Call Resolution / Callback Follow-Up Card ────────────────
        _buildMissedCallResolutionCard(
          context: context,
          ref: ref,
          stats: stats,
          surfaceColor: surfaceColor,
          borderColor: borderColor,
          textSecondary: textSecondary,
        ),
        const SizedBox(height: 12),

        // ─── Row Below Grid: Avg Duration & Open Auto Dialer ──────────────────
        Row(
          children: [
            // Left Card: Avg Call Duration (~45% width, flex 5, zero overflow risk)
            Expanded(
              flex: 5,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 12),
                decoration: BoxDecoration(
                  color: surfaceColor,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: borderColor),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 28,
                      height: 28,
                      decoration: BoxDecoration(
                        color: const Color(0xFF0EA5E9).withValues(alpha: 0.15),
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(Icons.timelapse_rounded, color: Color(0xFF0EA5E9), size: 15),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'Avg Call Duration',
                            style: TextStyle(color: Color(0xFF94A3B8), fontSize: 10, fontWeight: FontWeight.w500),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          const SizedBox(height: 1),
                          FittedBox(
                            fit: BoxFit.scaleDown,
                            alignment: Alignment.centerLeft,
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  avgDurationVal,
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 15,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                const SizedBox(width: 4),
                                Text(
                                  totalCallsVal > 0 ? 'per call' : '0s',
                                  style: const TextStyle(
                                    color: Color(0xFF94A3B8),
                                    fontSize: 9,
                                    fontWeight: FontWeight.w500,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(width: 10),

            // Right Card: Open Auto Dialer Vibrant Action (~55% width, flex 6)
            Expanded(
              flex: 6,
              child: InkWell(
                onTap: () => Navigator.of(context).pushNamed('/autodialer'),
                borderRadius: BorderRadius.circular(14),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(
                      colors: [Color(0xFF2F80ED), Color(0xFF1D68D9)],
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                    ),
                    borderRadius: BorderRadius.circular(14),
                    boxShadow: [
                      BoxShadow(
                        color: const Color(0xFF2F80ED).withValues(alpha: 0.3),
                        blurRadius: 10,
                        offset: const Offset(0, 3),
                      ),
                    ],
                  ),
                  child: Row(
                    children: [
                      // SIP Capsule Badge Icon
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.22),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.phone_rounded, color: Colors.white, size: 14),
                            SizedBox(width: 3),
                            Text(
                              'SIP',
                              style: TextStyle(
                                color: Colors.white,
                                fontSize: 9,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const FittedBox(
                              fit: BoxFit.scaleDown,
                              alignment: Alignment.centerLeft,
                              child: Text(
                                'Open Auto Dialer',
                                style: TextStyle(
                                  color: Colors.white,
                                  fontSize: 13,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                            if (stats.dialerTotals.totalSessions > 0 || stats.dialerTotals.callsPlaced > 0)
                              FittedBox(
                                fit: BoxFit.scaleDown,
                                alignment: Alignment.centerLeft,
                                child: Text(
                                  '${stats.dialerTotals.totalSessions} sessions · ${stats.dialerTotals.callsPlaced} placed',
                                  style: TextStyle(
                                    color: Colors.white.withValues(alpha: 0.85),
                                    fontSize: 10,
                                    fontWeight: FontWeight.w500,
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ),
                      const Icon(Icons.chevron_right_rounded, color: Colors.white, size: 20),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 18),

        // ─── 5. Call Source Breakdown Card ───────────────────────────────────
        _buildSourceBreakdownCard(
          context: context,
          stats: stats,
          surfaceColor: surfaceColor,
          borderColor: borderColor,
          textSecondary: textSecondary,
        ),
        const SizedBox(height: 18),

        // ─── 6. Daily Calling Activity Card ──────────────────────────────────
        _buildDailyActivityCard(
          byDay: stats.byDay,
          surfaceColor: surfaceColor,
          borderColor: borderColor,
          textSecondary: textSecondary,
        ),
        const SizedBox(height: 24),
      ],
    );
  }

  // ─── Missed Call Resolution / Callback Follow-Up Card ───────────────────────
  Widget _buildMissedCallResolutionCard({
    required BuildContext context,
    required WidgetRef ref,
    required MobileStatsResponse stats,
    required Color surfaceColor,
    required Color borderColor,
    required Color textSecondary,
  }) {
    final totals = stats.totals;
    final missed = totals.missed;
    final responded = totals.respondedCalls;
    final unresponded = totals.unrespondedCalls;

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: surfaceColor,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      width: 28,
                      height: 28,
                      decoration: BoxDecoration(
                        color: const Color(0xFFEF4444).withValues(alpha: 0.15),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: const Icon(Icons.phone_missed_rounded, color: Color(0xFFEF4444), size: 15),
                    ),
                    const SizedBox(width: 8),
                    const Flexible(
                      child: Text(
                        'Missed Call Resolution',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              InkWell(
                onTap: () {
                  ref.read(trackingNotifierProvider.notifier).setTabFilter(TrackingTabFilter.missed);
                  Navigator.of(context).pushNamed('/tracking');
                },
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      missed > 0 ? 'View Tracking ($missed)' : 'View Tracking',
                      style: const TextStyle(
                        color: Color(0xFF2F80ED),
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(width: 2),
                    const Icon(Icons.chevron_right_rounded, color: Color(0xFF2F80ED), size: 14),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              // Responded Status Pill
              Expanded(
                child: InkWell(
                  onTap: () {
                    ref.read(trackingNotifierProvider.notifier).setTabFilter(TrackingTabFilter.responded);
                    Navigator.of(context).pushNamed('/tracking');
                  },
                  borderRadius: BorderRadius.circular(12),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
                    decoration: BoxDecoration(
                      color: const Color(0xFF22C55E).withValues(alpha: 0.08),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: const Color(0xFF22C55E).withValues(alpha: 0.3)),
                    ),
                    child: Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(5),
                          decoration: BoxDecoration(
                            color: const Color(0xFF22C55E).withValues(alpha: 0.15),
                            shape: BoxShape.circle,
                          ),
                          child: const Icon(Icons.check_rounded, color: Color(0xFF22C55E), size: 14),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              FittedBox(
                                fit: BoxFit.scaleDown,
                                alignment: Alignment.centerLeft,
                                child: Text(
                                  '$responded Responded',
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 13,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ),
                              const SizedBox(height: 1),
                              const Text(
                                'Called back',
                                style: TextStyle(
                                  color: Color(0xFF22C55E),
                                  fontSize: 10,
                                  fontWeight: FontWeight.w500,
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
              const SizedBox(width: 8),
              // Unresponded / Callback Needed Status Pill
              Expanded(
                child: InkWell(
                  onTap: () {
                    ref.read(trackingNotifierProvider.notifier).setTabFilter(TrackingTabFilter.unresponded);
                    Navigator.of(context).pushNamed('/tracking');
                  },
                  borderRadius: BorderRadius.circular(12),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
                    decoration: BoxDecoration(
                      color: unresponded > 0
                          ? const Color(0xFFF59E0B).withValues(alpha: 0.10)
                          : const Color(0xFF1E293B).withValues(alpha: 0.5),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: unresponded > 0
                            ? const Color(0xFFF59E0B).withValues(alpha: 0.4)
                            : const Color(0xFF334155),
                      ),
                    ),
                    child: Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(5),
                          decoration: BoxDecoration(
                            color: unresponded > 0
                                ? const Color(0xFFF59E0B).withValues(alpha: 0.2)
                                : const Color(0xFF334155),
                            shape: BoxShape.circle,
                          ),
                          child: Icon(
                            unresponded > 0 ? Icons.priority_high_rounded : Icons.done_all_rounded,
                            color: unresponded > 0 ? const Color(0xFFF59E0B) : const Color(0xFF94A3B8),
                            size: 14,
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              FittedBox(
                                fit: BoxFit.scaleDown,
                                alignment: Alignment.centerLeft,
                                child: Text(
                                  '$unresponded Pending',
                                  style: TextStyle(
                                    color: unresponded > 0 ? const Color(0xFFF59E0B) : Colors.white,
                                    fontSize: 13,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ),
                              const SizedBox(height: 1),
                              Text(
                                unresponded > 0 ? 'Callback needed' : 'All cleared',
                                style: TextStyle(
                                  color: unresponded > 0 ? const Color(0xFFF59E0B) : const Color(0xFF94A3B8),
                                  fontSize: 10,
                                  fontWeight: FontWeight.w500,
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
        ],
      ),
    );
  }

  // ─── Individual Metric Tile ────────────────────────────────────────────────
  Widget _buildMetricTile({
    required double width,
    required Color surfaceColor,
    required Color borderColor,
    required IconData icon,
    required Color iconColor,
    required Color iconBg,
    required String label,
    required String value,
    required String trend,
    required bool isPositiveTrend,
    VoidCallback? onTap,
  }) {
    final tile = Container(
      width: width,
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: surfaceColor,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 28,
            height: 28,
            decoration: BoxDecoration(
              color: iconBg,
              borderRadius: BorderRadius.circular(8),
            ),
            child: Icon(icon, color: iconColor, size: 15),
          ),
          const SizedBox(height: 8),
          Text(
            label,
            style: const TextStyle(
              color: Color(0xFF94A3B8),
              fontSize: 11,
              fontWeight: FontWeight.w500,
            ),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
          const SizedBox(height: 2),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.centerLeft,
            child: Text(
              value,
              style: const TextStyle(
                color: Colors.white,
                fontSize: 18,
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
          const SizedBox(height: 3),
          Text(
            trend,
            style: TextStyle(
              color: isPositiveTrend ? const Color(0xFF22C55E) : const Color(0xFFEF4444),
              fontSize: 9,
              fontWeight: FontWeight.w600,
            ),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
        ],
      ),
    );

    if (onTap != null) {
      return InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: tile,
      );
    }
    return tile;
  }

  // ─── Call Source Breakdown Card ────────────────────────────────────────────
  Widget _buildSourceBreakdownCard({
    required BuildContext context,
    required MobileStatsResponse stats,
    required Color surfaceColor,
    required Color borderColor,
    required Color textSecondary,
  }) {
    final autoSource = stats.bySource['auto_dialer'] ?? stats.bySource['autodialer'];
    final manualSource = stats.bySource['manual'];
    final autoCalls = autoSource?.calls ?? 0;
    final manualCalls = manualSource?.calls ?? 0;
    final total = autoCalls + manualCalls;
    final int autoPct = total > 0 ? ((autoCalls / total) * 100).round() : 0;
    final int manualPct = total > 0 ? (100 - autoPct) : 0;

    final autoAnswered = autoSource?.answered ?? 0;
    final autoTalkTime = AutodialerFormatters.formatDurationCompact(autoSource?.talkTimeSeconds ?? 0);

    final manualAnswered = manualSource?.answered ?? 0;
    final manualTalkTime = AutodialerFormatters.formatDurationCompact(manualSource?.talkTimeSeconds ?? 0);

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: surfaceColor,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Expanded(
                child: Text(
                  'Call Source Breakdown',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                  ),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              const SizedBox(width: 8),
              InkWell(
                onTap: () => Navigator.of(context).pushNamed('/autodialer/report'),
                child: const Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      'View Details',
                      style: TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                    ),
                    Icon(Icons.chevron_right_rounded, color: Color(0xFF94A3B8), size: 14),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),

          // Stacked Horizontal Progress Bar
          ClipRRect(
            borderRadius: BorderRadius.circular(8),
            child: SizedBox(
              height: 8,
              child: total > 0
                  ? Row(
                      children: [
                        if (autoCalls > 0)
                          Expanded(
                            flex: autoPct > 0 ? autoPct : 1,
                            child: Container(color: const Color(0xFF2F80ED)),
                          ),
                        if (manualCalls > 0)
                          Expanded(
                            flex: manualPct > 0 ? manualPct : 1,
                            child: Container(color: const Color(0xFFB55FE6)),
                          ),
                      ],
                    )
                  : Container(color: const Color(0xFF1E293B)),
            ),
          ),
          const SizedBox(height: 16),

          // Legend and Values Row
          Row(
            children: [
              // Auto-Dialer Info
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          width: 8,
                          height: 8,
                          decoration: BoxDecoration(
                            color: const Color(0xFF2F80ED),
                            borderRadius: BorderRadius.circular(2),
                          ),
                        ),
                        const SizedBox(width: 6),
                        Text('Auto-Dialer', style: TextStyle(color: textSecondary, fontSize: 11)),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '$autoCalls calls ($autoPct%)',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'Answered: $autoAnswered ($autoTalkTime)',
                      style: TextStyle(color: textSecondary, fontSize: 11),
                    ),
                  ],
                ),
              ),

              // Manual Dialer Info
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          width: 8,
                          height: 8,
                          decoration: BoxDecoration(
                            color: const Color(0xFFB55FE6),
                            borderRadius: BorderRadius.circular(2),
                          ),
                        ),
                        const SizedBox(width: 6),
                        Text('Manual Dialer', style: TextStyle(color: textSecondary, fontSize: 11)),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '$manualCalls calls ($manualPct%)',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'Answered: $manualAnswered ($manualTalkTime)',
                      style: TextStyle(color: textSecondary, fontSize: 11),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  // ─── Daily Calling Activity Chart Card ─────────────────────────────────────
  Widget _buildDailyActivityCard({
    required List<MobileStatsByDayItem> byDay,
    required Color surfaceColor,
    required Color borderColor,
    required Color textSecondary,
  }) {
    // Determine dynamic max height for Y-axis scaling
    int highest = 0;
    for (final item in byDay) {
      if (item.totalCalls > highest) highest = item.totalCalls;
      if (item.answered > highest) highest = item.answered;
    }
    final double maxVal = highest <= 10 ? 10.0 : ((highest + 9) ~/ 10 * 10).toDouble();
    const chartH = 140.0;

    final yTicks = [
      maxVal.toInt().toString(),
      (maxVal * 0.75).round().toString(),
      (maxVal * 0.5).round().toString(),
      (maxVal * 0.25).round().toString(),
      '0',
    ];

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: surfaceColor,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header Row
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Expanded(
                child: Text(
                  'Daily Calling Activity',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                  ),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: const Color(0xFF141C2E),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: borderColor),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      '${byDay.length} ${byDay.length == 1 ? 'day' : 'days'}',
                      style: const TextStyle(color: Color(0xFFE2E8F0), fontSize: 11, fontWeight: FontWeight.w600),
                    ),
                    const SizedBox(width: 4),
                    const Icon(Icons.keyboard_arrow_down_rounded, size: 14, color: Color(0xFF94A3B8)),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),

          // Legend
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              Container(
                width: 8,
                height: 8,
                decoration: BoxDecoration(
                  color: const Color(0xFF2F80ED),
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
              const SizedBox(width: 4),
              Text('Total Calls', style: TextStyle(color: textSecondary, fontSize: 11)),
              const SizedBox(width: 14),
              Container(
                width: 8,
                height: 8,
                decoration: BoxDecoration(
                  color: const Color(0xFF22C55E),
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
              const SizedBox(width: 4),
              Text('Answered', style: TextStyle(color: textSecondary, fontSize: 11)),
            ],
          ),
          const SizedBox(height: 16),

          // Grouped Bars with Y-axis Gridlines
          SizedBox(
            height: 160,
            child: byDay.isEmpty
                ? Center(
                    child: Text(
                      'No calling activity recorded for this period',
                      style: TextStyle(color: textSecondary, fontSize: 12),
                    ),
                  )
                : Row(
                    children: [
                      // Y-Axis Labels
                      Column(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: yTicks
                            .map((t) => Text(t, style: const TextStyle(color: Color(0xFF64748B), fontSize: 9)))
                            .toList(),
                      ),
                      const SizedBox(width: 8),

                      // Chart Grid + Dynamic Bars
                      Expanded(
                        child: Stack(
                          children: [
                            // Horizontal Gridlines
                            Positioned.fill(
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: List.generate(
                                  5,
                                  (index) => Container(
                                    height: 1,
                                    color: const Color(0xFF1E293B).withValues(alpha: 0.6),
                                  ),
                                ),
                              ),
                            ),
                            // Bars
                            Positioned.fill(
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.end,
                                mainAxisAlignment: MainAxisAlignment.spaceAround,
                                children: byDay.map((item) {
                                  final total = item.totalCalls;
                                  final answered = item.answered;

                                  final totalBarHeight = maxVal > 0 ? (total / maxVal) * chartH : 0.0;
                                  final answeredBarHeight = maxVal > 0 ? (answered / maxVal) * chartH : 0.0;
                                  final barWidth = byDay.length <= 2 ? 18.0 : (byDay.length <= 7 ? 12.0 : 8.0);

                                  return Column(
                                    mainAxisAlignment: MainAxisAlignment.end,
                                    children: [
                                      Row(
                                        crossAxisAlignment: CrossAxisAlignment.end,
                                        children: [
                                          // Total Calls Bar (Blue)
                                          Container(
                                            width: barWidth,
                                            height: totalBarHeight > 0 ? totalBarHeight : 2,
                                            decoration: BoxDecoration(
                                              color: totalBarHeight > 0
                                                  ? const Color(0xFF2F80ED)
                                                  : const Color(0xFF1E293B),
                                              borderRadius: const BorderRadius.vertical(top: Radius.circular(3)),
                                            ),
                                          ),
                                          const SizedBox(width: 3),
                                          // Answered Bar (Green)
                                          Container(
                                            width: barWidth,
                                            height: answeredBarHeight > 0 ? answeredBarHeight : 2,
                                            decoration: BoxDecoration(
                                              color: answeredBarHeight > 0
                                                  ? const Color(0xFF22C55E)
                                                  : const Color(0xFF1E293B),
                                              borderRadius: const BorderRadius.vertical(top: Radius.circular(3)),
                                            ),
                                          ),
                                        ],
                                      ),
                                      const SizedBox(height: 6),
                                      Text(
                                        AutodialerFormatters.formatByDayDate(item.date),
                                        style: const TextStyle(
                                          color: Color(0xFF94A3B8),
                                          fontSize: 9,
                                          fontWeight: FontWeight.w500,
                                        ),
                                      ),
                                    ],
                                  );
                                }).toList(),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
          ),
        ],
      ),
    );
  }

  Widget _buildErrorCard(BuildContext context, WidgetRef ref, Object err) {
    return Container(
      padding: const EdgeInsets.all(AppSpacing.lg),
      decoration: BoxDecoration(
        color: AppColors.errorSoft.withValues(alpha: 0.15),
        borderRadius: BorderRadius.circular(AppRadius.md),
        border: Border.all(color: AppColors.error),
      ),
      child: Row(
        children: [
          const Icon(Icons.error_outline, color: AppColors.error),
          const SizedBox(width: AppSpacing.md),
          Expanded(
            child: Text(
              'Failed to load stats: $err',
              style: AppTypography.bodyMedium(color: AppColors.error),
            ),
          ),
          TextButton(
            onPressed: () => ref.refresh(mobileStatsProvider),
            child: const Text('Retry'),
          ),
        ],
      ),
    );
  }


  Widget _buildCompanyPhoneSetupBanner(BuildContext context, WidgetRef ref, Color borderColor) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: const Color(0xFF0284C7).withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFF0284C7).withValues(alpha: 0.35)),
      ),
      child: Row(
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: const Color(0xFF0284C7).withValues(alpha: 0.2),
              borderRadius: BorderRadius.circular(10),
            ),
            child: const Icon(
              Icons.sim_card_outlined,
              color: Color(0xFF38BDF8),
              size: 20,
            ),
          ),
          const SizedBox(width: 12),
          const Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Set Up Company Phone Number',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                SizedBox(height: 2),
                Text(
                  'Configure your official SIM to automatically categorise all calls',
                  style: TextStyle(
                    color: Color(0xFF94A3B8),
                    fontSize: 11,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          ElevatedButton(
            onPressed: () => CompanyPhoneSetupDialog.show(context),
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFF0284C7),
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              minimumSize: Size.zero,
              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(8),
              ),
              elevation: 0,
            ),
            child: const Text(
              'Set Up',
              style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );
  }
}
