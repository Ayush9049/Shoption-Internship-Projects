import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/errors/app_error.dart';
import '../../../../core/network/network_info.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../../core/utils/ist_date_time_formatter.dart';
import '../../domain/models/crm_stage_models.dart';
import '../../domain/models/lead_item.dart';
import '../providers/lead_providers.dart';
import '../providers/autodialer_providers.dart';
import '../widgets/add_tag_bottom_sheet.dart';
import '../widgets/change_stage_bottom_sheet.dart';
import '../widgets/manual_call_outcome_bottom_sheet.dart';

/// Screen 2: Lead Details Screen
///
/// Features:
/// - Header: Name, Phone, Call action button
/// - Stage: Current stage chip, "Change" dropdown, stage locking note, behavior workflows
/// - Tags: Chips with remove 'x', "+ Add tag" with debounce and server limit enforcement
/// - Remarks & Activity: Inline composer (1-2000 chars) + Unified timeline (remarks & stage changes)
/// - Custom Columns in card style
/// - Offline banner and mutation disablement
class LeadDetailsScreen extends ConsumerStatefulWidget {
  final LeadItem initialLead;
  final ValueChanged<LeadItem>? onLeadUpdated;

  const LeadDetailsScreen({
    super.key,
    required this.initialLead,
    this.onLeadUpdated,
  });

  @override
  ConsumerState<LeadDetailsScreen> createState() => _LeadDetailsScreenState();
}

class _LeadDetailsScreenState extends ConsumerState<LeadDetailsScreen> {
  late LeadItem _lead;
  bool _isLoadingDetail = true;
  bool _canChangeStage = true;
  String? _stageLockedReason;
  List<TimelineItem> _timeline = [];

  // Remark composer state
  final TextEditingController _remarkController = TextEditingController();
  bool _isSendingRemark = false;
  String? _remarkError;

  @override
  void initState() {
    super.initState();
    _lead = widget.initialLead;
    _canChangeStage = widget.initialLead.canChangeStage;
    _stageLockedReason = widget.initialLead.stageLockedReason;
    _loadFullDetail();
  }

  @override
  void dispose() {
    _remarkController.dispose();
    super.dispose();
  }

