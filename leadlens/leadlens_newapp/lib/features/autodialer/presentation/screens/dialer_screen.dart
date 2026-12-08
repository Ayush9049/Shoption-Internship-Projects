import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../domain/models/autodialer_api_models.dart';
import '../../domain/models/campaign.dart';
import '../../domain/models/lead_item.dart';
import '../../../../core/utils/autodialer_formatters.dart';
import '../../domain/state_machine/dialer_state.dart';
import '../providers/autodialer_providers.dart';
import '../widgets/lead_preview_dialog.dart';

import '../widgets/outcome_bottom_sheet.dart';
import '../widgets/session_action_bottom_sheet.dart';
import '../widgets/session_summary_dialog.dart';

class DialerScreen extends ConsumerStatefulWidget {
  final Campaign campaign;

  const DialerScreen({super.key, required this.campaign});

  @override
  ConsumerState<DialerScreen> createState() => _DialerScreenState();
}

class _DialerScreenState extends ConsumerState<DialerScreen> with WidgetsBindingObserver {
  bool _isOutcomeSheetOpen = false;
  bool _isFinishDialogOpen = false;
  bool _isPreviewDialogOpen = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    WakelockPlus.enable();

    // Initialize dialer controller
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(dialerControllerProvider.notifier).initializeForCampaign(widget.campaign);
      final current = ref.read(dialerControllerProvider);
      if (current is DialerPreviewState && !_isPreviewDialogOpen) {
        _showPreviewDialog(current);
      }
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    WakelockPlus.disable();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final isForeground = state == AppLifecycleState.resumed;
    ref.read(dialerControllerProvider.notifier).handleLifecycleChange(isForeground);
    if (isForeground) {
      final current = ref.read(dialerControllerProvider);
      if (current is DialerPreviewState && !_isPreviewDialogOpen) {
        _showPreviewDialog(current);
      }
    }
  }

  void _showOutcomeBottomSheet(DialerOutcomeAndGapState state) {
    if (_isOutcomeSheetOpen) return;
    _isOutcomeSheetOpen = true;

    showModalBottomSheet(
      context: context,
      isDismissible: false,
      enableDrag: false,
      isScrollControlled: true,
      builder: (_) {
        return OutcomeBottomSheet(
          lead: state.lead,
          callResult: state.callResult,
          gapSecondsRemaining: state.gapSecondsRemaining,
          errorMessage: state.saveErrorMessage,
          onSubmit: ({
            required category,
            subReason,
            disposition,
            notes,
            callbackRequestedAt,
          }) async {
            await ref.read(dialerControllerProvider.notifier).submitOutcome(
                  category: category,
                  subReason: subReason,
                  disposition: disposition,
                  notes: notes,
                  callbackRequestedAt: callbackRequestedAt,
                );
          },
        );
      },
    ).whenComplete(() {
      _isOutcomeSheetOpen = false;
    });
  }

  void _showFinishDialog(DialerFinishedState state) {
    if (_isFinishDialogOpen) return;
    _isFinishDialogOpen = true;

    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (_) {
        return SessionSummaryDialog(
          title: 'Session Ended',
          message: state.message,
          summary: state.summary,
          onDismiss: () {
            Navigator.of(context).pop();
            _isFinishDialogOpen = false;
            Navigator.of(context).pop(); // Back to campaigns
          },
        );
      },
    ).then((_) => _isFinishDialogOpen = false);
  }

  void _showPreviewDialog(DialerPreviewState state) {
    if (_isPreviewDialogOpen) return;
    _isPreviewDialogOpen = true;

    showDialog(
      context: context,
      barrierDismissible: true,
      builder: (_) {
        return LeadPreviewDialog(
          initialLead: state.lead,
          isStateManaged: true,
          onDismiss: () {
            _isPreviewDialogOpen = false;
          },
        );
      },
    ).then((_) => _isPreviewDialogOpen = false);
  }

  void _openPauseSheet(List<String> reasons) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (_) => SessionActionBottomSheet(
        actionType: SessionActionType.pause,
        reasons: reasons,
        onConfirm: (reason, notes) {
          ref.read(dialerControllerProvider.notifier).pauseSession(reason, notes: notes);
        },
      ),
    );
  }

  void _openStopSheet(List<String> reasons) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (_) => SessionActionBottomSheet(
        actionType: SessionActionType.stop,
        reasons: reasons,
        onConfirm: (reason, notes) {
          ref.read(dialerControllerProvider.notifier).stopSession(reason, notes: notes);
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final dialerState = ref.watch(dialerControllerProvider);
    final meAsync = ref.watch(autodialerMeProvider(widget.campaign.id));

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;
    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;

    // React to lead preview, outcome, or finished triggers
    ref.listen<DialerState>(dialerControllerProvider, (prev, next) {
      // 1. Next Lead Preview Pop-up Card
      if (next is DialerPreviewState) {
        if (!_isPreviewDialogOpen) {
          _showPreviewDialog(next);
        }
      } else if (next is! DialerPreviewState && _isPreviewDialogOpen) {
        if (Navigator.of(context).canPop()) {
          Navigator.of(context).pop();
        }
        _isPreviewDialogOpen = false;
      }

      // 2. Call Outcome Bottom Sheet
      if (next is DialerOutcomeAndGapState && !next.outcomeSaved) {
        if (_isPreviewDialogOpen && Navigator.of(context).canPop()) {
          Navigator.of(context).pop();
          _isPreviewDialogOpen = false;
        }
        if (!_isOutcomeSheetOpen) {
          _showOutcomeBottomSheet(next);
        }
      } else if (next is! DialerOutcomeAndGapState && _isOutcomeSheetOpen && next is! DialerPreviewState) {
        if (Navigator.of(context).canPop()) {
          Navigator.of(context).pop();
        }
        _isOutcomeSheetOpen = false;
      }

      // 3. Finished Dialog
      if (next is DialerFinishedState) {
        if (_isPreviewDialogOpen && Navigator.of(context).canPop()) {
          Navigator.of(context).pop();
          _isPreviewDialogOpen = false;
        }
        if (_isOutcomeSheetOpen && Navigator.of(context).canPop()) {
          Navigator.of(context).pop();
          _isOutcomeSheetOpen = false;
        }
        _showFinishDialog(next);
      }
    });

    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(widget.campaign.name, style: AppTypography.h3(color: textPrimary)),
            Text('Auto-Dialer Session', style: AppTypography.caption(color: textSecondary)),
          ],
        ),
      ),
      body: SafeArea(
        child: meAsync.when(
          loading: () => const Center(child: CircularProgressIndicator(color: AppColors.brandPrimary)),
          error: (err, _) => Center(
            child: Text('Failed to load autodialer status: $err', style: AppTypography.bodySmall(color: AppColors.error)),
          ),
          data: (me) {
            return Column(
              children: [
                // ─── Status & State Banner ────────────────────────────────────
                _buildTopStatusBanner(dialerState, isDark, textPrimary, textSecondary),

                // ─── Main Content Area ────────────────────────────────────────
                Expanded(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.all(AppSpacing.lg),
                    child: Center(
                      child: ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 700),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            // Lead Card
                            _buildLeadCard(dialerState, surfaceColor, borderColor, textPrimary, textSecondary),
                            const SizedBox(height: AppSpacing.lg),

                            // Active Phase Indicator
                            _buildActivePhaseCard(dialerState, surfaceColor, borderColor, textPrimary, textSecondary),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),

                // ─── Bottom Controls Bar ──────────────────────────────────────
                _buildBottomControlsBar(dialerState, me, surfaceColor, borderColor, textPrimary),
              ],
            );
          },
        ),
      ),
    );
  }

  Widget _buildTopStatusBanner(
    DialerState state,
    bool isDark,
    Color textPrimary,
    Color textSecondary,
  ) {
    String label = 'Session Ready';
    Color badgeColor = AppColors.brandPrimary;
    IconData icon = Icons.info_outline_rounded;

    if (state is DialerPreviewState) {
      final sec = state.countdownSeconds;
      label = sec != null ? 'Next call in s' : 'Next call ready';
      badgeColor = AppColors.brandPrimary;
      icon = Icons.timer_outlined;
    } else if (state is DialerReadyCountdownState) {
      label = 'Window opens in ${_formatSeconds(state.secondsRemaining)}';
      badgeColor = AppColors.warning;
      icon = Icons.hourglass_top_rounded;
    } else if (state is DialerDialingState) {
      label = 'Dialing customer...';
      badgeColor = AppColors.brandPrimary;
      icon = Icons.phone_forwarded_rounded;
    } else if (state is DialerInCallState) {
      label = 'In Call (${_formatSeconds(state.elapsedSeconds)})';
      badgeColor = AppColors.success;
      icon = Icons.phone_in_talk_rounded;
    } else if (state is DialerOutcomeAndGapState) {
      label = 'Call Ended — Gap (${state.gapSecondsRemaining}s)';
      badgeColor = AppColors.warning;
      icon = Icons.edit_note_rounded;
    } else if (state is DialerPausedState) {
      label = 'Session Paused (${state.reason})';
      badgeColor = AppColors.warning;
      icon = Icons.pause_circle_filled_rounded;
    } else if (state is DialerWaitingRetryLeadsState) {
      label = 'Waiting for retry leads (${state.secondsRemaining}s)';
      badgeColor = AppColors.warning;
      icon = Icons.schedule_rounded;
    }

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.sm),
      color: badgeColor.withValues(alpha: 0.12),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(icon, color: badgeColor, size: 20),
          const SizedBox(width: AppSpacing.sm),
          Text(
            label,
            style: AppTypography.bodySmall(color: badgeColor).copyWith(fontWeight: FontWeight.bold),
          ),
        ],
      ),
    );
  }

  Widget _buildLeadCard(
    DialerState state,
    Color surfaceColor,
    Color borderColor,
    Color textPrimary,
    Color textSecondary,
  ) {
    LeadItem? lead;
    if (state is DialerPreviewState) lead = state.lead;
    if (state is DialerDialingState) lead = state.lead;
    if (state is DialerInCallState) lead = state.lead;
    if (state is DialerOutcomeAndGapState) lead = state.lead;

    if (lead == null) {
      return Container(
        height: 180,
        decoration: BoxDecoration(
          color: surfaceColor,
          borderRadius: BorderRadius.circular(AppRadius.lg),
          border: Border.all(color: borderColor),
        ),
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.person_search_rounded, size: 40, color: AppColors.brandPrimary),
              const SizedBox(height: AppSpacing.sm),
              Text('Fetching next lead...', style: AppTypography.bodySmall(color: textSecondary)),
            ],
          ),
        ),
      );
    }

    final isPreview = state is DialerPreviewState;
    final initials = lead.fullName.isNotEmpty
        ? lead.fullName.trim().split(' ').where((e) => e.isNotEmpty).map((e) => e[0].toUpperCase()).take(2).join()
        : 'L';

    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppRadius.lg),
        side: BorderSide(
          color: isPreview ? AppColors.brandPrimary.withValues(alpha: 0.6) : borderColor,
          width: isPreview ? 1.5 : 1.0,
        ),
      ),
      color: surfaceColor,
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.lg),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Preview Banner badge (when countdown is active)
            if (isPreview) ...[
              Container(
                margin: const EdgeInsets.only(bottom: AppSpacing.md),
                padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: 6),
                decoration: BoxDecoration(
                  color: AppColors.brandPrimary.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(AppRadius.sm),
                  border: Border.all(color: AppColors.brandPrimary.withValues(alpha: 0.25)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.upcoming_rounded, size: 16, color: AppColors.brandPrimary),
                    const SizedBox(width: AppSpacing.xs),
                    Text(
                      'NEXT UP TO CALL (30s PREVIEW)',
                      style: AppTypography.caption(color: AppColors.brandPrimary).copyWith(
                        fontWeight: FontWeight.bold,
                        letterSpacing: 0.5,
                      ),
                    ),
                  ],
                ),
              ),
            ],

            // Top Row: Avatar + Full Name + Company + Attempt Badge
            Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                CircleAvatar(
                  radius: 24,
                  backgroundColor: AppColors.brandPrimary.withValues(alpha: 0.15),
                  child: Text(
                    initials,
                    style: AppTypography.bodyLarge(color: AppColors.brandPrimary).copyWith(fontWeight: FontWeight.bold),
                  ),
                ),
                const SizedBox(width: AppSpacing.md),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        lead.fullName,
                        style: AppTypography.h2(color: textPrimary),
                      ),
                      if (lead.company != null && lead.company!.isNotEmpty) ...[
                        const SizedBox(height: 2),
                        Row(
                          children: [
                            Icon(Icons.business_rounded, size: 14, color: textSecondary),
                            const SizedBox(width: 4),
                            Expanded(
                              child: Text(
                                lead.company!,
                                style: AppTypography.bodySmall(color: textSecondary),
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm, vertical: 4),
                  decoration: BoxDecoration(
                    color: AppColors.brandPrimary.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(AppRadius.pill),
                  ),
                  child: Text(
                    'Attempt #${lead.attemptCount + 1}',
                    style: AppTypography.caption(color: AppColors.brandPrimary).copyWith(fontWeight: FontWeight.bold),
                  ),
                ),
              ],
            ),
            const SizedBox(height: AppSpacing.md),

            // Contact Info Box (Phone, City, Campaign)
            Container(
              padding: const EdgeInsets.all(AppSpacing.md),
              decoration: BoxDecoration(
                color: textSecondary.withValues(alpha: 0.05),
                borderRadius: BorderRadius.circular(AppRadius.md),
              ),
              child: Column(
                children: [
                  Row(
                    children: [
                      const Icon(Icons.phone_rounded, size: 18, color: AppColors.brandPrimary),
                      const SizedBox(width: AppSpacing.sm),
                      SelectableText(
                        lead.phone,
                        style: AppTypography.bodyLarge(color: textPrimary).copyWith(
                          fontWeight: FontWeight.bold,
                          letterSpacing: 0.5,
                        ),
                      ),
                      const Spacer(),
                      if (lead.city != null && lead.city!.isNotEmpty) ...[
                        Icon(Icons.location_on_outlined, size: 16, color: textSecondary),
                        const SizedBox(width: 4),
                        Text(lead.city!, style: AppTypography.caption(color: textSecondary)),
                      ],
                    ],
                  ),
                  if (lead.campaignName != null && lead.campaignName!.isNotEmpty) ...[
                    const SizedBox(height: AppSpacing.xs),
                    Row(
                      children: [
                        Icon(Icons.campaign_outlined, size: 16, color: textSecondary),
                        const SizedBox(width: AppSpacing.sm),
                        Text('Campaign: ', style: AppTypography.caption(color: textSecondary)),
                        Text(
                          lead.campaignName!,
                          style: AppTypography.caption(color: textPrimary).copyWith(fontWeight: FontWeight.w600),
                        ),
                      ],
                    ),
                  ],
                ],
              ),
            ),

            // CRM Stage and Tags Section
            if (lead.stage != null || lead.tags.isNotEmpty) ...[
              const SizedBox(height: AppSpacing.md),
              Wrap(
                spacing: AppSpacing.xs,
                runSpacing: AppSpacing.xs,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  if (lead.stage != null) ...[
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm, vertical: 3),
                      decoration: BoxDecoration(
                        color: lead.stage!.color.withValues(alpha: 0.15),
                        border: Border.all(color: lead.stage!.color),
                        borderRadius: BorderRadius.circular(AppRadius.pill),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            width: 8,
                            height: 8,
                            decoration: BoxDecoration(
                              color: lead.stage!.color,
                              shape: BoxShape.circle,
                            ),
                          ),
                          const SizedBox(width: 6),
                          Text(
                            lead.stage!.name,
                            style: AppTypography.caption(color: lead.stage!.color).copyWith(
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                  ...lead.tags.map((tag) => Container(
                        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm, vertical: 3),
                        decoration: BoxDecoration(
                          color: textSecondary.withValues(alpha: 0.08),
                          borderRadius: BorderRadius.circular(AppRadius.pill),
                        ),
                        child: Text(
                          '#${tag.name}',
                          style: AppTypography.caption(color: textSecondary),
                        ),
                      )),
                ],
              ),
            ],

            // Call History / Previous Outcome Info
            if (lead.attemptCount > 0 || lead.lastCallOutcome != null || lead.disposition != null) ...[
              const Divider(height: AppSpacing.lg),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(Icons.history_rounded, size: 16, color: AppColors.brandPrimary),
                  const SizedBox(width: AppSpacing.xs),
                  Text(
                    'Last Call Outcome: ',
                    style: AppTypography.caption(color: textSecondary).copyWith(fontWeight: FontWeight.bold),
                  ),
                  Expanded(
                    child: Text(
                      [
                        lead.lastCallOutcome ?? lead.disposition ?? 'None',
                        if (lead.displaySubReason != null) '(${lead.displaySubReason})',
                        if (lead.lastCalledAt != null)
                          '• ${AutodialerFormatters.formatTimeOfDay(lead.lastCalledAt!.toLocal())}',
                      ].join(' '),
                      style: AppTypography.caption(color: textPrimary),
                    ),
                  ),
                ],
              ),
              if (lead.dispositionNotes != null && lead.dispositionNotes!.isNotEmpty) ...[
                const SizedBox(height: 2),
                Padding(
                  padding: const EdgeInsets.only(left: 20),
                  child: Text(
                    'Disposition Note: ${lead.dispositionNotes}',
                    style: AppTypography.caption(color: textSecondary),
                  ),
                ),
              ],
            ],

            // Latest Remark (if any)
            if (lead.lastRemark != null && lead.lastRemark!.body.isNotEmpty) ...[
              const Divider(height: AppSpacing.lg),
              Row(
                children: [
                  const Icon(Icons.comment_outlined, size: 16, color: AppColors.warning),
                  const SizedBox(width: AppSpacing.xs),
                  Text(
                    'Latest Remark:',
                    style: AppTypography.caption(color: textSecondary).copyWith(fontWeight: FontWeight.bold),
                  ),
                  if (lead.lastRemark!.authorName != null) ...[
                    const SizedBox(width: 4),
                    Text('(${lead.lastRemark!.authorName})', style: AppTypography.caption(color: textSecondary)),
                  ],
                ],
              ),
              const SizedBox(height: 2),
              Text(
                lead.lastRemark!.body,
                style: AppTypography.bodySmall(color: textPrimary),
              ),
            ],

            // General Lead Notes (if any)
            if (lead.notes != null && lead.notes!.isNotEmpty) ...[
              const Divider(height: AppSpacing.lg),
              Text('Notes:', style: AppTypography.caption(color: textSecondary).copyWith(fontWeight: FontWeight.bold)),
              const SizedBox(height: 2),
              Text(lead.notes!, style: AppTypography.bodySmall(color: textPrimary)),
            ],

            // Custom Columns (CRM Extra Fields)
            if (lead.customColumns.isNotEmpty) ...[
              const Divider(height: AppSpacing.lg),
              Text(
                'Custom Fields:',
                style: AppTypography.caption(color: textSecondary).copyWith(fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: AppSpacing.xs),
              Wrap(
                spacing: AppSpacing.sm,
                runSpacing: AppSpacing.xs,
                children: lead.customColumns.map((col) {
                  return Container(
                    padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm, vertical: 4),
                    decoration: BoxDecoration(
                      color: textSecondary.withValues(alpha: 0.06),
                      borderRadius: BorderRadius.circular(AppRadius.sm),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text('${col.label}: ', style: AppTypography.caption(color: textSecondary)),
                        Text(
                          col.value,
                          style: AppTypography.caption(color: textPrimary).copyWith(fontWeight: FontWeight.w600),
                        ),
                      ],
                    ),
                  );
                }).toList(),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildActivePhaseCard(
    DialerState state,
    Color surfaceColor,
    Color borderColor,
    Color textPrimary,
    Color textSecondary,
  ) {
    if (state is DialerPreviewState) {
      final total = (state.totalCountdownSeconds > 0 ? state.totalCountdownSeconds : 30).toDouble();
      final remaining = (state.countdownSeconds ?? 30).toDouble();
      final progress = (remaining / total).clamp(0.0, 1.0);

      return Container(
        padding: const EdgeInsets.all(AppSpacing.lg),
        decoration: BoxDecoration(
          color: AppColors.brandPrimary.withValues(alpha: 0.08),
          borderRadius: BorderRadius.circular(AppRadius.lg),
          border: Border.all(color: AppColors.brandPrimary.withValues(alpha: 0.3)),
        ),
        child: Column(
          children: [
            if (state.countdownSeconds != null) ...[
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(
                    children: [
                      const Icon(Icons.timer_outlined, color: AppColors.brandPrimary, size: 20),
                      const SizedBox(width: AppSpacing.xs),
                      Text(
                        'Auto-dialing in ${state.countdownSeconds}s',
                        style: AppTypography.bodyMediumEmphasis(color: AppColors.brandPrimary),
                      ),
                    ],
                  ),
                  Text(
                    '${state.countdownSeconds} / ${state.totalCountdownSeconds}s',
                    style: AppTypography.caption(color: textSecondary),
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.sm),
              ClipRRect(
                borderRadius: BorderRadius.circular(AppRadius.pill),
                child: LinearProgressIndicator(
                  value: progress,
                  minHeight: 6,
                  color: AppColors.brandPrimary,
                  backgroundColor: AppColors.brandPrimary.withValues(alpha: 0.2),
                ),
              ),
              const SizedBox(height: AppSpacing.md),
            ],
            SizedBox(
              width: double.infinity,
              height: 48,
              child: ElevatedButton.icon(
                icon: const Icon(Icons.phone_rounded),
                label: const Text('Call Lead Now (Skip Wait)'),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.brandPrimary,
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppRadius.md)),
                ),
                onPressed: () => ref.read(dialerControllerProvider.notifier).triggerManualCall(),
              ),
            ),
          ],
        ),
      );
    }

    if (state is DialerInCallState) {
      return Container(
        padding: const EdgeInsets.all(AppSpacing.xl),
        decoration: BoxDecoration(
          color: AppColors.success.withValues(alpha: 0.08),
          borderRadius: BorderRadius.circular(AppRadius.lg),
          border: Border.all(color: AppColors.success.withValues(alpha: 0.3)),
        ),
        child: Column(
          children: [
            const Icon(Icons.phone_in_talk_rounded, color: AppColors.success, size: 48),
            const SizedBox(height: AppSpacing.md),
            Text(
              'Call in Progress',
              style: AppTypography.h3(color: AppColors.success),
            ),
            const SizedBox(height: AppSpacing.xs),
            Text(
              _formatSeconds(state.elapsedSeconds),
              style: AppTypography.display(color: textPrimary),
            ),
            const SizedBox(height: AppSpacing.sm),
            Text(
              'Duration timer actively recording from OFFHOOK event',
              style: AppTypography.caption(color: textSecondary),
            ),
          ],
        ),
      );
    }

    return const SizedBox.shrink();
  }

  Widget _buildBottomControlsBar(
    DialerState state,
    AutodialerMeResponse me,
    Color surfaceColor,
    Color borderColor,
    Color textPrimary,
  ) {
    final permissions = me.permissions;
    final isIdle = state is DialerIdleState;
    final isPaused = state is DialerPausedState;

    return Container(
      padding: const EdgeInsets.all(AppSpacing.lg),
      decoration: BoxDecoration(
        color: surfaceColor,
        border: Border(top: BorderSide(color: borderColor)),
      ),
      child: Row(
        children: [
          if (isIdle)
            Expanded(
              child: SizedBox(
                height: 50,
                child: ElevatedButton.icon(
                  icon: const Icon(Icons.play_arrow_rounded),
                  label: const Text('Start Auto-Dialing'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.brandPrimary,
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppRadius.md)),
                  ),
                  onPressed: permissions.canStart
                      ? () => ref.read(dialerControllerProvider.notifier).startSession(widget.campaign.id)
                      : null,
                ),
              ),
            )
          else ...[
            if (isPaused)
              Expanded(
                child: SizedBox(
                  height: 48,
                  child: ElevatedButton.icon(
                    icon: const Icon(Icons.play_arrow_rounded),
                    label: const Text('Resume'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.success,
                      foregroundColor: Colors.white,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppRadius.md)),
                    ),
                    onPressed: permissions.canResume
                        ? () => ref.read(dialerControllerProvider.notifier).resumeSession()
                        : null,
                  ),
                ),
              )
            else
              Expanded(
                child: SizedBox(
                  height: 48,
                  child: OutlinedButton.icon(
                    icon: const Icon(Icons.pause_rounded),
                    label: const Text('Pause'),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AppColors.warning,
                      side: const BorderSide(color: AppColors.warning),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppRadius.md)),
                    ),
                    onPressed: permissions.canPause
                        ? () => _openPauseSheet(me.pauseReasons)
                        : null,
                  ),
                ),
              ),
            const SizedBox(width: AppSpacing.md),
            Expanded(
              child: SizedBox(
                height: 48,
                child: ElevatedButton.icon(
                  icon: const Icon(Icons.stop_rounded),
                  label: const Text('Stop Session'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.error,
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppRadius.md)),
                  ),
                  onPressed: permissions.canStop
                      ? () => _openStopSheet(me.stopReasons)
                      : null,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  String _formatSeconds(int seconds) {
    final m = seconds ~/ 60;
    final s = seconds % 60;
    return '${m.toString().padLeft(2, '0')}:${s.toString().padLeft(2, '0')}';
  }
}
