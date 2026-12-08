import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../domain/models/crm_stage_models.dart';
import '../../domain/models/lead_item.dart';
import 'change_stage_bottom_sheet.dart';
import '../../../profile/domain/services/employee_directory_service.dart';

/// LeadLens Enterprise — Redesigned Lead Card Widget
///
/// Follows the Leads Management layout from the provided screenshot:
/// - Lead Name & Company / Subtitle
/// - Phone Number with call icon
/// - Stage chip with server-defined color
/// - Tag chips (up to 3 tags with +n)
/// - Up to 3 visible custom columns in a row with expandable chevron
/// - Campaign Name & "Remarks (n)" button
/// - Full-width "View Details" button
/// - Call action button
/// - "Blocked from auto-dial" indicator when dialer_blocked is true
class LeadCard extends StatefulWidget {
  final LeadItem lead;
  final VoidCallback? onTapDetails;
  final VoidCallback? onTapRemarks;
  final VoidCallback? onTapCall;
  final ValueChanged<LeadItem>? onStageChanged;

  const LeadCard({
    super.key,
    required this.lead,
    this.onTapDetails,
    this.onTapRemarks,
    this.onTapCall,
    this.onStageChanged,
  });

  @override
  State<LeadCard> createState() => _LeadCardState();
}

class _LeadCardState extends State<LeadCard> {
  bool _isExpanded = false;

