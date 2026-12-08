import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_typography.dart';
import '../../domain/models/autodialer_api_models.dart';
import '../providers/pending_dispositions_provider.dart';

class DispositionBottomSheet extends ConsumerStatefulWidget {
  final PendingDispositionItem item;

  const DispositionBottomSheet({
    super.key,
    required this.item,
  });

  static Future<bool?> show(BuildContext context, {required PendingDispositionItem item}) {
    return showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => DispositionBottomSheet(item: item),
    );
  }

  @override
  ConsumerState<DispositionBottomSheet> createState() => _DispositionBottomSheetState();
}

class _DispositionBottomSheetState extends ConsumerState<DispositionBottomSheet> {
  static const List<Map<String, String>> _dispositions = [
    {'key': 'interested', 'label': 'Interested'},
    {'key': 'not_interested', 'label': 'Not Interested'},
    {'key': 'converted', 'label': 'Converted'},
    {'key': 'callback_requested', 'label': 'Callback Requested'},
    {'key': 'do_not_call', 'label': 'Do Not Call'},
    {'key': 'other', 'label': 'Other'},
  ];

  String? _selectedDisposition;
  final TextEditingController _notesController = TextEditingController();
  DateTime? _callbackDateTime;
  String? _errorMessage;
  bool _isSubmitting = false;

  @override
  void dispose() {
    _notesController.dispose();
    super.dispose();
  }

  bool get _isCallbackRequested {
    return _selectedDisposition == 'callback_requested' ||
        _selectedDisposition == 'callback requested';
  }

  Future<void> _pickCallbackDateTime() async {
    final now = DateTime.now();
    final pickedDate = await showDatePicker(
      context: context,
      initialDate: now,
      firstDate: now,
      lastDate: now.add(const Duration(days: 90)),
    );

    if (pickedDate == null || !mounted) return;

    final pickedTime = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(now.add(const Duration(hours: 1))),
    );

    if (pickedTime == null || !mounted) return;

    final chosen = DateTime(
      pickedDate.year,
      pickedDate.month,
      pickedDate.day,
      pickedTime.hour,
      pickedTime.minute,
    );

    if (chosen.isBefore(DateTime.now())) {
      setState(() {
        _errorMessage = 'Callback time must be in the future.';
      });
      return;
    }

