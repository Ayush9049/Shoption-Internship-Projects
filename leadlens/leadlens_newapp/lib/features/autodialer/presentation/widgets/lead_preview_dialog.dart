import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../../core/utils/autodialer_formatters.dart';
import '../../domain/models/lead_item.dart';
import '../../domain/state_machine/dialer_state.dart';
import '../providers/autodialer_providers.dart';

/// Modal pop-up dialog showing the upcoming lead's complete information
/// with a live 30-second countdown before dialing begins.
///
/// Supports two modes:
/// 1. [isStateManaged] = true: Bound to Riverpod [dialerControllerProvider].
/// 2. [isStateManaged] = false: Standalone mode driven by the background Kotlin Extension App intent,
///    running an internal 1-second countdown timer and communicating via [onCallNow], [onPause], [onDismiss].
class LeadPreviewDialog extends ConsumerStatefulWidget {
  final LeadItem initialLead;
  final VoidCallback onDismiss;
  final int initialCountdownSeconds;
  final VoidCallback? onCallNow;
  final VoidCallback? onPause;
  final bool isStateManaged;

  const LeadPreviewDialog({
    super.key,
    required this.initialLead,
    required this.onDismiss,
    this.initialCountdownSeconds = 30,
    this.onCallNow,
    this.onPause,
    this.isStateManaged = false,
  });

  @override
  ConsumerState<LeadPreviewDialog> createState() => _LeadPreviewDialogState();
}

class _LeadPreviewDialogState extends ConsumerState<LeadPreviewDialog> {
  late int _remainingSeconds;
  late int _totalSeconds;
  Timer? _countdownTimer;