  Future<void> _openWhatsApp(String phone) async {
    final cleaned = phone.replaceAll(RegExp(r'[^\d+]'), '');
    final number = cleaned.startsWith('+') ? cleaned.substring(1) : cleaned;
    final uri = Uri.parse('https://wa.me/$number');
    if (!await launchUrl(uri, mode: LaunchMode.externalApplication)) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('WhatsApp not installed or could not open')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final lead = widget.lead;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;
    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;
    final elevatedColor = isDark ? AppColors.darkElevatedSurface : AppColors.lightElevatedSurface;

    final isCrmCard = lead.stage != null ||
        lead.customColumns.isNotEmpty ||
        lead.tags.isNotEmpty ||
        lead.remarksCount > 0;

    if (!isCrmCard) {
      return Card(
        elevation: 0,
        margin: const EdgeInsets.only(bottom: AppSpacing.md),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppRadius.lg),
          side: BorderSide(color: borderColor),
        ),
        color: surfaceColor,
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.md),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // ─── Header: Name, Phone & Status Badge ───────────────────────
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          lead.fullName,
                          style: AppTypography.bodyLarge(color: textPrimary).copyWith(
                            fontWeight: FontWeight.w700,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                        const SizedBox(height: 2),
                        Row(
                          children: [
                            const Icon(
                              Icons.phone_rounded,
                              size: 14,
                              color: AppColors.brandPrimary,
                            ),
                            const SizedBox(width: AppSpacing.xs),
                            Expanded(
                              child: Text(
                                lead.phone,
                                style: AppTypography.bodySmall(color: textSecondary).copyWith(
                                  fontWeight: FontWeight.w500,
                                ),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: AppSpacing.sm),
                  _buildStatusBadge(lead.displayStatus, _resolveStatusColor(lead.status)),
                ],
              ),

              const SizedBox(height: AppSpacing.sm),
              const Divider(height: 1),
              const SizedBox(height: AppSpacing.sm),

              // ─── Badges Row ───────────────────────────────────────────────
              Wrap(
                spacing: AppSpacing.xs,
                runSpacing: AppSpacing.xs,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  if (EmployeeDirectoryService.isColleague(lead.phone))
                    _buildTagPill(
                      icon: Icons.business_rounded,
                      label: 'Same Company Colleague',
                      bgColor: AppColors.chartPurple.withValues(alpha: 0.15),
                      textColor: AppColors.chartPurple,
                      borderColor: AppColors.chartPurple.withValues(alpha: 0.35),
                    ),
                  if (lead.isCalledBack)
                    _buildTagPill(
                      icon: Icons.phone_callback_rounded,
                      label: 'Called Back',
                      bgColor: AppColors.success.withValues(alpha: 0.12),
                      textColor: AppColors.success,
                      borderColor: AppColors.success.withValues(alpha: 0.30),
                    ),
                  if (lead.isMissed && !lead.isCalledBack)
                    _buildTagPill(
                      icon: Icons.phone_missed_rounded,
                      label: 'Missed Call',
                      bgColor: AppColors.error.withValues(alpha: 0.12),
                      textColor: AppColors.error,
                      borderColor: AppColors.error.withValues(alpha: 0.30),
                    ),
                  if (lead.city != null && lead.city!.trim().isNotEmpty)
                    _buildTagPill(
                      icon: Icons.location_on_outlined,
                      label: lead.city!,
                      bgColor: isDark
                          ? AppColors.darkElevatedSurface
                          : AppColors.lightElevatedSurface,
                      textColor: textSecondary,
                      borderColor: borderColor,
                    ),
                  _buildTagPill(
                    icon: Icons.replay_rounded,
                    label: 'Attempt ${lead.attemptCount}',
                    bgColor: AppColors.brandPrimary.withValues(alpha: 0.10),
                    textColor: AppColors.brandPrimary,
                    borderColor: AppColors.brandPrimary.withValues(alpha: 0.25),
                  ),
                  if (lead.displaySubReason != null)
                    _buildTagPill(
                      icon: Icons.error_outline_rounded,
                      label: lead.displaySubReason!,
                      bgColor: AppColors.warning.withValues(alpha: 0.12),
                      textColor: AppColors.warning,
                      borderColor: AppColors.warning.withValues(alpha: 0.30),
                    ),
                  if (lead.displayRetryTime != null)
                    _buildTagPill(
                      icon: Icons.alarm_rounded,
                      label: lead.displayRetryTime!,
                      bgColor: AppColors.chartPurple.withValues(alpha: 0.12),
                      textColor: AppColors.chartPurple,
                      borderColor: AppColors.chartPurple.withValues(alpha: 0.30),
                    ),
                ],
              ),

              // ─── Notes (if available) ─────────────────────────────────────
              if (lead.notes != null && lead.notes!.trim().isNotEmpty) ...[
                const SizedBox(height: AppSpacing.xs),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(
                    horizontal: AppSpacing.sm,
                    vertical: AppSpacing.xs,
                  ),
                  decoration: BoxDecoration(
                    color: isDark
                        ? AppColors.darkInputBackground
                        : AppColors.lightInputBackground,
                    borderRadius: BorderRadius.circular(AppRadius.sm),
                  ),
                  child: Text(
                    'Note: ${lead.notes!}',
                    style: AppTypography.small(color: textSecondary).copyWith(
                      fontStyle: FontStyle.italic,
                    ),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ],
              // ─── Simple Card Actions ─────────────────────────────────────
              const SizedBox(height: AppSpacing.sm),
              if (lead.isMissed && !lead.isCalledBack) ...[
                SizedBox(
                  width: double.infinity,
                  height: 40,
                  child: ElevatedButton.icon(
                    onPressed: widget.onTapCall,
                    icon: const Icon(Icons.phone_callback_rounded, size: 16),
                    label: const Text('Call Back', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.success,
                      foregroundColor: Colors.white,
                      elevation: 0,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                    ),
                  ),
                ),
                const SizedBox(height: 6),
              ],
              if (widget.onTapDetails != null)
                SizedBox(
                  width: double.infinity,
                  height: 40,
                  child: OutlinedButton(
                    onPressed: widget.onTapDetails,
                    style: OutlinedButton.styleFrom(
                      foregroundColor: textPrimary,
                      side: BorderSide(color: borderColor),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                    ),
                    child: const Text('View Details', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
                  ),
                ),
            ],
          ),
        ),
      );
    }

    final visibleColumns = lead.customColumns;
    final firstThreeColumns = visibleColumns.take(3).toList();
    final remainingColumns = visibleColumns.skip(3).toList();

    return Card(
      elevation: 0,
      margin: const EdgeInsets.only(bottom: AppSpacing.md),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppRadius.lg),
        side: BorderSide(color: borderColor),
      ),
      color: surfaceColor,
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.md),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // ─── Header: Name & Stage Chip ───────────────────────────
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        lead.fullName,
                        style: AppTypography.h3(color: textPrimary).copyWith(
                          fontWeight: FontWeight.w700,
                          fontSize: 18,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: 2),
                      Text(
                        lead.company ?? 'Unknown Company',
                        style: AppTypography.bodySmall(color: textSecondary).copyWith(
                          fontSize: 14,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ),
                ),
                // Server-defined Stage Chip or Fallback Status Badge
                if (lead.stage != null) ...[
                  const SizedBox(width: AppSpacing.sm),
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.center,
                    children: [
                      _buildStageChip(lead.stage!, isDark),
                      IconButton(
                        icon: Icon(Icons.more_vert_rounded, size: 18, color: textSecondary),
                        constraints: const BoxConstraints(minWidth: 28, minHeight: 28),
                        padding: EdgeInsets.zero,
                        tooltip: 'Change Stage',
                        onPressed: () {
                          ChangeStageBottomSheet.show(
                            context,
                            lead: widget.lead,
                            onStageChanged: (updated) => widget.onStageChanged?.call(updated),
                          );
                        },
                      ),
                    ],
                  ),
                ] else ...[
                  const SizedBox(width: AppSpacing.sm),
                  _buildStatusBadge(lead.displayStatus, _resolveStatusColor(lead.status)),
                ],
              ],
            ),

            const SizedBox(height: 8),

            // ─── Phone Number & Dialer Blocked Label ───────────────────
            Row(
              children: [
                InkWell(
                  onTap: widget.onTapCall,
                  onLongPress: () {
                    Clipboard.setData(ClipboardData(text: lead.phone));
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('Copied ${lead.phone} to clipboard')),
                    );
                  },
                  borderRadius: BorderRadius.circular(6),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 2, horizontal: 2),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(
                          Icons.phone_outlined,
                          size: 16,
                          color: AppColors.brandPrimary,
                        ),
                        const SizedBox(width: 6),
                        Text(
                          lead.phone,
                          style: TextStyle(
                            color: textPrimary,
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                if (lead.dialerBlocked) ...[
                  const SizedBox(width: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                    decoration: BoxDecoration(
                      color: AppColors.error.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(4),
                      border: Border.all(color: AppColors.error.withValues(alpha: 0.3)),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.block_rounded, size: 10, color: AppColors.error),
                        const SizedBox(width: 3),
                        Text(
                          'Blocked from auto-dial',
                          style: TextStyle(
                            color: AppColors.error,
                            fontSize: 10,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ],
            ),

            const SizedBox(height: 8),

            // ─── Badges Row (City, Attempt Count, Sub-Reason, Retry Countdown) ───
            Wrap(
              spacing: 6,
              runSpacing: 4,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                if (lead.isCalledBack)
                  _buildTagPill(
                    icon: Icons.phone_callback_rounded,
                    label: 'Called Back',
                    bgColor: AppColors.success.withValues(alpha: 0.12),
                    textColor: AppColors.success,
                    borderColor: AppColors.success.withValues(alpha: 0.30),
                  ),
                if (lead.isMissed && !lead.isCalledBack)
                  _buildTagPill(
                    icon: Icons.phone_missed_rounded,
                    label: 'Missed Call',
                    bgColor: AppColors.error.withValues(alpha: 0.12),
                    textColor: AppColors.error,
                    borderColor: AppColors.error.withValues(alpha: 0.30),
                  ),
                if (lead.city != null && lead.city!.trim().isNotEmpty)
                  _buildTagPill(
                    icon: Icons.location_on_outlined,
                    label: lead.city!,
                    bgColor: isDark ? AppColors.darkElevatedSurface : AppColors.lightElevatedSurface,
                    textColor: textSecondary,
                    borderColor: borderColor,
                  ),
                _buildTagPill(
                  icon: Icons.replay_rounded,
                  label: 'Attempt ${lead.attemptCount}',
                  bgColor: AppColors.brandPrimary.withValues(alpha: 0.10),
                  textColor: AppColors.brandPrimary,
                  borderColor: AppColors.brandPrimary.withValues(alpha: 0.25),
                ),
                if (lead.displaySubReason != null)
                  _buildTagPill(
                    icon: Icons.error_outline_rounded,
                    label: lead.displaySubReason!,
                    bgColor: AppColors.warning.withValues(alpha: 0.12),
                    textColor: AppColors.warning,
                    borderColor: AppColors.warning.withValues(alpha: 0.30),
                  ),
                if (lead.displayRetryTime != null)
                  _buildTagPill(
                    icon: Icons.alarm_rounded,
                    label: lead.displayRetryTime!,
                    bgColor: AppColors.chartPurple.withValues(alpha: 0.12),
                    textColor: AppColors.chartPurple,
                    borderColor: AppColors.chartPurple.withValues(alpha: 0.30),
                  ),
              ],
            ),

            // ─── Notes (if available) ─────────────────────────────────────
            if (lead.notes != null && lead.notes!.trim().isNotEmpty) ...[
              const SizedBox(height: 6),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(
                  horizontal: AppSpacing.sm,
                  vertical: AppSpacing.xs,
                ),
                decoration: BoxDecoration(
                  color: isDark ? AppColors.darkInputBackground : AppColors.lightInputBackground,
                  borderRadius: BorderRadius.circular(AppRadius.sm),
                ),
                child: Text(
                  'Note: ${lead.notes!}',
                  style: AppTypography.small(color: textSecondary).copyWith(
                    fontStyle: FontStyle.italic,
                  ),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],

            // ─── Tags Row (Up to 3 tags + '+n') ───────────────────────
            if (lead.tags.isNotEmpty) ...[
              const SizedBox(height: 8),
              Wrap(
                spacing: 6,
                runSpacing: 4,
                children: [
                  for (final tag in lead.tags.take(3))
                    _buildTagChip(tag, isDark),
                  if (lead.tags.length > 3)
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                      decoration: BoxDecoration(
                        color: elevatedColor,
                        borderRadius: BorderRadius.circular(AppRadius.pill),
                        border: Border.all(color: borderColor),
                      ),
                      child: Text(
                        '+${lead.tags.length - 3}',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: textSecondary,
                        ),
                      ),
                    ),
                ],
              ),
            ],

            const SizedBox(height: 12),
            Divider(height: 1, color: borderColor),
            const SizedBox(height: 10),

            // ─── Custom Columns Row (up to 3 in a row + expand arrow) ─
            if (firstThreeColumns.isNotEmpty) ...[
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  for (int i = 0; i < firstThreeColumns.length; i++) ...[
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            firstThreeColumns[i].label,
                            style: TextStyle(
                              fontSize: 11,
                              color: textSecondary,
                              fontWeight: FontWeight.w500,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          const SizedBox(height: 2),
                          Text(
                            firstThreeColumns[i].value,
                            style: TextStyle(
                              fontSize: 13,
                              color: textPrimary,
                              fontWeight: FontWeight.w700,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
                      ),
                    ),
                  ],
                  // Expand arrow if more columns exist
                  if (remainingColumns.isNotEmpty)
                    InkWell(
                      onTap: () {
                        setState(() {
                          _isExpanded = !_isExpanded;
                        });
                      },
                      borderRadius: BorderRadius.circular(20),
                      child: Padding(
                        padding: const EdgeInsets.all(4.0),
                        child: Icon(
                          _isExpanded ? Icons.keyboard_arrow_up : Icons.keyboard_arrow_down,
                          size: 22,
                          color: textSecondary,
                        ),
                      ),
                    ),
                ],
              ),
            ],

            // Remaining custom columns when expanded
            if (_isExpanded && remainingColumns.isNotEmpty) ...[
              const SizedBox(height: 8),
              Wrap(
                spacing: 16,
                runSpacing: 8,
                children: [
                  for (final col in remainingColumns)
                    SizedBox(
                      width: 100,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            col.label,
                            style: TextStyle(fontSize: 11, color: textSecondary, fontWeight: FontWeight.w500),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          const SizedBox(height: 2),
                          Text(
                            col.value,
                            style: TextStyle(fontSize: 13, color: textPrimary, fontWeight: FontWeight.w700),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
                      ),
                    ),
                ],
              ),
            ],

            const SizedBox(height: 10),

            // ─── Campaign Info & Remarks Button ────────────────────────
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Campaign Name',
                        style: TextStyle(fontSize: 11, color: textSecondary, fontWeight: FontWeight.w500),
                      ),
                      const SizedBox(height: 1),
                      Text(
                        lead.campaignName ?? 'General Pool',
                        style: TextStyle(fontSize: 13, color: textPrimary, fontWeight: FontWeight.w700),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ),
                ),
                // Remarks (n) outline button
                OutlinedButton.icon(
                  onPressed: widget.onTapRemarks,
                  icon: const Icon(Icons.chat_bubble_outline_rounded, size: 14),
                  label: Text(
                    lead.remarksCount > 0 ? 'Remarks (${lead.remarksCount})' : 'Remarks',
                    style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                  ),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppColors.brandPrimary,
                    side: BorderSide(color: AppColors.brandPrimary.withValues(alpha: 0.5)),
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                    minimumSize: const Size(0, 32),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                  ),
                ),
              ],
            ),

            const SizedBox(height: 12),

            // ─── Call Back Button for Missed Calls ─────────────────────
            if (lead.isMissed && !lead.isCalledBack && widget.onTapCall != null) ...[
              SizedBox(
                width: double.infinity,
                height: 44,
                child: ElevatedButton.icon(
                  onPressed: widget.onTapCall,
                  icon: const Icon(Icons.phone_callback_rounded, size: 18),
                  label: const Text(
                    'Call Back',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.success,
                    foregroundColor: Colors.white,
                    elevation: 0,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                ),
              ),
              const SizedBox(height: 8),
            ],

            // ─── Full-width "View Details" Button ──────────────────────
            SizedBox(
              width: double.infinity,
              height: 44,
              child: ElevatedButton(
                onPressed: widget.onTapDetails,
                style: ElevatedButton.styleFrom(
                  backgroundColor: isDark ? const Color(0xFF1E293B) : const Color(0xFF0F172A),
                  foregroundColor: Colors.white,
                  elevation: 0,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                ),
                child: const Text(
                  'View Details',
                  style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                ),
              ),
            ),

            // ─── Bottom Actions Row (Call + WhatsApp) ──────────────────
            if (widget.onTapCall != null) ...[
              const SizedBox(height: 10),
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  InkWell(
                    onTap: widget.onTapCall,
                    borderRadius: BorderRadius.circular(30),
                    child: Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(
                        color: elevatedColor,
                        shape: BoxShape.circle,
                        border: Border.all(color: borderColor),
                      ),
                      child: const Icon(
                        Icons.call,
                        size: 20,
                        color: AppColors.brandPrimary,
                      ),
                    ),
                  ),
                  const SizedBox(width: 16),
                  InkWell(
                    onTap: () => _openWhatsApp(lead.phone),
                    borderRadius: BorderRadius.circular(30),
                    child: Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(
                        color: const Color(0xFF25D366).withValues(alpha: 0.12),
                        shape: BoxShape.circle,
                        border: Border.all(color: const Color(0xFF25D366).withValues(alpha: 0.4)),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.all(10),
                        child: Image.asset(
                          'assets/images/whatsapp.png',
                          fit: BoxFit.contain,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildStageChip(LeadStageBrief stage, bool isDark) {
    return ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 140),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(
          color: stage.color.withValues(alpha: 0.12),
          borderRadius: BorderRadius.circular(AppRadius.pill),
          border: Border.all(color: stage.color.withValues(alpha: 0.4)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 7,
              height: 7,
              decoration: BoxDecoration(
                color: stage.color,
                shape: BoxShape.circle,
              ),
            ),
            const SizedBox(width: 5),
            Flexible(
              child: Text(
                stage.name,
                style: TextStyle(
                  color: stage.color,
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTagChip(LeadTag tag, bool isDark) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: tag.color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(AppRadius.pill),
        border: Border.all(color: tag.color.withValues(alpha: 0.3)),
      ),
      child: Text(
        tag.name,
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w600,
          color: tag.color,
        ),
      ),
    );
  }

  Widget _buildStatusBadge(String status, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.sm,
        vertical: AppSpacing.xs,
      ),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(AppRadius.pill),
        border: Border.all(
          color: color.withValues(alpha: 0.35),
        ),
      ),
      child: Text(
        status,
        style: AppTypography.caption(color: color).copyWith(
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }

  Color _resolveStatusColor(String status) {
    switch (status.toLowerCase().trim()) {
      case 'assigned':
        return AppColors.info;
      case 'retry_pending':
        return AppColors.warning;
      case 'missed':
        return AppColors.error;
      case 'call_done':
        return AppColors.success;
      case 'failed':
        return AppColors.error;
      default:
        return AppColors.darkTextSecondary;
    }
  }

  Widget _buildTagPill({
    required IconData icon,
    required String label,
    required Color bgColor,
    required Color textColor,
    required Color borderColor,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: 6,
        vertical: 3,
      ),
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: BorderRadius.circular(AppRadius.pill),
        border: Border.all(color: borderColor),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            icon,
            size: 13,
            color: textColor,
          ),
          const SizedBox(width: 4),
          Text(
            label,
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w600,
              color: textColor,
            ),
          ),
        ],
      ),
    );
  }
}
