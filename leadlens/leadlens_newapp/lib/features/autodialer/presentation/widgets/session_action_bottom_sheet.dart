import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';

enum SessionActionType { pause, stop }

class SessionActionBottomSheet extends StatefulWidget {
  final SessionActionType actionType;
  final List<String> reasons;
  final String? pauseLimitErrorMessage;
  final void Function(String reason, String? notes) onConfirm;

  const SessionActionBottomSheet({
    super.key,
    required this.actionType,
    required this.reasons,
    this.pauseLimitErrorMessage,
    required this.onConfirm,
  });

  @override
  State<SessionActionBottomSheet> createState() => _SessionActionBottomSheetState();
}

class _SessionActionBottomSheetState extends State<SessionActionBottomSheet> {
  String? _selectedReason;
  final TextEditingController _notesController = TextEditingController();

  @override
  void dispose() {
    _notesController.dispose();
    super.dispose();
  }

  bool get _isOtherSelected => _selectedReason?.toLowerCase() == 'other';

  bool get _canSubmit {
    if (_selectedReason == null) return false;
    if (_isOtherSelected && _notesController.text.trim().isEmpty) return false;
    return true;
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;
    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final isPause = widget.actionType == SessionActionType.pause;

    return Container(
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
            Row(
              children: [
                Icon(
                  isPause ? Icons.pause_circle_outline_rounded : Icons.stop_circle_outlined,
                  color: isPause ? AppColors.warning : AppColors.error,
                  size: 28,
                ),
                const SizedBox(width: AppSpacing.sm),
                Text(
                  isPause ? 'Pause Session' : 'Stop Dialing Session',
                  style: AppTypography.h3(color: textPrimary),
                ),
              ],
            ),
            const SizedBox(height: AppSpacing.xs),
            Text(
              isPause
                  ? 'Select a reason for taking a break. You can resume at any time.'
                  : 'Please state the reason for stopping this autodialer session.',
              style: AppTypography.caption(color: textSecondary),
            ),
            const SizedBox(height: AppSpacing.lg),

            if (widget.pauseLimitErrorMessage != null)
              Container(
                margin: const EdgeInsets.only(bottom: AppSpacing.md),
                padding: const EdgeInsets.all(AppSpacing.sm),
                decoration: BoxDecoration(
                  color: AppColors.error.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(AppRadius.sm),
                  border: Border.all(color: AppColors.error.withValues(alpha: 0.3)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.warning_amber_rounded, size: 20, color: AppColors.error),
                    const SizedBox(width: AppSpacing.xs),
                    Expanded(
                      child: Text(
                        widget.pauseLimitErrorMessage!,
                        style: AppTypography.caption(color: AppColors.error).copyWith(
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                  ],
                ),
              ),

            Text(
              'Select Reason:',
              style: AppTypography.bodySmall(color: textPrimary).copyWith(fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: AppSpacing.sm),

            Wrap(
              spacing: AppSpacing.sm,
              runSpacing: AppSpacing.xs,
              children: widget.reasons.map((reason) {
                final isSelected = _selectedReason == reason;
                return ChoiceChip(
                  label: Text(reason),
                  selected: isSelected,
                  onSelected: (val) {
                    setState(() => _selectedReason = val ? reason : null);
                  },
                );
              }).toList(),
            ),

            if (_isOtherSelected) ...[
              const SizedBox(height: AppSpacing.md),
              TextField(
                controller: _notesController,
                maxLines: 2,
                decoration: const InputDecoration(
                  labelText: 'Specify Other Reason (Required)',
                  hintText: 'Please detail why...',
                ),
                onChanged: (_) => setState(() {}),
              ),
            ],

            const SizedBox(height: AppSpacing.xl),

            SizedBox(
              height: 48,
              child: ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: isPause ? AppColors.warning : AppColors.error,
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(AppRadius.md),
                  ),
                ),
                onPressed: _canSubmit
                    ? () {
                        Navigator.of(context).pop();
                        widget.onConfirm(
                          _selectedReason!,
                          _notesController.text.trim().isNotEmpty ? _notesController.text.trim() : null,
                        );
                      }
                    : null,
                child: Text(isPause ? 'Pause Session' : 'Confirm & Stop Session'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
