import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/errors/app_error.dart';
import '../../../../core/network/network_info.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../../core/utils/ist_date_time_formatter.dart';
import '../../domain/models/crm_stage_models.dart';
import '../../domain/models/lead_item.dart';
import '../providers/lead_providers.dart';

/// Modal bottom sheet allowing an agent to transition a lead's stage,
/// enforcing behavior flows (followup picker, required remark, DNC confirmation, stage locking).
class ChangeStageBottomSheet extends ConsumerStatefulWidget {
  final LeadItem lead;
  final bool canChangeStage;
  final String? stageLockedReason;
  final List<LeadStage>? stages;
  final ValueChanged<LeadItem> onStageChanged;

  const ChangeStageBottomSheet({
    super.key,
    required this.lead,
    this.canChangeStage = true,
    this.stageLockedReason,
    this.stages,
    required this.onStageChanged,
  });

  static Future<void> show(
    BuildContext context, {
    required LeadItem lead,
    bool canChangeStage = true,
    String? stageLockedReason,
    List<LeadStage>? stages,
    required ValueChanged<LeadItem> onStageChanged,
  }) {
    return showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => ChangeStageBottomSheet(
        lead: lead,
        canChangeStage: canChangeStage,
        stageLockedReason: stageLockedReason,
        stages: stages,
        onStageChanged: onStageChanged,
      ),
    );
  }

  @override
  ConsumerState<ChangeStageBottomSheet> createState() => _ChangeStageBottomSheetState();
}

class _ChangeStageBottomSheetState extends ConsumerState<ChangeStageBottomSheet> {
  LeadStage? _selectedStage;
  final TextEditingController _remarkController = TextEditingController();
  DateTime? _followupDateTime;
  bool _isSaving = false;
  String? _inlineError;

  @override
  void dispose() {
    _remarkController.dispose();
    super.dispose();
  }

  Future<void> _pickFollowupDateTime() async {
    final now = DateTime.now();
    final pickedDate = await showDatePicker(
      context: context,
      initialDate: now.add(const Duration(hours: 1)),
      firstDate: now,
      lastDate: now.add(const Duration(days: 365)),
      helpText: 'Select Follow-up Date (Future Only)',
    );

    if (pickedDate == null) return;
    if (!mounted) return;

    final pickedTime = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(now.add(const Duration(hours: 1))),
      helpText: 'Select Follow-up Time',
    );

    if (pickedTime == null) return;
    if (!mounted) return;

    final combined = DateTime(
      pickedDate.year,
      pickedDate.month,
      pickedDate.day,
      pickedTime.hour,
      pickedTime.minute,
    );

    if (combined.isBefore(DateTime.now())) {
      setState(() {
        _inlineError = 'Follow-up time must be in the future.';
      });
      return;
    }

