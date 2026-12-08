import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/errors/app_error.dart';
import '../../../../core/network/network_info.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../../core/utils/ist_date_time_formatter.dart';
import '../../domain/models/crm_stage_models.dart';
import '../providers/lead_providers.dart';

/// Bottom sheet displaying a lead's remarks timeline with an inline composer.
class LeadRemarksBottomSheet extends ConsumerStatefulWidget {
  final int leadId;
  final String leadName;
  final ValueChanged<LeadRemarkBrief>? onRemarkAdded;

  const LeadRemarksBottomSheet({
    super.key,
    required this.leadId,
    required this.leadName,
    this.onRemarkAdded,
  });

  static Future<void> show(
    BuildContext context, {
    required int leadId,
    required String leadName,
    ValueChanged<LeadRemarkBrief>? onRemarkAdded,
  }) {
    return showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => LeadRemarksBottomSheet(
        leadId: leadId,
        leadName: leadName,
        onRemarkAdded: onRemarkAdded,
      ),
    );
  }

  @override
  ConsumerState<LeadRemarksBottomSheet> createState() => _LeadRemarksBottomSheetState();
}

class _LeadRemarksBottomSheetState extends ConsumerState<LeadRemarksBottomSheet> {
  final TextEditingController _textController = TextEditingController();
  List<TimelineItem> _timelineItems = [];
  bool _isLoading = true;
  bool _isSubmitting = false;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    _loadRemarks();
  }

  @override
  void dispose() {
    _textController.dispose();
    super.dispose();
  }

  Future<void> _loadRemarks() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final repo = ref.read(leadRepositoryProvider);
      final items = await repo.getTimeline(leadId: widget.leadId);
      final remarksOnly = items.where((it) => it.type == TimelineItemType.remark).toList();
      if (mounted) {
        setState(() {
          _timelineItems = remarksOnly;
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isLoading = false;
          _errorMessage = e is AppError ? e.message : 'Failed to load remarks.';
        });
      }
    }
  }

  Future<void> _submitRemark() async {
    final text = _textController.text.trim();
    if (text.isEmpty || text.length > 2000 || _isSubmitting) return;

    setState(() {
      _isSubmitting = true;
      _errorMessage = null;
    });

    try {
      final repo = ref.read(leadRepositoryProvider);
      final remark = await repo.addRemark(leadId: widget.leadId, body: text);

      _textController.clear();

      // Add to local timeline
      final newItem = TimelineItem(
        type: TimelineItemType.remark,
        id: DateTime.now().millisecondsSinceEpoch,
        body: remark.body,
        authorName: remark.authorName ?? 'You',
        createdAt: remark.createdAt ?? DateTime.now(),
      );

      setState(() {
        _timelineItems.insert(0, newItem);
        _isSubmitting = false;
      });

      widget.onRemarkAdded?.call(remark);
    } catch (e) {
      if (mounted) {
        String msg = 'Failed to submit remark.';
        if (e is BackendApiError) {
          if (e.code == 'RATE_LIMITED') {
            msg = 'You are adding remarks too quickly. Please wait a moment.';
          } else {
            msg = e.message;
          }
        } else if (e is AppError) {
          msg = e.message;
        }

        setState(() {
          _isSubmitting = false;
          _errorMessage = msg;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surfaceColor = isDark ? const Color(0xFF101726) : AppColors.lightSurface;
    final cardColor = isDark ? const Color(0xFF141C2E) : const Color(0xFFF1F5F9);
    final borderColor = isDark ? const Color(0xFF1E293B) : AppColors.lightBorder;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    final isOnline = ref.watch(isOnlineProvider).valueOrNull ?? true;

    final textLength = _textController.text.trim().length;
    final canSubmit = textLength >= 1 && textLength <= 2000 && !_isSubmitting && isOnline;

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: Container(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.of(context).size.height * 0.85,
        ),
        decoration: BoxDecoration(
          color: surfaceColor,
          borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
          border: Border.all(color: borderColor),
        ),
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Drag handle
            Center(
              child: Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: textSecondary.withValues(alpha: 0.3),
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
            const SizedBox(height: 14),

            // Header Row
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Remarks',
                        style: AppTypography.h3(color: textPrimary).copyWith(fontWeight: FontWeight.w700),
                      ),
                      Text(
                        widget.leadName,
                        style: AppTypography.caption(color: textSecondary),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.close_rounded, size: 20),
                  onPressed: () => Navigator.of(context).pop(),
                ),
              ],
            ),
            const SizedBox(height: 10),

            // Offline banner if offline
            if (!isOnline) ...[
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(
                  color: AppColors.warning.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: AppColors.warning.withValues(alpha: 0.3)),
                ),
                child: const Text(
                  'Offline — Showing cached remarks. Adding remarks is disabled.',
                  style: TextStyle(fontSize: 12, color: AppColors.warning, fontWeight: FontWeight.w600),
                ),
              ),
              const SizedBox(height: 10),
            ],

            // Error alert
            if (_errorMessage != null) ...[
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(
                  color: AppColors.error.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: AppColors.error.withValues(alpha: 0.3)),
                ),
                child: Text(
                  _errorMessage!,
                  style: const TextStyle(fontSize: 12, color: AppColors.error, fontWeight: FontWeight.w600),
                ),
              ),
              const SizedBox(height: 10),
            ],

            // Remarks List
            Expanded(
              child: _isLoading
                  ? const Center(child: CircularProgressIndicator(strokeWidth: 2))
                  : _timelineItems.isEmpty
                      ? Center(
                          child: Text(
                            'No remarks yet for this lead.',
                            style: TextStyle(color: textSecondary, fontSize: 14),
                          ),
                        )
                      : ListView.separated(
                          itemCount: _timelineItems.length,
                          separatorBuilder: (context, index) => const SizedBox(height: 10),
                          itemBuilder: (context, index) {
                            final item = _timelineItems[index];
                            final timeStr = IstDateTimeFormatter.format(item.createdAt);

                            return Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: cardColor,
                                borderRadius: BorderRadius.circular(10),
                                border: Border.all(color: borderColor),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text(
                                        item.authorName ?? 'User',
                                        style: TextStyle(
                                          color: textPrimary,
                                          fontWeight: FontWeight.w700,
                                          fontSize: 13,
                                        ),
                                      ),
                                      Text(
                                        timeStr,
                                        style: TextStyle(color: textSecondary, fontSize: 11),
                                      ),
                                    ],
                                  ),
                                  if (item.stageAtTime != null) ...[
                                    const SizedBox(height: 2),
                                    Text(
                                      'Stage: ${item.stageAtTime}',
                                      style: TextStyle(color: AppColors.brandPrimary, fontSize: 11, fontWeight: FontWeight.w600),
                                    ),
                                  ],
                                  const SizedBox(height: 6),
                                  Text(
                                    item.body ?? '',
                                    style: TextStyle(color: textPrimary, fontSize: 14),
                                  ),
                                ],
                              ),
                            );
                          },
                        ),
            ),

            const SizedBox(height: 10),
            Divider(height: 1, color: borderColor),
            const SizedBox(height: 10),

            // Inline composer
            Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      TextField(
                        controller: _textController,
                        enabled: isOnline && !_isSubmitting,
                        minLines: 1,
                        maxLines: 4,
                        maxLength: 2000,
                        onChanged: (_) => setState(() {}),
                        style: TextStyle(color: textPrimary, fontSize: 14),
                        decoration: InputDecoration(
                          hintText: isOnline ? 'Type a remark (1-2000 chars)...' : 'Remarks disabled while offline',
                          hintStyle: TextStyle(color: textSecondary, fontSize: 13),
                          counterText: '$textLength / 2,000',
                          counterStyle: TextStyle(
                            fontSize: 10,
                            color: textLength > 2000 ? AppColors.error : textSecondary,
                          ),
                          filled: true,
                          fillColor: isDark ? const Color(0xFF0F1725) : Colors.white,
                          contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: BorderSide(color: borderColor),
                          ),
                          enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: BorderSide(color: borderColor),
                          ),
                          focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: const BorderSide(color: AppColors.brandPrimary),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                Padding(
                  padding: const EdgeInsets.only(bottom: 20),
                  child: IconButton(
                    onPressed: canSubmit ? _submitRemark : null,
                    style: IconButton.styleFrom(
                      backgroundColor: canSubmit ? AppColors.brandPrimary : textSecondary.withValues(alpha: 0.15),
                      foregroundColor: Colors.white,
                      disabledBackgroundColor: textSecondary.withValues(alpha: 0.1),
                      disabledForegroundColor: textSecondary,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                      padding: const EdgeInsets.all(12),
                    ),
                    icon: _isSubmitting
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                          )
                        : const Icon(Icons.send_rounded, size: 20),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
