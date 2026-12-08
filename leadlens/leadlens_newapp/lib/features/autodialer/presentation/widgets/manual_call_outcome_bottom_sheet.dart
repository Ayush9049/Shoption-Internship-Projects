import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/errors/app_error.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_typography.dart';
import '../../domain/models/crm_stage_models.dart';
import '../../domain/models/lead_item.dart';
import '../providers/lead_providers.dart';
import '../../../profile/presentation/providers/company_phone_provider.dart';
import '../../../profile/domain/services/employee_directory_service.dart';
import '../../../tracking/domain/models/call_categorisation.dart';
import '../../../tracking/domain/services/call_categorisation_service.dart';
import '../../../tracking/presentation/widgets/call_categorisation_widgets.dart';

/// Modal bottom sheet allowing agents to log manual/on-demand call outcomes,
/// update lead stage, and attach remarks directly after dialing.
class ManualCallOutcomeBottomSheet extends ConsumerStatefulWidget {
  final LeadItem lead;
  final int campaignId;
  final List<LeadStage> stages;
  final ValueChanged<LeadItem>? onCallLogged;

  const ManualCallOutcomeBottomSheet({
    super.key,
    required this.lead,
    required this.campaignId,
    required this.stages,
    this.onCallLogged,
  });

  static Future<LeadItem?> show(
    BuildContext context, {
    required LeadItem lead,
    required int campaignId,
    required List<LeadStage> stages,
    ValueChanged<LeadItem>? onCallLogged,
  }) {
    return showModalBottomSheet<LeadItem>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      isDismissible: true,
      builder: (_) => ManualCallOutcomeBottomSheet(
        lead: lead,
        campaignId: campaignId,
        stages: stages,
        onCallLogged: onCallLogged,
      ),
    );
  }

  @override
  ConsumerState<ManualCallOutcomeBottomSheet> createState() => _ManualCallOutcomeBottomSheetState();
}

class _ManualCallOutcomeBottomSheetState extends ConsumerState<ManualCallOutcomeBottomSheet> {
  CallInitiatorType _selectedInitiator = CallInitiatorType.company;
  CallContactType _selectedContactType = CallContactType.lead;
  String? _colleagueName;