    setState(() {
      _callbackDateTime = chosen;
      _errorMessage = null;
    });
  }

  Future<void> _handleSubmit() async {
    setState(() {
      _errorMessage = null;
    });

    if (_selectedDisposition == null) {
      setState(() {
        _errorMessage = 'Please select a call disposition.';
      });
      return;
    }

    if (_isCallbackRequested) {
      if (_callbackDateTime == null) {
        setState(() {
          _errorMessage = 'Please pick a future callback date and time.';
        });
        return;
      }
      if (_callbackDateTime!.isBefore(DateTime.now())) {
        setState(() {
          _errorMessage = 'Callback time must be in the future.';
        });
        return;
      }
    }

    setState(() {
      _isSubmitting = true;
    });

    final success = await ref
        .read(pendingDispositionsProvider.notifier)
        .submitDisposition(
          callLogId: widget.item.callLogId,
          disposition: _selectedDisposition!,
          notes: _notesController.text.trim().isNotEmpty
              ? _notesController.text.trim()
              : null,
          callbackRequestedAt: _callbackDateTime,
        );

    if (!mounted) return;

    setState(() {
      _isSubmitting = false;
    });

    if (success) {
      Navigator.of(context).pop(true);
    } else {
      final err = ref.read(pendingDispositionsProvider).errorMessage;
      setState(() {
        _errorMessage = err ?? 'Failed to submit disposition';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;
    final inputBg = isDark ? AppColors.darkInputBackground : AppColors.lightInputBackground;

    return Padding(
      padding: EdgeInsets.only(
        bottom: MediaQuery.of(context).viewInsets.bottom,
      ),
      child: Container(
        decoration: BoxDecoration(
          color: surfaceColor,
          borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
          border: Border.all(color: borderColor),
        ),
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Drag Handle
            Center(
              child: Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: isDark ? AppColors.darkTextDisabled : AppColors.lightBorder,
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
            const SizedBox(height: 16),

            // Lead Name & Header
            Text(
              'Call Outcome',
              style: AppTypography.h2(color: textPrimary),
            ),
            const SizedBox(height: 4),
            Text(
              '${widget.item.leadName} • ${widget.item.phone}',
              style: AppTypography.bodyMedium(color: textSecondary),
            ),
            const SizedBox(height: 18),

            // Error display
            if (_errorMessage != null) ...[
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                decoration: BoxDecoration(
                  color: AppColors.errorSoft.withOpacity(0.15),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: AppColors.error),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.error_outline, size: 18, color: AppColors.error),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        _errorMessage!,
                        style: AppTypography.bodyMedium(color: AppColors.error),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
            ],

            // Disposition Chips
            Text(
              'Select Disposition',
              style: AppTypography.bodyMediumEmphasis(color: textPrimary),
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: _dispositions.map((item) {
                final key = item['key']!;
                final label = item['label']!;
                final isSelected = _selectedDisposition == key;
                return ChoiceChip(
                  key: ValueKey('disp_$key'),
                  label: Text(label),
                  selected: isSelected,
                  selectedColor: AppColors.brandPrimary.withOpacity(0.15),
                  backgroundColor: surfaceColor,
                  labelStyle: isSelected
                      ? AppTypography.bodyMediumEmphasis(color: AppColors.brandPrimary)
                      : AppTypography.bodyMedium(color: textSecondary),
                  side: BorderSide(
                    color: isSelected ? AppColors.brandPrimary : borderColor,
                  ),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(8),
                  ),
                  onSelected: (selected) {
                    setState(() {
                      _selectedDisposition = selected ? key : null;
                      _errorMessage = null;
                    });
                  },
                );
              }).toList(),
            ),
            const SizedBox(height: 16),

            // Future-only Callback Date & Time Picker
            if (_isCallbackRequested) ...[
              Text(
                'Callback Schedule (Future Only)',
                style: AppTypography.bodyMediumEmphasis(color: textPrimary),
              ),
              const SizedBox(height: 8),
              InkWell(
                onTap: _pickCallbackDateTime,
                borderRadius: BorderRadius.circular(8),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                  decoration: BoxDecoration(
                    color: inputBg,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(
                      color: _callbackDateTime != null
                          ? AppColors.brandPrimary
                          : borderColor,
                    ),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.event_outlined, size: 20, color: AppColors.brandPrimary),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          _callbackDateTime != null
                              ? DateFormat('EEE, d MMM yyyy, hh:mm a').format(_callbackDateTime!)
                              : 'Select future date & time...',
                          style: _callbackDateTime != null
                              ? AppTypography.bodyMediumEmphasis(color: textPrimary)
                              : AppTypography.bodyMedium(color: textSecondary),
                        ),
                      ),
                      Icon(Icons.arrow_drop_down, color: textSecondary),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 16),
            ],

            // Notes input
            Text(
              'Notes (Optional)',
              style: AppTypography.bodyMediumEmphasis(color: textPrimary),
            ),
            const SizedBox(height: 6),
            TextField(
              controller: _notesController,
              maxLines: 2,
              style: AppTypography.bodyMedium(color: textPrimary),
              decoration: InputDecoration(
                hintText: 'Add call outcome notes...',
                hintStyle: AppTypography.bodyMedium(color: textSecondary),
                filled: true,
                fillColor: inputBg,
                contentPadding: const EdgeInsets.all(12),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: BorderSide(color: borderColor),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: BorderSide(color: borderColor),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: const BorderSide(color: AppColors.brandPrimary),
                ),
              ),
            ),
            const SizedBox(height: 24),

            // Actions
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: _isSubmitting ? null : () => Navigator.of(context).pop(),
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      side: BorderSide(color: borderColor),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                      ),
                    ),
                    child: Text(
                      'Cancel',
                      style: AppTypography.bodyMediumEmphasis(color: textSecondary),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: ElevatedButton(
                    onPressed: _isSubmitting ? null : _handleSubmit,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.brandPrimary,
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                      ),
                    ),
                    child: _isSubmitting
                        ? const SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                            ),
                          )
                        : Text(
                            'Save Outcome',
                            style: AppTypography.bodyMediumEmphasis(color: Colors.white),
                          ),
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