  Future<void> _loadFullDetail() async {
    setState(() => _isLoadingDetail = true);
    try {
      final repo = ref.read(leadRepositoryProvider);
      final detailFuture = repo.getLeadDetail(leadId: _lead.id);
      final timelineFuture = repo.getTimeline(leadId: _lead.id);

      final detail = await detailFuture;
      List<TimelineItem> timeline = detail.timelinePreview;
      try {
        final fetchedTimeline = await timelineFuture;
        if (fetchedTimeline.isNotEmpty || timeline.isEmpty) {
          timeline = fetchedTimeline;
        }
      } catch (_) {}

      final fullLead = LeadItem.fromJson(detail.rawLead);

      if (mounted) {
        setState(() {
          _lead = fullLead;
          _canChangeStage = detail.canChangeStage;
          _stageLockedReason = detail.stageLockedReason;
          _timeline = timeline;
          _isLoadingDetail = false;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() => _isLoadingDetail = false);
      }
    }
  }

  Future<void> _removeTag(LeadTag tag) async {
    final isOnline = ref.read(isOnlineProvider).valueOrNull ?? true;
    if (!isOnline) return;

    try {
      final repo = ref.read(leadRepositoryProvider);
      await repo.detachTag(leadId: _lead.id, tagId: tag.id);

      final updatedTags = _lead.tags.where((t) => t.id != tag.id).toList();
      final updated = _lead.copyWith(tags: updatedTags);
      setState(() => _lead = updated);
      widget.onLeadUpdated?.call(updated);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(e is AppError ? e.message : 'Failed to remove tag'),
            backgroundColor: AppColors.error,
          ),
        );
      }
    }
  }

  Future<void> _submitRemark() async {
    final text = _remarkController.text.trim();
    if (text.isEmpty || text.length > 2000 || _isSendingRemark) return;

    final isOnline = ref.read(isOnlineProvider).valueOrNull ?? true;
    if (!isOnline) return;

    setState(() {
      _isSendingRemark = true;
      _remarkError = null;
    });

    try {
      final repo = ref.read(leadRepositoryProvider);
      final remark = await repo.addRemark(leadId: _lead.id, body: text);

      _remarkController.clear();

      final newTimelineItem = TimelineItem(
        type: TimelineItemType.remark,
        id: DateTime.now().millisecondsSinceEpoch,
        body: remark.body,
        authorName: remark.authorName ?? 'You',
        createdAt: remark.createdAt ?? DateTime.now(),
        stageAtTime: _lead.stage?.name,
      );

      final updatedLead = _lead.copyWith(
        remarksCount: _lead.remarksCount + 1,
        lastRemark: remark,
      );

      setState(() {
        _lead = updatedLead;
        _timeline.insert(0, newTimelineItem);
        _isSendingRemark = false;
      });

      widget.onLeadUpdated?.call(updatedLead);
    } catch (e) {
      if (mounted) {
        String msg = 'Failed to send remark.';
        if (e is BackendApiError && e.code == 'RATE_LIMITED') {
          msg = 'Rate limited: You are posting remarks too quickly.';
        } else if (e is AppError) {
          msg = e.message;
        }

        setState(() {
          _isSendingRemark = false;
          _remarkError = msg;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final elevatedColor = isDark ? AppColors.darkElevatedSurface : AppColors.lightElevatedSurface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    final isOnline = ref.watch(isOnlineProvider).valueOrNull ?? true;

    final textLen = _remarkController.text.trim().length;
    final canSendRemark = textLen >= 1 && textLen <= 2000 && !_isSendingRemark && isOnline;

    return Scaffold(
      backgroundColor: isDark ? AppColors.darkBackground : AppColors.lightBackground,
      appBar: AppBar(
        title: Text(
          'Lead Details',
          style: AppTypography.h3(color: textPrimary).copyWith(fontWeight: FontWeight.w700),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh_rounded),
            tooltip: 'Refresh',
            onPressed: _loadFullDetail,
          ),
        ],
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // ─── Offline Banner ───
              if (!isOnline) ...[
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(
                    color: AppColors.warning.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: AppColors.warning.withValues(alpha: 0.3)),
                  ),
                  child: const Text(
                    'Offline — Showing cached data. Stage, tags and remarks changes are disabled.',
                    style: TextStyle(fontSize: 12, color: AppColors.warning, fontWeight: FontWeight.w600),
                  ),
                ),
                const SizedBox(height: 12),
              ],

              // ─── Header: Name, Phone & Call Action ───
              Card(
                elevation: 0,
                color: surfaceColor,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(AppRadius.lg),
                  side: BorderSide(color: borderColor),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              _lead.fullName,
                              style: AppTypography.h2(color: textPrimary).copyWith(fontSize: 20, fontWeight: FontWeight.w700),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              _lead.company ?? _lead.city ?? 'Unknown Company',
                              style: TextStyle(color: textSecondary, fontSize: 14),
                            ),
                            const SizedBox(height: 6),
                            Row(
                              children: [
                                const Icon(Icons.phone_rounded, size: 14, color: AppColors.brandPrimary),
                                const SizedBox(width: 4),
                                Text(
                                  _lead.phone,
                                  style: TextStyle(color: textPrimary, fontWeight: FontWeight.w600, fontSize: 14),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      // Call button
                      InkWell(
                        onTap: () async {
                          final messenger = ScaffoldMessenger.of(context);
                          // 1. Copy to clipboard
                          await Clipboard.setData(ClipboardData(text: _lead.phone));

                          // 2. Open device dialer via Intent.ACTION_DIAL (zero permissions required)
                          try {
                            final dialer = ref.read(nativeDialerProvider);
                            await dialer.openDialer(_lead.phone);
                            messenger.showSnackBar(
                              SnackBar(
                                content: Text('Copied ${_lead.phone} to clipboard & opening dialer'),
                                duration: const Duration(seconds: 2),
                                backgroundColor: AppColors.brandPrimary,
                              ),
                            );
                          } catch (_) {
                            messenger.showSnackBar(
                              SnackBar(
                                content: Text('Phone number copied to clipboard: ${_lead.phone}'),
                                duration: const Duration(seconds: 2),
                              ),
                            );
                          }

                          // 3. Prompt call outcome bottom sheet
                          if (!mounted || !context.mounted) return;
                          final stages = (_lead.campaignId != null
                              ? ref.read(campaignLeadsProvider(_lead.campaignId!)).stages.valueOrNull?.items
                              : null) ?? [];
                          await ManualCallOutcomeBottomSheet.show(
                            context,
                            lead: _lead,
                            campaignId: _lead.campaignId ?? 0,
                            stages: stages,
                            onCallLogged: (updated) {
                              setState(() {
                                _lead = updated;
                              });
                              widget.onLeadUpdated?.call(updated);
                              _loadFullDetail();
                            },
                          );
                        },
                        borderRadius: BorderRadius.circular(30),
                        child: Container(
                          width: 48,
                          height: 48,
                          decoration: BoxDecoration(
                            color: AppColors.brandPrimary.withValues(alpha: 0.12),
                            shape: BoxShape.circle,
                            border: Border.all(color: AppColors.brandPrimary.withValues(alpha: 0.3)),
                          ),
                          child: const Icon(Icons.call, color: AppColors.brandPrimary, size: 22),
                        ),
                      ),
                    ],
                  ),
                ),
              ),

              const SizedBox(height: 14),

              // ─── Stage Section ───
              Card(
                elevation: 0,
                color: surfaceColor,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(AppRadius.lg),
                  side: BorderSide(color: borderColor),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'LEAD STAGE',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 0.8,
                              color: textSecondary,
                            ),
                          ),
                          // Change button
                          OutlinedButton.icon(
                            onPressed: (!_canChangeStage || !isOnline)
                                ? null
                                : () {
                                    ChangeStageBottomSheet.show(
                                      context,
                                      lead: _lead,
                                      canChangeStage: _canChangeStage,
                                      stageLockedReason: _stageLockedReason,
                                      onStageChanged: (updated) {
                                        setState(() => _lead = updated);
                                        widget.onLeadUpdated?.call(updated);
                                        _loadFullDetail();
                                      },
                                    );
                                  },
                            icon: const Icon(Icons.swap_horiz_rounded, size: 16),
                            label: const Text('Change'),
                            style: OutlinedButton.styleFrom(
                              foregroundColor: AppColors.brandPrimary,
                              side: BorderSide(color: AppColors.brandPrimary.withValues(alpha: 0.4)),
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                              minimumSize: const Size(0, 32),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),

                      // Current Stage Badge
                      if (_lead.stage != null) ...[
                        Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                              decoration: BoxDecoration(
                                color: _lead.stage!.color.withValues(alpha: 0.12),
                                borderRadius: BorderRadius.circular(AppRadius.pill),
                                border: Border.all(color: _lead.stage!.color.withValues(alpha: 0.4)),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Container(
                                    width: 8,
                                    height: 8,
                                    decoration: BoxDecoration(
                                      color: _lead.stage!.color,
                                      shape: BoxShape.circle,
                                    ),
                                  ),
                                  const SizedBox(width: 6),
                                  Text(
                                    _lead.stage!.name,
                                    style: TextStyle(
                                      color: _lead.stage!.color,
                                      fontWeight: FontWeight.w700,
                                      fontSize: 13,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            if (_lead.dialerBlocked) ...[
                              const SizedBox(width: 8),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                decoration: BoxDecoration(
                                  color: AppColors.error.withValues(alpha: 0.12),
                                  borderRadius: BorderRadius.circular(AppRadius.pill),
                                  border: Border.all(color: AppColors.error.withValues(alpha: 0.3)),
                                ),
                                child: const Text(
                                  'Blocked from auto-dial',
                                  style: TextStyle(color: AppColors.error, fontSize: 11, fontWeight: FontWeight.w700),
                                ),
                              ),
                            ],
                          ],
                        ),
                      ] else ...[
                        Text('No stage set', style: TextStyle(color: textSecondary, fontSize: 13)),
                      ],

                      // Locked reason warning if not changeable
                      if (!_canChangeStage) ...[
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            const Icon(Icons.lock_rounded, size: 14, color: AppColors.warning),
                            const SizedBox(width: 6),
                            Expanded(
                              child: Text(
                                _stageLockedReason ?? 'Only a manager can change this stage.',
                                style: const TextStyle(color: AppColors.warning, fontSize: 12, fontWeight: FontWeight.w600),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ],
                  ),
                ),
              ),

              const SizedBox(height: 14),

              // ─── Tags Section ───
              Card(
                elevation: 0,
                color: surfaceColor,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(AppRadius.lg),
                  side: BorderSide(color: borderColor),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'TAGS (${_lead.tags.length}/10)',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 0.8,
                              color: textSecondary,
                            ),
                          ),
                          TextButton.icon(
                            onPressed: (!isOnline || _lead.tags.length >= 10)
                                ? null
                                : () {
                                    AddTagBottomSheet.show(
                                      context,
                                      lead: _lead,
                                      allowUserCreatedTags: false,
                                      onTagsUpdated: (newTags) {
                                        final updated = _lead.copyWith(tags: newTags);
                                        setState(() => _lead = updated);
                                        widget.onLeadUpdated?.call(updated);
                                      },
                                    );
                                  },
                            icon: const Icon(Icons.add_rounded, size: 16),
                            label: const Text('Assign Tag'),
                            style: TextButton.styleFrom(
                              foregroundColor: AppColors.brandPrimary,
                              padding: EdgeInsets.zero,
                              minimumSize: const Size(0, 32),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),

                      if (_lead.tags.isEmpty)
                        Text(
                          'No tags attached to this lead.',
                          style: TextStyle(color: textSecondary, fontSize: 13),
                        )
                      else
                        Wrap(
                          spacing: 8,
                          runSpacing: 6,
                          children: [
                            for (final tag in _lead.tags)
                              Container(
                                padding: const EdgeInsets.only(left: 8, right: 4, top: 4, bottom: 4),
                                decoration: BoxDecoration(
                                  color: tag.color.withValues(alpha: 0.12),
                                  borderRadius: BorderRadius.circular(AppRadius.pill),
                                  border: Border.all(color: tag.color.withValues(alpha: 0.3)),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Text(
                                      tag.name,
                                      style: TextStyle(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w600,
                                        color: tag.color,
                                      ),
                                    ),
                                    const SizedBox(width: 4),
                                    InkWell(
                                      onTap: isOnline ? () => _removeTag(tag) : null,
                                      borderRadius: BorderRadius.circular(10),
                                      child: Padding(
                                        padding: const EdgeInsets.all(2.0),
                                        child: Icon(Icons.close_rounded, size: 14, color: tag.color),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                          ],
                        ),
                    ],
                  ),
                ),
              ),

              const SizedBox(height: 14),

              // ─── Custom Columns Section ───
              if (_lead.customColumns.isNotEmpty) ...[
                Card(
                  elevation: 0,
                  color: surfaceColor,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(AppRadius.lg),
                    side: BorderSide(color: borderColor),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'DETAILS & ATTRIBUTES',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 0.8,
                            color: textSecondary,
                          ),
                        ),
                        const SizedBox(height: 10),
                        Wrap(
                          spacing: 16,
                          runSpacing: 10,
                          children: [
                            for (final col in _lead.customColumns)
                              SizedBox(
                                width: 140,
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(col.label, style: TextStyle(fontSize: 11, color: textSecondary)),
                                    const SizedBox(height: 2),
                                    Text(
                                      col.value,
                                      style: TextStyle(fontSize: 13, color: textPrimary, fontWeight: FontWeight.w700),
                                      maxLines: 2,
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                  ],
                                ),
                              ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 14),
              ],

              // ─── Remarks Composer & Unified Activity Timeline ───
              Card(
                elevation: 0,
                color: surfaceColor,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(AppRadius.lg),
                  side: BorderSide(color: borderColor),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'ACTIVITY & REMARKS (${_lead.remarksCount})',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          letterSpacing: 0.8,
                          color: textSecondary,
                        ),
                      ),
                      const SizedBox(height: 12),

                      // Remark composer
                      if (_remarkError != null) ...[
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                          decoration: BoxDecoration(
                            color: AppColors.error.withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(8),
                            border: Border.all(color: AppColors.error.withValues(alpha: 0.3)),
                          ),
                          child: Text(_remarkError!, style: const TextStyle(fontSize: 12, color: AppColors.error, fontWeight: FontWeight.w600)),
                        ),
                        const SizedBox(height: 8),
                      ],

                      Row(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Expanded(
                            child: TextField(
                              controller: _remarkController,
                              enabled: isOnline && !_isSendingRemark,
                              minLines: 1,
                              maxLines: 4,
                              maxLength: 2000,
                              onChanged: (_) => setState(() {}),
                              style: TextStyle(color: textPrimary, fontSize: 14),
                              decoration: InputDecoration(
                                hintText: isOnline ? 'Add a remark (1-2000 chars)...' : 'Remarks disabled while offline',
                                hintStyle: TextStyle(color: textSecondary, fontSize: 13),
                                counterText: '$textLen / 2,000',
                                counterStyle: TextStyle(fontSize: 10, color: textLen > 2000 ? AppColors.error : textSecondary),
                                filled: true,
                                fillColor: isDark ? const Color(0xFF0F1725) : Colors.white,
                                contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                                border: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: BorderSide(color: borderColor)),
                                enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: BorderSide(color: borderColor)),
                                focusedBorder: const OutlineInputBorder(borderRadius: BorderRadius.all(Radius.circular(10)), borderSide: BorderSide(color: AppColors.brandPrimary)),
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Padding(
                            padding: const EdgeInsets.only(bottom: 20),
                            child: IconButton(
                              onPressed: canSendRemark ? _submitRemark : null,
                              style: IconButton.styleFrom(
                                backgroundColor: canSendRemark ? AppColors.brandPrimary : textSecondary.withValues(alpha: 0.15),
                                foregroundColor: Colors.white,
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                              ),
                              icon: _isSendingRemark
                                  ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                                  : const Icon(Icons.send_rounded, size: 20),
                            ),
                          ),
                        ],
                      ),

                      const SizedBox(height: 12),
                      Divider(height: 1, color: borderColor),
                      const SizedBox(height: 12),

                      // Timeline list
                      if (_isLoadingDetail)
                        const Center(child: Padding(padding: EdgeInsets.all(20), child: CircularProgressIndicator(strokeWidth: 2)))
                      else if (_timeline.isEmpty)
                        Padding(
                          padding: const EdgeInsets.symmetric(vertical: 20),
                          child: Center(
                            child: Text(
                              'No activity recorded yet for this lead.',
                              style: TextStyle(color: textSecondary, fontSize: 13),
                            ),
                          ),
                        )
                      else
                        ListView.separated(
                          shrinkWrap: true,
                          physics: const NeverScrollableScrollPhysics(),
                          itemCount: _timeline.length,
                          separatorBuilder: (context, index) => const SizedBox(height: 10),
                          itemBuilder: (context, index) {
                            final item = _timeline[index];
                            final isStageChange = item.type == TimelineItemType.stageChange;
                            final timeStr = IstDateTimeFormatter.format(item.createdAt ?? item.changedAt);

                            return Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: elevatedColor,
                                borderRadius: BorderRadius.circular(10),
                                border: Border.all(color: borderColor),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Row(
                                        children: [
                                          Icon(
                                            isStageChange ? Icons.swap_horiz_rounded : Icons.chat_bubble_outline_rounded,
                                            size: 15,
                                            color: isStageChange ? AppColors.chartPurple : AppColors.brandPrimary,
                                          ),
                                          const SizedBox(width: 6),
                                          Text(
                                            isStageChange ? 'Stage Transition' : (item.authorName ?? 'You'),
                                            style: TextStyle(
                                              color: textPrimary,
                                              fontSize: 13,
                                              fontWeight: FontWeight.w700,
                                            ),
                                          ),
                                        ],
                                      ),
                                      Text(
                                        timeStr,
                                        style: TextStyle(color: textSecondary, fontSize: 11),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  if (isStageChange) ...[
                                    Text(
                                      item.displayStageChangeText,
                                      style: TextStyle(color: textPrimary, fontSize: 13, fontWeight: FontWeight.w600),
                                    ),
                                    if (item.body != null && item.body!.trim().isNotEmpty) ...[
                                      const SizedBox(height: 4),
                                      Text(
                                        item.body!.trim(),
                                        style: TextStyle(color: textSecondary, fontSize: 13, fontStyle: FontStyle.italic),
                                      ),
                                    ],
                                    if (item.followupAt != null) ...[
                                      const SizedBox(height: 4),
                                      Row(
                                        children: [
                                          const Icon(Icons.alarm_rounded, size: 12, color: AppColors.chartPurple),
                                          const SizedBox(width: 4),
                                          Text(
                                            'Follow-up: ${IstDateTimeFormatter.format(item.followupAt)}',
                                            style: const TextStyle(fontSize: 12, color: AppColors.chartPurple, fontWeight: FontWeight.w600),
                                          ),
                                        ],
                                      ),
                                    ],
                                  ] else ...[
                                    Text(
                                      item.body ?? '',
                                      style: TextStyle(color: textPrimary, fontSize: 13),
                                    ),
                                  ],
                                ],
                              ),
                            );
                          },
                        ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