  String _selectedCategory = 'connected'; // 'connected', 'not_connected', 'invalid'
  String? _selectedSubReason;
  String _selectedDisposition = 'Call Done';
  DateTime? _callbackDateTime;
  int? _selectedStageId;
  final TextEditingController _notesController = TextEditingController();
  bool _isSubmitting = false;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    final match = EmployeeDirectoryService.findAdminUserMatch(widget.lead.phone);
    if (match != null) {
      _selectedContactType = match.isCompanyPhone
          ? CallContactType.companyNumber
          : CallContactType.personalNumber;
      _colleagueName = match.employee.fullName;
    } else {
      _selectedContactType = CallContactType.lead;
    }
    // Default stage: if there is a 'Call Done' stage in widget.stages, use it; otherwise use lead.stage?.id
    final callDoneStage = widget.stages.where((s) => s.name.toLowerCase().contains('call done')).firstOrNull;
    _selectedStageId = callDoneStage?.id ?? widget.lead.stage?.id;
  }

  @override
  void dispose() {
    _notesController.dispose();
    super.dispose();
  }

  Future<void> _pickCallbackDateTime() async {
    final now = DateTime.now();
    final pickedDate = await showDatePicker(
      context: context,
      initialDate: now.add(const Duration(hours: 2)),
      firstDate: now,
      lastDate: now.add(const Duration(days: 90)),
    );

    if (pickedDate != null && mounted) {
      final pickedTime = await showTimePicker(
        context: context,
        initialTime: TimeOfDay.fromDateTime(now.add(const Duration(hours: 2))),
      );

      if (pickedTime != null && mounted) {
        final combined = DateTime(
          pickedDate.year,
          pickedDate.month,
          pickedDate.day,
          pickedTime.hour,
          pickedTime.minute,
        );

        if (combined.isBefore(DateTime.now())) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Callback time must be in the future')),
          );
          return;
        }

        setState(() {
          _callbackDateTime = combined;
        });
      }
    }
  }

  Future<void> _submitOutcome() async {
    if (_isSubmitting) return;

    setState(() {
      _isSubmitting = true;
      _errorMessage = null;
    });

    try {
      final repo = ref.read(leadRepositoryProvider);
      final updatedLead = await repo.logManualCall(
        leadId: widget.lead.id,
        phoneNumber: widget.lead.phone,
        callCategory: _selectedCategory,
        callSubReason: _selectedCategory == 'not_connected' ? (_selectedSubReason ?? 'busy') : null,
        durationSeconds: 0,
        disposition: _selectedCategory == 'connected' ? _selectedDisposition : null,
        notes: _notesController.text.trim().isNotEmpty ? _notesController.text.trim() : null,
        callbackRequestedAt: _callbackDateTime,
        stageId: _selectedStageId,
      );

      var finalLead = updatedLead;
      if (widget.lead.isMissed || widget.lead.isCalledBack) {
        final calledBackTag = const LeadTag(id: 999991, name: 'Called Back', colorHex: '#10B981');
        final currentTags = List<LeadTag>.from(updatedLead.tags);
        if (!currentTags.any((t) => t.name.toLowerCase().trim() == 'called back')) {
          currentTags.add(calledBackTag);
        }
        currentTags.removeWhere((t) => t.name.toLowerCase().trim() == 'missed');
        finalLead = updatedLead.copyWith(status: 'call_done', tags: currentTags);
        if (widget.lead.id > 0) {
          try {
            await repo.attachTag(leadId: widget.lead.id, name: 'Called Back');
          } catch (_) {}
        }
      }

      try {
        final compPhone = ref.read(userPhoneProvider).valueOrNull?.companyPhone;
        final categorisation = CallCategorisation(
          initiatedFrom: _selectedInitiator,
          connectedTo: _selectedContactType,
          colleagueName: _colleagueName,
          initiatorNumber: compPhone,
          contactNumber: widget.lead.phone,
          leadId: widget.lead.id,
          leadName: widget.lead.fullName,
          recordedAt: DateTime.now(),
        );
        await CallCategorisationService.instance.saveCategorisation(
          contactPhone: widget.lead.phone,
          callId: widget.lead.id.toString(),
          categorisation: categorisation,
        );
      } catch (_) {}

      widget.onCallLogged?.call(finalLead);

      if (mounted) {
        Navigator.of(context).pop(updatedLead);
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isSubmitting = false;
          _errorMessage = e is AppError ? e.message : 'Failed to save call outcome.';
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surfaceColor = isDark ? const Color(0xFF101726) : AppColors.lightSurface;
    final cardColor = isDark ? const Color(0xFF162032) : const Color(0xFFF8FAFC);
    final borderColor = isDark ? const Color(0xFF1E293B) : AppColors.lightBorder;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: Container(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.of(context).size.height * 0.90,
        ),
        decoration: BoxDecoration(
          color: surfaceColor,
          borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
          border: Border.all(color: borderColor),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            // Handle
            const SizedBox(height: 12),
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
            const SizedBox(height: 12),

            // Header
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: Row(
                children: [
                  Container(
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(
                      color: AppColors.brandPrimary.withValues(alpha: 0.15),
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(Icons.phone_in_talk_rounded, color: AppColors.brandPrimary, size: 22),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Wrap(
                          crossAxisAlignment: WrapCrossAlignment.center,
                          spacing: 6,
                          runSpacing: 2,
                          children: [
                            Text(
                              'Log Call Outcome',
                              style: AppTypography.h3(color: textPrimary).copyWith(fontWeight: FontWeight.w700),
                            ),
                            if (_selectedContactType == CallContactType.colleague)
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                                decoration: BoxDecoration(
                                  color: AppColors.chartPurple.withValues(alpha: 0.15),
                                  borderRadius: BorderRadius.circular(20),
                                  border: Border.all(color: AppColors.chartPurple.withValues(alpha: 0.4)),
                                ),
                                child: const Text(
                                  'Colleague',
                                  style: TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.chartPurple,
                                  ),
                                ),
                              ),
                          ],
                        ),
                        Text(
                          '${widget.lead.fullName} • ${widget.lead.phone}',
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
            ),
            const Divider(height: 24, thickness: 1),

            // Scrollable Content
            Flexible(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (_errorMessage != null) ...[
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: AppColors.error.withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: AppColors.error.withValues(alpha: 0.3)),
                        ),
                        child: Row(
                          children: [
                            const Icon(Icons.error_outline_rounded, color: AppColors.error, size: 18),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                _errorMessage!,
                                style: AppTypography.caption(color: AppColors.error),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),
                    ],

                    // ─── Call Categorisation Selector ──────────────────────────
                    CallCategorisationSelectorWidget(
                      selectedInitiator: _selectedInitiator,
                      onInitiatorChanged: (val) => setState(() => _selectedInitiator = val),
                      selectedContactType: _selectedContactType,
                      onContactTypeChanged: (val) => setState(() => _selectedContactType = val),
                      colleagueName: _colleagueName,
                      companyPhone: ref.watch(userPhoneProvider).valueOrNull?.companyPhone,
                    ),
                    const SizedBox(height: 16),

                    // 1. Call Result
                    Text(
                      'CALL RESULT',
                      style: AppTypography.small(color: textSecondary).copyWith(
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.8,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        Expanded(
                          child: _buildCategoryChip(
                            label: 'Connected',
                            icon: Icons.check_circle_rounded,
                            color: AppColors.success,
                            isSelected: _selectedCategory == 'connected',
                            onTap: () {
                              setState(() {
                                _selectedCategory = 'connected';
                                final callDone = widget.stages.where((s) => s.name.toLowerCase().contains('call done')).firstOrNull;
                                if (callDone != null) _selectedStageId = callDone.id;
                              });
                            },
                            isDark: isDark,
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: _buildCategoryChip(
                            label: 'Busy / Missed',
                            icon: Icons.phone_missed_rounded,
                            color: AppColors.warning,
                            isSelected: _selectedCategory == 'not_connected',
                            onTap: () {
                              setState(() {
                                _selectedCategory = 'not_connected';
                                final retry = widget.stages.where((s) => s.name.toLowerCase().contains('retry') || s.name.toLowerCase().contains('busy')).firstOrNull;
                                if (retry != null) _selectedStageId = retry.id;
                              });
                            },
                            isDark: isDark,
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: _buildCategoryChip(
                            label: 'Invalid',
                            icon: Icons.cancel_rounded,
                            color: AppColors.error,
                            isSelected: _selectedCategory == 'invalid',
                            onTap: () {
                              setState(() {
                                _selectedCategory = 'invalid';
                                final unreach = widget.stages.where((s) => s.name.toLowerCase().contains('unreachable') || s.name.toLowerCase().contains('invalid')).firstOrNull;
                                if (unreach != null) _selectedStageId = unreach.id;
                              });
                            },
                            isDark: isDark,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 18),

                    // 2. Disposition / Sub-reasons
                    if (_selectedCategory == 'connected') ...[
                      Text(
                        'DISPOSITION / OUTCOME',
                        style: AppTypography.small(color: textSecondary).copyWith(
                          fontWeight: FontWeight.w700,
                          letterSpacing: 0.8,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          'Call Done',
                          'Interested',
                          'Follow Up / Callback',
                          'Not Interested',
                          'Sale / Won',
                        ].map((disp) {
                          final isSelected = _selectedDisposition == disp;
                          return ChoiceChip(
                            label: Text(disp),
                            selected: isSelected,
                            onSelected: (selected) {
                              if (selected) {
                                setState(() {
                                  _selectedDisposition = disp;
                                  if (disp == 'Interested') {
                                    final interestedStage = widget.stages.where((s) => s.name.toLowerCase().contains('interested')).firstOrNull;
                                    if (interestedStage != null) _selectedStageId = interestedStage.id;
                                  } else if (disp == 'Call Done') {
                                    final callDoneStage = widget.stages.where((s) => s.name.toLowerCase().contains('call done')).firstOrNull;
                                    if (callDoneStage != null) _selectedStageId = callDoneStage.id;
                                  }
                                });
                              }
                            },
                            selectedColor: AppColors.brandPrimary.withValues(alpha: 0.2),
                            backgroundColor: cardColor,
                            labelStyle: TextStyle(
                              color: isSelected ? AppColors.brandPrimary : textPrimary,
                              fontSize: 13,
                              fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
                            ),
                            side: BorderSide(
                              color: isSelected ? AppColors.brandPrimary : borderColor,
                            ),
                          );
                        }).toList(),
                      ),
                      if (_selectedDisposition == 'Follow Up / Callback') ...[
                        const SizedBox(height: 12),
                        InkWell(
                          onTap: _pickCallbackDateTime,
                          borderRadius: BorderRadius.circular(10),
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                            decoration: BoxDecoration(
                              color: cardColor,
                              borderRadius: BorderRadius.circular(10),
                              border: Border.all(color: AppColors.brandPrimary.withValues(alpha: 0.4)),
                            ),
                            child: Row(
                              children: [
                                const Icon(Icons.access_time_rounded, size: 18, color: AppColors.brandPrimary),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Text(
                                    _callbackDateTime != null
                                        ? 'Callback: ${_callbackDateTime.toString().substring(0, 16)}'
                                        : 'Set Callback Date & Time *',
                                    style: TextStyle(
                                      color: _callbackDateTime != null ? textPrimary : AppColors.brandPrimary,
                                      fontWeight: FontWeight.w600,
                                      fontSize: 13,
                                    ),
                                  ),
                                ),
                                const Icon(Icons.calendar_today_rounded, size: 16, color: AppColors.brandPrimary),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ] else if (_selectedCategory == 'not_connected') ...[
                      Text(
                        'REASON',
                        style: AppTypography.small(color: textSecondary).copyWith(
                          fontWeight: FontWeight.w700,
                          letterSpacing: 0.8,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          'busy',
                          'no_answer',
                          'switched_off',
                          'network_issue',
                        ].map((reason) {
                          final label = reason.replaceAll('_', ' ').toUpperCase();
                          final isSelected = _selectedSubReason == reason || (_selectedSubReason == null && reason == 'busy');
                          return ChoiceChip(
                            label: Text(label),
                            selected: isSelected,
                            onSelected: (selected) {
                              if (selected) {
                                setState(() {
                                  _selectedSubReason = reason;
                                });
                              }
                            },
                            selectedColor: AppColors.warning.withValues(alpha: 0.2),
                            backgroundColor: cardColor,
                            labelStyle: TextStyle(
                              color: isSelected ? AppColors.warning : textPrimary,
                              fontSize: 12,
                              fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
                            ),
                            side: BorderSide(
                              color: isSelected ? AppColors.warning : borderColor,
                            ),
                          );
                        }).toList(),
                      ),
                    ],
                    const SizedBox(height: 18),

                    // 3. Move to Stage (Dropdown / selection)
                    if (widget.stages.isNotEmpty) ...[
                      Text(
                        'MOVE TO STAGE',
                        style: AppTypography.small(color: textSecondary).copyWith(
                          fontWeight: FontWeight.w700,
                          letterSpacing: 0.8,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 14),
                        decoration: BoxDecoration(
                          color: cardColor,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: borderColor),
                        ),
                        child: DropdownButtonHideUnderline(
                          child: DropdownButton<int>(
                            value: _selectedStageId,
                            isExpanded: true,
                            dropdownColor: surfaceColor,
                            hint: Text('Select Stage', style: TextStyle(color: textSecondary)),
                            items: widget.stages.map((stage) {
                              return DropdownMenuItem<int>(
                                value: stage.id,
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
                                    Text(
                                      stage.name,
                                      style: TextStyle(color: textPrimary, fontSize: 14),
                                    ),
                                  ],
                                ),
                              );
                            }).toList(),
                            onChanged: (val) {
                              setState(() {
                                _selectedStageId = val;
                              });
                            },
                          ),
                        ),
                      ),
                      const SizedBox(height: 18),
                    ],

                    // 4. Notes / Remarks
                    Text(
                      'CALL NOTES / REMARKS (OPTIONAL)',
                      style: AppTypography.small(color: textSecondary).copyWith(
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.8,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Container(
                      decoration: BoxDecoration(
                        color: cardColor,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: borderColor),
                      ),
                      child: TextField(
                        controller: _notesController,
                        maxLines: 3,
                        style: TextStyle(color: textPrimary, fontSize: 14),
                        decoration: InputDecoration(
                          hintText: 'Enter discussion notes or client requirements...',
                          hintStyle: TextStyle(color: textSecondary.withValues(alpha: 0.7), fontSize: 13),
                          border: InputBorder.none,
                          contentPadding: const EdgeInsets.all(12),
                        ),
                      ),
                    ),
                    const SizedBox(height: 24),

                    // Submit Button
                    SizedBox(
                      width: double.infinity,
                      height: 50,
                      child: ElevatedButton(
                        onPressed: _isSubmitting ? null : _submitOutcome,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.brandPrimary,
                          foregroundColor: Colors.white,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                          elevation: 0,
                        ),
                        child: _isSubmitting
                            ? const SizedBox(
                                width: 22,
                                height: 22,
                                child: CircularProgressIndicator(
                                  color: Colors.white,
                                  strokeWidth: 2.5,
                                ),
                              )
                            : Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: const [
                                  Icon(Icons.check_rounded, size: 20),
                                  SizedBox(width: 8),
                                  Text(
                                    'Save Call Outcome',
                                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                                  ),
                                ],
                              ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildCategoryChip({
    required String label,
    required IconData icon,
    required Color color,
    required bool isSelected,
    required VoidCallback onTap,
    required bool isDark,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 8),
        decoration: BoxDecoration(
          color: isSelected ? color.withValues(alpha: 0.15) : (isDark ? const Color(0xFF162032) : const Color(0xFFF8FAFC)),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: isSelected ? color : (isDark ? const Color(0xFF1E293B) : AppColors.lightBorder),
            width: isSelected ? 1.5 : 1,
          ),
        ),
        child: Column(
          children: [
            Icon(icon, color: isSelected ? color : color.withValues(alpha: 0.5), size: 22),
            const SizedBox(height: 6),
            Text(
              label,
              style: TextStyle(
                color: isSelected ? color : (isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary),
                fontSize: 12,
                fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
              ),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }
}
