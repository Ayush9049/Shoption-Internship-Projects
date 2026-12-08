import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../domain/models/autodialer_enums.dart';
import '../../domain/models/crm_stage_models.dart';
import '../../domain/models/lead_item.dart';
import '../../domain/state_machine/dialer_state.dart';
import '../providers/lead_providers.dart';
import '../../../profile/presentation/providers/company_phone_provider.dart';
import '../../../profile/domain/services/employee_directory_service.dart';
import '../../../tracking/domain/models/call_categorisation.dart';
import '../../../tracking/domain/services/call_categorisation_service.dart';
import '../../../tracking/presentation/widgets/call_categorisation_widgets.dart';

class OutcomeBottomSheet extends ConsumerStatefulWidget {
  final LeadItem lead;
  final CallAttemptResult callResult;
  final int gapSecondsRemaining;
  final bool isSaving;
  final String? errorMessage;
  final FutureOr<void> Function({
    required CallCategory category,
    String? subReason,
    String? disposition,
    String? notes,
    DateTime? callbackRequestedAt,
  }) onSubmit;

  const OutcomeBottomSheet({
    super.key,
    required this.lead,
    required this.callResult,
    required this.gapSecondsRemaining,
    this.isSaving = false,
    this.errorMessage,
    required this.onSubmit,
  });

  @override
  ConsumerState<OutcomeBottomSheet> createState() => _OutcomeBottomSheetState();
}

class _OutcomeBottomSheetState extends ConsumerState<OutcomeBottomSheet> {
  bool? _spokeWithCustomer;
  bool _isSubmitting = false;
  String? _localError;

  // Categorisation
  CallInitiatorType _selectedInitiator = CallInitiatorType.company;
  CallContactType _selectedContactType = CallContactType.lead;
  String? _colleagueName;

  // Dispositions
  CallDisposition? _selectedDisposition;
  DateTime? _callbackDateTime;

  // Not connected
  NotConnectedSubReason? _selectedNotConnectedReason;
  InvalidSubReason? _selectedInvalidReason;

  // Stage & Tags
  List<LeadStage> _availableStages = [];
  LeadStage? _selectedStage;
  bool _hasUserManuallySelectedStage = false;
  DateTime? _followupDateTime;
  List<LeadTag> _currentTags = [];
  List<LeadTag> _availableTags = [];
  bool _isLoadingMetadata = false;

  final TextEditingController _notesController = TextEditingController();

  @override
  void initState() {
    super.initState();
    _currentTags = List<LeadTag>.from(widget.lead.tags);
    final emp = EmployeeDirectoryService.findByPhone(widget.lead.phone);
    if (emp != null) {
      _selectedContactType = CallContactType.colleague;
      _colleagueName = emp.fullName;
    } else {
      _selectedContactType = CallContactType.lead;
    }
    _loadMetadata();
  }

  @override
  void dispose() {
    _notesController.dispose();
    super.dispose();
  }