  @override
  void initState() {
    super.initState();
    _remainingSeconds = widget.initialCountdownSeconds > 0 ? widget.initialCountdownSeconds : 30;
    _totalSeconds = _remainingSeconds;

    if (!widget.isStateManaged) {
      _countdownTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
        if (!mounted) {
          timer.cancel();
          return;
        }
        if (_remainingSeconds <= 1) {
          timer.cancel();
          setState(() {
            _remainingSeconds = 0;
          });
          if (Navigator.of(context).canPop()) {
            Navigator.of(context).pop();
          }
          widget.onDismiss();
        } else {
          setState(() {
            _remainingSeconds--;
          });
        }
      });
    }
  }

  @override
  void dispose() {
    _countdownTimer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    LeadItem lead = widget.initialLead;
    int countdownSec = _remainingSeconds;
    int totalSec = _totalSeconds;

    if (widget.isStateManaged) {
      final dialerState = ref.watch(dialerControllerProvider);

      // If state moved away from preview (e.g. placing call or paused), close dialog
      if (dialerState is! DialerPreviewState) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted && Navigator.of(context).canPop()) {
            Navigator.of(context).pop();
          }
        });
        return const SizedBox.shrink();
      }

      lead = dialerState.lead;
      countdownSec = dialerState.countdownSeconds ?? 30;
      totalSec = dialerState.totalCountdownSeconds > 0 ? dialerState.totalCountdownSeconds : 30;
    }

    final progress = (countdownSec / (totalSec > 0 ? totalSec : 30)).clamp(0.0, 1.0);

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    final initials = lead.fullName.isNotEmpty
        ? lead.fullName
            .trim()
            .split(' ')
            .where((e) => e.isNotEmpty)
            .map((e) => e[0].toUpperCase())
            .take(2)
            .join()
        : 'L';

    return Dialog(
      backgroundColor: Colors.transparent,
      insetPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 540, maxHeight: 680),
        child: Container(
          decoration: BoxDecoration(
            color: surfaceColor,
            borderRadius: BorderRadius.circular(AppRadius.lg),
            border: Border.all(color: AppColors.brandPrimary.withValues(alpha: 0.5), width: 1.5),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.25),
                blurRadius: 24,
                offset: const Offset(0, 10),
              ),
            ],
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // ─── Header: 30s Countdown Banner & Progress ───────────────
              Container(
                padding: const EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.md, AppSpacing.sm, AppSpacing.md),
                decoration: BoxDecoration(
                  color: AppColors.brandPrimary.withValues(alpha: 0.08),
                  borderRadius: const BorderRadius.vertical(top: Radius.circular(AppRadius.lg)),
                ),
                child: Column(
                  children: [
                    Row(
                      children: [
                        // Animated Countdown Badge
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                          decoration: BoxDecoration(
                            color: AppColors.brandPrimary,
                            borderRadius: BorderRadius.circular(AppRadius.pill),
                            boxShadow: [
                              BoxShadow(
                                color: AppColors.brandPrimary.withValues(alpha: 0.35),
                                blurRadius: 8,
                                offset: const Offset(0, 2),
                              ),
                            ],
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(Icons.timer_rounded, size: 16, color: Colors.white),
                              const SizedBox(width: 6),
                              Text(
                                'CALLING IN ${countdownSec}s',
                                style: AppTypography.caption(color: Colors.white).copyWith(
                                  fontWeight: FontWeight.bold,
                                  letterSpacing: 0.8,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: AppSpacing.sm),
                        // Attempt Badge
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                          decoration: BoxDecoration(
                            color: textSecondary.withValues(alpha: 0.1),
                            borderRadius: BorderRadius.circular(AppRadius.pill),
                          ),
                          child: Text(
                            'Attempt #${lead.attemptCount + 1}',
                            style: AppTypography.caption(color: textSecondary).copyWith(
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                        const Spacer(),
                        // Close / Dismiss Icon
                        IconButton(
                          icon: Icon(Icons.close_rounded, color: textSecondary, size: 20),
                          tooltip: 'Minimize Card',
                          onPressed: () {
                            _countdownTimer?.cancel();
                            if (Navigator.of(context).canPop()) {
                              Navigator.of(context).pop();
                            }
                            widget.onDismiss();
                          },
                        ),
                      ],
                    ),
                    const SizedBox(height: AppSpacing.sm),
                    // Live Countdown Progress Bar
                    ClipRRect(
                      borderRadius: BorderRadius.circular(AppRadius.pill),
                      child: LinearProgressIndicator(
                        value: progress,
                        minHeight: 6,
                        backgroundColor: textSecondary.withValues(alpha: 0.15),
                        valueColor: AlwaysStoppedAnimation<Color>(
                          countdownSec <= 5 ? AppColors.warning : AppColors.brandPrimary,
                        ),
                      ),
                    ),
                  ],
                ),
              ),

              // ─── Scrollable Lead Card Details ─────────────────────────
              Flexible(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.all(AppSpacing.lg),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Lead Header: Avatar + Name + Company
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          CircleAvatar(
                            radius: 26,
                            backgroundColor: AppColors.brandPrimary.withValues(alpha: 0.15),
                            child: Text(
                              initials,
                              style: AppTypography.h3(color: AppColors.brandPrimary).copyWith(
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ),
                          const SizedBox(width: AppSpacing.md),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  lead.fullName,
                                  style: AppTypography.h2(color: textPrimary).copyWith(fontSize: 20),
                                ),
                                if (lead.company != null && lead.company!.isNotEmpty) ...[
                                  const SizedBox(height: 3),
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
                        ],
                      ),
                      const SizedBox(height: AppSpacing.md),

                      // Contact Info Highlight Box (Phone & City)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: 12),
                        decoration: BoxDecoration(
                          color: AppColors.brandPrimary.withValues(alpha: 0.06),
                          borderRadius: BorderRadius.circular(AppRadius.md),
                          border: Border.all(color: AppColors.brandPrimary.withValues(alpha: 0.15)),
                        ),
                        child: Row(
                          children: [
                            const Icon(Icons.phone_in_talk_rounded, size: 20, color: AppColors.brandPrimary),
                            const SizedBox(width: AppSpacing.sm),
                            Expanded(
                              child: SelectableText(
                                lead.phone,
                                style: AppTypography.h3(color: textPrimary).copyWith(
                                  letterSpacing: 0.5,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ),
                            IconButton(
                              icon: const Icon(Icons.copy_rounded, size: 16),
                              tooltip: 'Copy Number',
                              color: textSecondary,
                              padding: EdgeInsets.zero,
                              constraints: const BoxConstraints(),
                              visualDensity: VisualDensity.compact,
                              onPressed: () {
                                Clipboard.setData(ClipboardData(text: lead.phone));
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(
                                    content: Text('Phone number copied'),
                                    duration: Duration(seconds: 2),
                                  ),
                                );
                              },
                            ),
                            if (lead.city != null && lead.city!.isNotEmpty) ...[
                              const SizedBox(width: 8),
                              Icon(Icons.location_on_outlined, size: 16, color: textSecondary),
                              const SizedBox(width: 3),
                              Flexible(
                                child: Text(
                                  lead.city!,
                                  style: AppTypography.caption(color: textSecondary),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),

                      // Campaign Name
                      if (lead.campaignName != null && lead.campaignName!.isNotEmpty) ...[
                        const SizedBox(height: AppSpacing.sm),
                        Row(
                          children: [
                            Icon(Icons.campaign_outlined, size: 16, color: textSecondary),
                            const SizedBox(width: 6),
                            Text('Campaign: ', style: AppTypography.caption(color: textSecondary)),
                            Text(
                              lead.campaignName!,
                              style: AppTypography.caption(color: textPrimary).copyWith(fontWeight: FontWeight.w600),
                            ),
                          ],
                        ),
                      ],

                      // Stage & Tags
                      if (lead.stage != null || lead.tags.isNotEmpty) ...[
                        const SizedBox(height: AppSpacing.md),
                        Wrap(
                          spacing: AppSpacing.xs,
                          runSpacing: AppSpacing.xs,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: [
                            if (lead.stage != null) ...[
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm, vertical: 4),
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
                                  padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm, vertical: 4),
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

                      // Call History & Previous Outcome
                      if (lead.attemptCount > 0 || lead.lastCallOutcome != null || lead.disposition != null) ...[
                        const Divider(height: AppSpacing.lg),
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Icon(Icons.history_rounded, size: 16, color: AppColors.brandPrimary),
                            const SizedBox(width: AppSpacing.xs),
                            Text(
                              'Previous Outcome: ',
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

                      // Latest Remark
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
                              Text('(${lead.lastRemark!.authorName})',
                                  style: AppTypography.caption(color: textSecondary)),
                            ],
                          ],
                        ),
                        const SizedBox(height: 2),
                        Text(
                          lead.lastRemark!.body,
                          style: AppTypography.bodySmall(color: textPrimary),
                        ),
                      ],

                      // General Notes
                      if (lead.notes != null && lead.notes!.isNotEmpty) ...[
                        const Divider(height: AppSpacing.lg),
                        Text('Notes:',
                            style: AppTypography.caption(color: textSecondary).copyWith(fontWeight: FontWeight.bold)),
                        const SizedBox(height: 2),
                        Text(lead.notes!, style: AppTypography.bodySmall(color: textPrimary)),
                      ],

                      // Custom CRM Columns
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
                                    style:
                                        AppTypography.caption(color: textPrimary).copyWith(fontWeight: FontWeight.w600),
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
              ),

              // ─── Bottom Actions: Call Now & Pause Session ─────────────
              Container(
                padding: const EdgeInsets.all(AppSpacing.md),
                decoration: BoxDecoration(
                  color: surfaceColor,
                  border: Border(top: BorderSide(color: borderColor)),
                  borderRadius: const BorderRadius.vertical(bottom: Radius.circular(AppRadius.lg)),
                ),
                child: Row(
                  children: [
                    // Pause Session Button
                    Expanded(
                      flex: 2,
                      child: OutlinedButton.icon(
                        icon: const Icon(Icons.pause_circle_outline_rounded, size: 18),
                        label: const Text('Pause'),
                        style: OutlinedButton.styleFrom(
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          foregroundColor: AppColors.warning,
                          side: const BorderSide(color: AppColors.warning),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(AppRadius.md),
                          ),
                        ),
                        onPressed: () {
                          _countdownTimer?.cancel();
                          if (Navigator.of(context).canPop()) {
                            Navigator.of(context).pop();
                          }
                          widget.onDismiss();
                          if (widget.onPause != null) {
                            widget.onPause!();
                          } else {
                            ref
                                .read(dialerControllerProvider.notifier)
                                .pauseSession('Paused during lead preview');
                          }
                        },
                      ),
                    ),
                    const SizedBox(width: AppSpacing.md),
                    // Call Now (Skip 30s Wait) Button
                    Expanded(
                      flex: 3,
                      child: ElevatedButton.icon(
                        icon: const Icon(Icons.call_rounded, size: 20, color: Colors.white),
                        label: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Text(
                            'Call Now (${countdownSec}s)',
                            style: AppTypography.bodyMediumEmphasis(color: Colors.white).copyWith(
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ),
                        style: ElevatedButton.styleFrom(
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          backgroundColor: AppColors.brandPrimary,
                          foregroundColor: Colors.white,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(AppRadius.md),
                          ),
                          elevation: 2,
                        ),
                        onPressed: () {
                          _countdownTimer?.cancel();
                          if (Navigator.of(context).canPop()) {
                            Navigator.of(context).pop();
                          }
                          widget.onDismiss();
                          if (widget.onCallNow != null) {
                            widget.onCallNow!();
                          } else {
                            ref.read(dialerControllerProvider.notifier).triggerManualCall();
                          }
                        },
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