    setState(() {
      _followupDateTime = combined;
      _inlineError = null;
    });
  }

  Future<void> _submitStageChange() async {
    final stage = _selectedStage;
    if (stage == null) {
      setState(() => _inlineError = 'Please select a new stage.');
      return;
    }

    if (stage.id == widget.lead.stage?.id) {
      Navigator.of(context).pop();
      return;
    }

    final remarkText = _remarkController.text.trim();

    // Client-side behavior validation
    if (stage.requiresRemark && remarkText.isEmpty) {
      setState(() => _inlineError = 'A remark is required when changing to "${stage.name}".');
      return;
    }

    if (stage.behavior == StageBehavior.followup) {
      if (_followupDateTime == null) {
        setState(() => _inlineError = 'Please pick a future follow-up date and time.');
        return;
      }
      if (_followupDateTime!.isBefore(DateTime.now())) {
        setState(() => _inlineError = 'Follow-up time must be in the future.');
        return;
      }
    }

    setState(() {
      _isSaving = true;
      _inlineError = null;
    });

    try {
      final repo = ref.read(leadRepositoryProvider);
      final updatedLead = await repo.updateLeadStage(
        leadId: widget.lead.id,
        stageId: stage.id,
        remark: remarkText.isNotEmpty ? remarkText : null,
        followupAt: _followupDateTime,
      );

      if (mounted) {
        widget.onStageChanged(updatedLead);
        Navigator.of(context).pop();
      }
    } catch (e) {
      if (mounted) {
        String msg = 'Failed to update stage.';
        if (e is BackendApiError) {
          switch (e.code) {
            case 'REMARK_REQUIRED':
              msg = 'A remark is required when changing to this stage.';
              break;
            case 'FOLLOWUP_REQUIRED':
              msg = 'Please choose a future date and time for follow-up.';
              break;
            case 'FOLLOWUP_IN_PAST':
              msg = 'Follow-up time must be in the future.';
              break;
            case 'STAGE_ARCHIVED':
              msg = 'This stage has been archived by the administrator.';
              break;
            case 'STAGE_LOCKED':
              msg = widget.stageLockedReason ?? 'This lead stage is locked. Only a manager can change it.';
              break;
            case 'PERMISSION_DENIED':
              msg = 'You do not have permission to change this lead\'s stage.';
              break;
            case 'NOT_FOUND':
              msg = 'Lead or stage not found.';
              break;
            default:
              msg = e.message;
          }
        } else if (e is AppError) {
          msg = e.message;
        }

        setState(() {
          _isSaving = false;
          _inlineError = msg;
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
    final campaignId = widget.lead.campaignId ?? 0;
    final stagesAsync = ref.watch(campaignLeadsProvider(campaignId)).stages;

    final isLocked = !widget.canChangeStage || !isOnline;

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: Container(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.of(context).size.height * 0.90,
        ),
        decoration: BoxDecoration(
          color: surfaceColor,
          borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
          border: Border.all(color: borderColor),
        ),
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
        child: SingleChildScrollView(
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

              // Title Row
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Change Lead Stage',
                        style: AppTypography.h3(color: textPrimary).copyWith(fontWeight: FontWeight.w700),
                      ),
                      Text(
                        widget.lead.fullName,
                        style: AppTypography.caption(color: textSecondary),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ),
                  IconButton(
                    icon: const Icon(Icons.close_rounded, size: 20),
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                ],
              ),
              const SizedBox(height: 10),

              // Offline banner
              if (!isOnline) ...[
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                  decoration: BoxDecoration(
                    color: AppColors.warning.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: AppColors.warning.withValues(alpha: 0.3)),
                  ),
                  child: const Text(
                    'Offline — Showing cached data. Stage changes are disabled.',
                    style: TextStyle(fontSize: 12, color: AppColors.warning, fontWeight: FontWeight.w600),
                  ),
                ),
                const SizedBox(height: 10),
              ],

              // Locked reason banner
              if (!widget.canChangeStage) ...[
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                  decoration: BoxDecoration(
                    color: AppColors.warning.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: AppColors.warning.withValues(alpha: 0.3)),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.lock_outline_rounded, size: 16, color: AppColors.warning),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          widget.stageLockedReason ?? 'Only a manager can change this stage.',
                          style: const TextStyle(fontSize: 12, color: AppColors.warning, fontWeight: FontWeight.w600),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 10),
              ],

              // Inline error banner
              if (_inlineError != null) ...[
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                  decoration: BoxDecoration(
                    color: AppColors.error.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: AppColors.error.withValues(alpha: 0.3)),
                  ),
                  child: Text(
                    _inlineError!,
                    style: const TextStyle(fontSize: 12, color: AppColors.error, fontWeight: FontWeight.w600),
                  ),
                ),
                const SizedBox(height: 10),
              ],

              // Active Stages List
              if (widget.stages != null) ...[
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'SELECT STAGE',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.8,
                        color: textSecondary,
                      ),
                    ),
                    const SizedBox(height: 8),
                    for (final stage in widget.stages!) ...[
                      _buildStageOption(stage, isDark, textPrimary, textSecondary, borderColor, isLocked),
                      const SizedBox(height: 6),
                    ],
                  ],
                ),
              ] else ...[
                stagesAsync.when(
                  data: (stagesResponse) {
                    final stages = stagesResponse.items;
                    if (stages.isEmpty) {
                      return const Text('No active stages configured for this organization.');
                    }

                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'SELECT STAGE',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 0.8,
                            color: textSecondary,
                          ),
                        ),
                        const SizedBox(height: 8),
                        for (final stage in stages) ...[
                          _buildStageOption(stage, isDark, textPrimary, textSecondary, borderColor, isLocked),
                          const SizedBox(height: 6),
                        ],
                      ],
                    );
                  },
                  loading: () => const Center(
                    child: Padding(
                      padding: EdgeInsets.all(20.0),
                      child: CircularProgressIndicator(strokeWidth: 2),
                    ),
                  ),
                  error: (e, _) => Text('Error loading stages: $e', style: const TextStyle(color: AppColors.error)),
                ),
              ],

              const SizedBox(height: 12),

              // ─── Behavior Dependent Forms ───
              if (_selectedStage != null) ...[
                // 1. Follow-up Behavior
                if (_selectedStage!.behavior == StageBehavior.followup) ...[
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: cardColor,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: AppColors.chartPurple.withValues(alpha: 0.4)),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: const [
                            Icon(Icons.event_available_rounded, size: 16, color: AppColors.chartPurple),
                            SizedBox(width: 6),
                            Text(
                              'Follow-up Date & Time (Required, Future Only)',
                              style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13, color: AppColors.chartPurple),
                            ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        OutlinedButton.icon(
                          onPressed: isLocked ? null : () => _pickFollowupDateTime(),
                          icon: const Icon(Icons.calendar_today_rounded, size: 14),
                          label: Text(
                            _followupDateTime != null
                                ? IstDateTimeFormatter.format(_followupDateTime)
                                : 'Select Future Date & Time',
                            style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
                          ),
                          style: OutlinedButton.styleFrom(
                            foregroundColor: textPrimary,
                            side: BorderSide(color: borderColor),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                ],

                // 2. Do Not Call Behavior
                if (_selectedStage!.behavior == StageBehavior.doNotCall) ...[
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AppColors.error.withValues(alpha: 0.10),
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: AppColors.error.withValues(alpha: 0.3)),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: const [
                        Icon(Icons.warning_amber_rounded, size: 18, color: AppColors.error),
                        SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'This lead will be marked Do Not Call and removed from auto-dialing.',
                            style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: AppColors.error),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                ],

                // 3. Stop Dialing Behavior
                if (_selectedStage!.behavior == StageBehavior.stopDialing) ...[
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: cardColor,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: borderColor),
                    ),
                    child: Row(
                      children: const [
                        Icon(Icons.info_outline_rounded, size: 16, color: AppColors.warning),
                        SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'This lead will be stopped from auto-dialing.',
                            style: TextStyle(fontSize: 13, fontWeight: FontWeight.w500),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                ],

                // 4. Remark Input (Required if requires_remark, otherwise optional)
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      _selectedStage!.requiresRemark ? 'Remark (Required)' : 'Remark (Optional)',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: _selectedStage!.requiresRemark ? AppColors.brandPrimary : textSecondary,
                      ),
                    ),
                    const SizedBox(height: 6),
                    TextField(
                      controller: _remarkController,
                      enabled: !isLocked && !_isSaving,
                      maxLines: 3,
                      maxLength: 2000,
                      style: TextStyle(color: textPrimary, fontSize: 14),
                      decoration: InputDecoration(
                        hintText: _selectedStage!.requiresRemark
                            ? 'Explain why this stage is being applied...'
                            : 'Add an optional note for this transition...',
                        hintStyle: TextStyle(color: textSecondary, fontSize: 13),
                        filled: true,
                        fillColor: isDark ? const Color(0xFF0F1725) : Colors.white,
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: BorderSide(color: borderColor)),
                        enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: BorderSide(color: borderColor)),
                        focusedBorder: const OutlineInputBorder(borderRadius: BorderRadius.all(Radius.circular(10)), borderSide: BorderSide(color: AppColors.brandPrimary)),
                      ),
                    ),
                  ],
                ),
              ],

              const SizedBox(height: 16),

              // Save Button
              SizedBox(
                width: double.infinity,
                height: 46,
                child: ElevatedButton(
                  onPressed: (!isLocked && !_isSaving && _selectedStage != null) ? _submitStageChange : null,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.brandPrimary,
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                  child: _isSaving
                      ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                      : const Text('Save Stage Change', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildStageOption(
    LeadStage stage,
    bool isDark,
    Color textPrimary,
    Color textSecondary,
    Color borderColor,
    bool isLocked,
  ) {
    final isSelected = _selectedStage?.id == stage.id || (_selectedStage == null && widget.lead.stage?.id == stage.id);

    return InkWell(
      onTap: isLocked
          ? null
          : () {
              setState(() {
                _selectedStage = stage;
                _inlineError = null;
              });
            },
      borderRadius: BorderRadius.circular(10),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(
          color: isSelected ? stage.color.withValues(alpha: 0.12) : Colors.transparent,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(
            color: isSelected ? stage.color : borderColor,
            width: isSelected ? 1.5 : 1.0,
          ),
        ),
        child: Row(
          children: [
            Container(
              width: 10,
              height: 10,
              decoration: BoxDecoration(
                color: stage.color,
                shape: BoxShape.circle,
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                stage.name,
                style: TextStyle(
                  color: textPrimary,
                  fontSize: 14,
                  fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                ),
              ),
            ),
            if (stage.requiresRemark) ...[
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                decoration: BoxDecoration(
                  color: AppColors.warning.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(4),
                ),
                child: const Text('Remark Req.', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: AppColors.warning)),
              ),
              const SizedBox(width: 8),
            ],
            if (isSelected)
              const Icon(Icons.check_circle_rounded, color: AppColors.brandPrimary, size: 18),
          ],
        ),
      ),
    );
  }
}