  Future<void> _loadMetadata() async {
    setState(() => _isLoadingMetadata = true);
    try {
      final repo = ref.read(leadRepositoryProvider);
      final stagesResp = await repo.getLeadStages();
      final tagsResp = await repo.getTags();
      if (mounted) {
        setState(() {
          _availableStages = stagesResp.items;
          _availableTags = tagsResp;
          if (widget.lead.stage != null) {
            final match = _availableStages.where((s) => s.id == widget.lead.stage!.id).firstOrNull;
            if (match != null) {
              _selectedStage = match;
            }
          }
          _isLoadingMetadata = false;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() => _isLoadingMetadata = false);
      }
    }
  }

  Future<void> _openWhatsApp(String phone) async {
    final cleaned = phone.replaceAll(RegExp(r'[^\d+]'), '');
    final number = cleaned.startsWith('+') ? cleaned.substring(1) : cleaned;
    final uri = Uri.parse('https://wa.me/$number');
    try {
      if (!await launchUrl(uri, mode: LaunchMode.externalApplication)) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('WhatsApp not installed or could not open')),
          );
        }
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not launch WhatsApp')),
        );
      }
    }
  }

  Future<void> _openSms(String phone) async {
    final uri = Uri.parse('sms:$phone');
    try {
      if (!await launchUrl(uri)) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Could not open SMS app')),
          );
        }
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not launch SMS app')),
        );
      }
    }
  }

  bool get _canSubmit {
    if (_spokeWithCustomer == null) return false;
    if (_spokeWithCustomer == true) {
      if (_selectedDisposition == null) return false;
      if (_selectedDisposition == CallDisposition.callbackRequested && _callbackDateTime == null) {
        return false;
      }
      return true;
    } else {
      return _selectedNotConnectedReason != null || _selectedInvalidReason != null;
    }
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

      if (pickedTime != null) {
        final combined = DateTime(
          pickedDate.year,
          pickedDate.month,
          pickedDate.day,
          pickedTime.hour,
          pickedTime.minute,
        );

        if (combined.isBefore(DateTime.now())) {
          if (mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(content: Text('Callback time must be in the future')),
            );
          }
          return;
        }

        setState(() => _callbackDateTime = combined);
      }
    }
  }

  Future<void> _pickFollowupDateTime() async {
    final now = DateTime.now();
    final pickedDate = await showDatePicker(
      context: context,
      initialDate: now.add(const Duration(hours: 24)),
      firstDate: now,
      lastDate: now.add(const Duration(days: 90)),
      helpText: 'Select Stage Follow-up Date',
    );

    if (pickedDate != null && mounted) {
      final pickedTime = await showTimePicker(
        context: context,
        initialTime: TimeOfDay.fromDateTime(now.add(const Duration(hours: 24))),
        helpText: 'Select Stage Follow-up Time',
      );

      if (pickedTime != null) {
        final combined = DateTime(
          pickedDate.year,
          pickedDate.month,
          pickedDate.day,
          pickedTime.hour,
          pickedTime.minute,
        );

        setState(() => _followupDateTime = combined);
      }
    }
  }

  void _showAddTagDialog() {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (ctx) {
        final isDark = Theme.of(ctx).brightness == Brightness.dark;
        final bg = isDark ? AppColors.darkSurface : AppColors.lightSurface;
        final textColor = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;

        return Container(
          decoration: BoxDecoration(
            color: bg,
            borderRadius: const BorderRadius.vertical(top: Radius.circular(AppRadius.lg)),
          ),
          padding: const EdgeInsets.all(AppSpacing.lg),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Select Tag to Add', style: AppTypography.h3(color: textColor)),
              const SizedBox(height: AppSpacing.md),
              if (_availableTags.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 16),
                  child: Text('No predefined tags available.'),
                )
              else
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: _availableTags.map((tag) {
                    final isAlreadyAdded = _currentTags.any((t) => t.id == tag.id);
                    return ActionChip(
                      avatar: isAlreadyAdded ? const Icon(Icons.check, size: 16) : null,
                      label: Text(tag.name),
                      backgroundColor: isAlreadyAdded ? tag.color.withValues(alpha: 0.25) : null,
                      onPressed: () {
                        setState(() {
                          if (isAlreadyAdded) {
                            _currentTags.removeWhere((t) => t.id == tag.id);
                          } else {
                            _currentTags.add(tag);
                          }
                        });
                        Navigator.of(ctx).pop();
                      },
                    );
                  }).toList(),
                ),
              const SizedBox(height: AppSpacing.lg),
            ],
          ),
        );
      },
    );
  }

  Future<void> _handleSubmit() async {
    if (!_canSubmit || _isSubmitting) return;

    setState(() {
      _isSubmitting = true;
      _localError = null;
    });

    final enteredNotes = _notesController.text.trim();

    // Close bottom sheet first so it cannot pop subsequent routes (like Next Lead Preview dialog)
    if (mounted) {
      Navigator.of(context).pop();
    }

    try {
      final repo = ref.read(leadRepositoryProvider);

      // 1. Update Stage ONLY if user manually selected a stage
      if (_hasUserManuallySelectedStage && _selectedStage != null && widget.lead.id > 0) {
        try {
          await repo.updateLeadStage(
            leadId: widget.lead.id,
            stageId: _selectedStage!.id,
            remark: enteredNotes.isNotEmpty ? enteredNotes : null,
            followupAt: _followupDateTime,
          );
        } catch (_) {}
      }

      // 2. Add remark if entered
      if (enteredNotes.isNotEmpty && widget.lead.id > 0) {
        try {
          await repo.addRemark(leadId: widget.lead.id, body: enteredNotes);
        } catch (_) {}
      }

      // 3. Attach tags if added
      if (widget.lead.id > 0) {
        for (final tag in _currentTags) {
          if (!widget.lead.tags.any((t) => t.id == tag.id)) {
            try {
              await repo.attachTag(leadId: widget.lead.id, tagId: tag.id);
            } catch (_) {}
          }
        }
      }

      // Save Call Categorisation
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

      // 4. Submit Call Outcome
      if (_spokeWithCustomer == true) {
        await widget.onSubmit(
          category: CallCategory.connected,
          disposition: _selectedDisposition?.value,
          notes: enteredNotes.isNotEmpty ? enteredNotes : null,
          callbackRequestedAt: _callbackDateTime,
        );
      } else {
        if (_selectedInvalidReason != null) {
          await widget.onSubmit(
            category: CallCategory.invalid,
            subReason: _selectedInvalidReason!.value,
            notes: enteredNotes.isNotEmpty ? enteredNotes : null,
          );
        } else {
          await widget.onSubmit(
            category: CallCategory.notConnected,
            subReason: _selectedNotConnectedReason!.value,
            notes: enteredNotes.isNotEmpty ? enteredNotes : null,
          );
        }
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isSubmitting = false;
          _localError = e.toString().replaceFirst('Exception: ', '').replaceFirst('AppError: ', '');
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;
    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;

    return PopScope(
      canPop: true,
      child: Container(
        decoration: BoxDecoration(
          color: surfaceColor,
          borderRadius: const BorderRadius.vertical(top: Radius.circular(AppRadius.lg)),
        ),
        padding: EdgeInsets.only(
          left: AppSpacing.lg,
          right: AppSpacing.lg,
          top: AppSpacing.lg,
          bottom: MediaQuery.of(context).viewInsets.bottom + AppSpacing.lg,
        ),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Drag handle
              Center(
                child: Container(
                  width: 40,
                  height: 4,
                  decoration: BoxDecoration(
                    color: borderColor,
                    borderRadius: BorderRadius.circular(AppRadius.pill),
                  ),
                ),
              ),
              const SizedBox(height: AppSpacing.md),

              // Lead header & Call duration pill
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Flexible(
                              child: Text(
                                '${widget.lead.firstName} ${widget.lead.lastName ?? ''}'.trim(),
                                style: AppTypography.h3(color: textPrimary),
                              ),
                            ),
                            if (_selectedContactType == CallContactType.colleague) ...[
                              const SizedBox(width: 8),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                                decoration: BoxDecoration(
                                  color: AppColors.chartPurple.withValues(alpha: 0.15),
                                  borderRadius: BorderRadius.circular(AppRadius.pill),
                                  border: Border.all(color: AppColors.chartPurple.withValues(alpha: 0.4)),
                                ),
                                child: Text(
                                  _colleagueName != null ? 'Same Company • $_colleagueName' : 'Same Company',
                                  style: const TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.chartPurple,
                                  ),
                                ),
                              ),
                            ],
                          ],
                        ),
                        Text(
                          widget.lead.phone,
                          style: AppTypography.caption(color: textSecondary),
                        ),
                      ],
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.xs),
                    decoration: BoxDecoration(
                      color: AppColors.brandPrimary.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(AppRadius.pill),
                      border: Border.all(color: AppColors.brandPrimary.withValues(alpha: 0.3)),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.timer_outlined, size: 16, color: AppColors.brandPrimary),
                        const SizedBox(width: AppSpacing.xs),
                        Text(
                          '${widget.callResult.durationSeconds}s',
                          style: AppTypography.caption(color: AppColors.brandPrimary).copyWith(
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.md),

              // ─── Call Categorisation Selector ──────────────────────────
              CallCategorisationSelectorWidget(
                selectedInitiator: _selectedInitiator,
                onInitiatorChanged: (val) => setState(() => _selectedInitiator = val),
                selectedContactType: _selectedContactType,
                onContactTypeChanged: (val) => setState(() => _selectedContactType = val),
                colleagueName: _colleagueName,
                companyPhone: ref.watch(userPhoneProvider).valueOrNull?.companyPhone,
              ),
              const SizedBox(height: AppSpacing.md),

              // ─── Quick Message Actions (WhatsApp / SMS) ─────────────────
              Container(
                padding: const EdgeInsets.all(AppSpacing.sm),
                decoration: BoxDecoration(
                  color: isDark ? const Color(0xFF161F30) : const Color(0xFFF1F5F9),
                  borderRadius: BorderRadius.circular(AppRadius.md),
                  border: Border.all(color: borderColor),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: ElevatedButton.icon(
                        icon: const Icon(Icons.chat_bubble_outline_rounded, size: 16, color: Colors.white),
                        label: const FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Text('WhatsApp', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF25D366),
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 8),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                          elevation: 0,
                        ),
                        onPressed: () => _openWhatsApp(widget.lead.phone),
                      ),
                    ),
                    const SizedBox(width: AppSpacing.sm),
                    Expanded(
                      child: ElevatedButton.icon(
                        icon: const Icon(Icons.sms_outlined, size: 16, color: Colors.white),
                        label: const FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Text('Send SMS', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.brandPrimary,
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 8),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                          elevation: 0,
                        ),
                        onPressed: () => _openSms(widget.lead.phone),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: AppSpacing.md),

              // Gap countdown alert banner
              if (widget.gapSecondsRemaining > 0)
                Container(
                  margin: const EdgeInsets.only(bottom: AppSpacing.md),
                  padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.sm),
                  decoration: BoxDecoration(
                    color: AppColors.warning.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(AppRadius.md),
                    border: Border.all(color: AppColors.warning.withValues(alpha: 0.3)),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.hourglass_top_rounded, size: 18, color: AppColors.warning),
                      const SizedBox(width: AppSpacing.sm),
                      Expanded(
                        child: Text(
                          'Call gap countdown: ${widget.gapSecondsRemaining}s remaining before next dial',
                          style: AppTypography.caption(color: AppColors.warning).copyWith(
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),

              if (widget.errorMessage != null)
                Container(
                  margin: const EdgeInsets.only(bottom: AppSpacing.md),
                  padding: const EdgeInsets.all(AppSpacing.sm),
                  decoration: BoxDecoration(
                    color: AppColors.error.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(AppRadius.sm),
                  ),
                  child: Text(
                    widget.errorMessage!,
                    style: AppTypography.caption(color: AppColors.error),
                  ),
                ),

              // ─── Question: Did you speak with the customer? ─────────────
              Text(
                'Did you speak with the customer?',
                style: AppTypography.bodyMediumEmphasis(color: textPrimary),
              ),
              const SizedBox(height: AppSpacing.sm),

              Row(
                children: [
                  Expanded(
                    child: _buildChoiceCard(
                      label: 'Yes, Connected',
                      icon: Icons.check_circle_outline_rounded,
                      isSelected: _spokeWithCustomer == true,
                      color: AppColors.success,
                      onTap: () {
                        setState(() {
                          _spokeWithCustomer = true;
                          _selectedNotConnectedReason = null;
                          _selectedInvalidReason = null;
                        });
                      },
                    ),
                  ),
                  const SizedBox(width: AppSpacing.md),
                  Expanded(
                    child: _buildChoiceCard(
                      label: 'No, Not Connected',
                      icon: Icons.cancel_outlined,
                      isSelected: _spokeWithCustomer == false,
                      color: AppColors.error,
                      onTap: () {
                        setState(() {
                          _spokeWithCustomer = false;
                          _selectedDisposition = null;
                          _callbackDateTime = null;
                        });
                      },
                    ),
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.md),

              // IF YES: Dispositions
              if (_spokeWithCustomer == true) ...[
                Text(
                  'Select Call Disposition:',
                  style: AppTypography.caption(color: textSecondary).copyWith(fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: AppSpacing.xs),
                Wrap(
                  spacing: AppSpacing.sm,
                  runSpacing: AppSpacing.xs,
                  children: CallDisposition.values.map((d) {
                    final isSelected = _selectedDisposition == d;
                    return ChoiceChip(
                      label: Text(d.label),
                      selected: isSelected,
                      onSelected: (val) {
                        setState(() => _selectedDisposition = val ? d : null);
                      },
                    );
                  }).toList(),
                ),

                if (_selectedDisposition == CallDisposition.callbackRequested) ...[
                  const SizedBox(height: AppSpacing.sm),
                  OutlinedButton.icon(
                    icon: const Icon(Icons.event_rounded),
                    label: Text(
                      _callbackDateTime == null
                          ? 'Select Callback Date & Time (Future only)'
                          : 'Callback: ${_callbackDateTime!.toLocal().toString().substring(0, 16)}',
                    ),
                    onPressed: _pickCallbackDateTime,
                  ),
                ],
                const SizedBox(height: AppSpacing.md),
              ],

              // IF NO: Not connected reasons & Invalid number
              if (_spokeWithCustomer == false) ...[
                Text(
                  'Reason not connected:',
                  style: AppTypography.caption(color: textSecondary).copyWith(fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: AppSpacing.xs),
                Wrap(
                  spacing: AppSpacing.sm,
                  runSpacing: AppSpacing.xs,
                  children: NotConnectedSubReason.values.map((r) {
                    final isSelected = _selectedNotConnectedReason == r;
                    return ChoiceChip(
                      label: Text(r.label),
                      selected: isSelected,
                      onSelected: (val) {
                        setState(() {
                          _selectedNotConnectedReason = val ? r : null;
                          if (val) _selectedInvalidReason = null;
                        });
                      },
                    );
                  }).toList(),
                ),

                const SizedBox(height: AppSpacing.sm),
                Text(
                  'Or Number is Invalid:',
                  style: AppTypography.caption(color: textSecondary).copyWith(fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: AppSpacing.xs),
                Wrap(
                  spacing: AppSpacing.sm,
                  runSpacing: AppSpacing.xs,
                  children: InvalidSubReason.values.map((r) {
                    final isSelected = _selectedInvalidReason == r;
                    return ChoiceChip(
                      label: Text(r.label),
                      selected: isSelected,
                      onSelected: (val) {
                        setState(() {
                          _selectedInvalidReason = val ? r : null;
                          if (val) _selectedNotConnectedReason = null;
                        });
                      },
                    );
                  }).toList(),
                ),
                const SizedBox(height: AppSpacing.md),
              ],

              // ─── CRM Lead Stage ─────────────────────────────────────────
              Text(
                'Assign Lead Stage:',
                style: AppTypography.caption(color: textSecondary).copyWith(fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: AppSpacing.xs),
              if (_isLoadingMetadata && _availableStages.isEmpty)
                const SizedBox(
                  height: 36,
                  child: Center(child: SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))),
                )
              else if (_availableStages.isNotEmpty) ...[
                Wrap(
                  spacing: 8,
                  runSpacing: 6,
                  children: _availableStages.map((st) {
                    final isSelected = _selectedStage?.id == st.id;
                    return ChoiceChip(
                      avatar: CircleAvatar(
                        radius: 5,
                        backgroundColor: st.color,
                      ),
                      label: Text(st.name),
                      selected: isSelected,
                      selectedColor: st.color.withValues(alpha: 0.3),
                      onSelected: (val) {
                        setState(() {
                          _selectedStage = val ? st : null;
                          _hasUserManuallySelectedStage = val;
                        });
                      },
                    );
                  }).toList(),
                ),
                if (_selectedStage?.behavior == StageBehavior.followup) ...[
                  const SizedBox(height: 8),
                  OutlinedButton.icon(
                    icon: const Icon(Icons.schedule_rounded, size: 16),
                    label: Text(
                      _followupDateTime == null
                          ? 'Select Follow-up Date & Time'
                          : 'Follow-up: ${_followupDateTime!.toLocal().toString().substring(0, 16)}',
                    ),
                    onPressed: _pickFollowupDateTime,
                  ),
                ],
              ],
              const SizedBox(height: AppSpacing.md),

              // ─── Lead Tags ──────────────────────────────────────────────
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    'Lead Tags:',
                    style: AppTypography.caption(color: textSecondary).copyWith(fontWeight: FontWeight.bold),
                  ),
                  TextButton.icon(
                    style: TextButton.styleFrom(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                      visualDensity: VisualDensity.compact,
                    ),
                    icon: const Icon(Icons.add, size: 16),
                    label: const Text('Add Tag', style: TextStyle(fontSize: 12)),
                    onPressed: _showAddTagDialog,
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.xs),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  ..._currentTags.map((tag) => Chip(
                        label: Text(tag.name, style: const TextStyle(fontSize: 11)),
                        backgroundColor: tag.color.withValues(alpha: 0.15),
                        deleteIcon: const Icon(Icons.close, size: 14),
                        onDeleted: () {
                          setState(() {
                            _currentTags.removeWhere((t) => t.id == tag.id);
                          });
                        },
                      )),
                  if (_currentTags.isEmpty)
                    Text('No tags assigned to this lead.', style: AppTypography.caption(color: textSecondary)),
                ],
              ),
              const SizedBox(height: AppSpacing.md),

              // ─── Remarks / Notes Field ──────────────────────────────────
              TextField(
                controller: _notesController,
                maxLines: 2,
                decoration: const InputDecoration(
                  labelText: 'Call Remarks & Notes (Optional)',
                  hintText: 'Enter conversation summary, next steps...',
                ),
              ),
              const SizedBox(height: AppSpacing.lg),

              // Active error display (if submission failed)
              Builder(
                builder: (context) {
                  final activeError = _localError ?? widget.errorMessage;
                  if (activeError == null || activeError.isEmpty) {
                    return const SizedBox.shrink();
                  }
                  return Container(
                    margin: const EdgeInsets.only(bottom: AppSpacing.md),
                    padding: const EdgeInsets.all(AppSpacing.sm),
                    decoration: BoxDecoration(
                      color: AppColors.error.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(AppRadius.sm),
                      border: Border.all(color: AppColors.error.withValues(alpha: 0.3)),
                    ),
                    child: Row(
                      children: [
                        const Icon(Icons.error_outline_rounded, color: AppColors.error, size: 18),
                        const SizedBox(width: AppSpacing.xs),
                        Expanded(
                          child: Text(
                            activeError,
                            style: AppTypography.caption(color: AppColors.error),
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),

              // Submit button
              SizedBox(
                height: 48,
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.brandPrimary,
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(AppRadius.md),
                    ),
                  ),
                  onPressed: _canSubmit && !_isSubmitting ? _handleSubmit : null,
                  child: _isSubmitting
                      ? const SizedBox(
                          height: 20,
                          width: 20,
                          child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                        )
                      : const Text('Save Outcome & Proceed'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildChoiceCard({
    required String label,
    required IconData icon,
    required bool isSelected,
    required Color color,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(AppRadius.md),
      child: Container(
        padding: const EdgeInsets.all(AppSpacing.md),
        decoration: BoxDecoration(
          color: isSelected ? color.withValues(alpha: 0.15) : Colors.transparent,
          borderRadius: BorderRadius.circular(AppRadius.md),
          border: Border.all(
            color: isSelected ? color : AppColors.darkBorder,
            width: isSelected ? 2 : 1,
          ),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, color: isSelected ? color : AppColors.darkTextSecondary, size: 20),
            const SizedBox(width: AppSpacing.xs),
            Flexible(
              child: Text(
                label,
                style: AppTypography.bodySmall(
                  color: isSelected ? color : AppColors.darkTextPrimary,
                ).copyWith(fontWeight: isSelected ? FontWeight.bold : FontWeight.normal),
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
