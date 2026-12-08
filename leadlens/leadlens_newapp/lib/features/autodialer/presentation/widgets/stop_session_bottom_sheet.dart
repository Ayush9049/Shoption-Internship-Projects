import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/errors/app_error.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../../core/utils/autodialer_formatters.dart';
import '../../domain/models/autodialer_api_models.dart';
import '../providers/active_session_provider.dart';
import '../providers/autodialer_providers.dart';
import '../providers/campaign_providers.dart';

/// LeadLens Enterprise — Stop Calling Bottom Sheet
///
/// Implements the 2-column grid reason picker matching design specs:
/// - ☕ Tea Break
/// - 📅 Follow-up
/// - 👥 Meeting
/// - 👤 Personal Work
/// - 📶 Network Issue
/// - 🚻 Washroom
/// - 📄 Training
/// - 💬 Other
///
/// Features selected blue border + top-right check badge, note input (0/100 limit),
/// and solid vibrant blue Confirm Stop action.
class StopSessionBottomSheet extends ConsumerStatefulWidget {
  final int sessionId;
  final int? campaignId;

  const StopSessionBottomSheet({
    super.key,
    required this.sessionId,
    this.campaignId,
  });

  static Future<void> show(BuildContext context, {required int sessionId, int? campaignId}) {
    return showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => StopSessionBottomSheet(
        sessionId: sessionId,
        campaignId: campaignId,
      ),
    );
  }

  @override
  ConsumerState<StopSessionBottomSheet> createState() => _StopSessionBottomSheetState();
}

class _StopSessionBottomSheetState extends ConsumerState<StopSessionBottomSheet> {
  PauseReason? _selectedReason;
  final TextEditingController _notesController = TextEditingController();
  String? _errorMessage;
  bool _isSubmitting = false;

  @override
  void dispose() {
    _notesController.dispose();
    super.dispose();
  }

  bool get _requiresNotes => _selectedReason?.requiresNotes ?? false;

  IconData _iconForReason(PauseReason reason) {
    final s = (reason.icon ?? reason.name).toLowerCase();
    if (s.contains('tea') || s.contains('coffee') || s.contains('break')) return Icons.local_cafe_outlined;
    if (s.contains('lunch') || s.contains('utensil') || s.contains('food')) return Icons.lunch_dining_outlined;
    if (s.contains('follow')) return Icons.calendar_today_outlined;
    if (s.contains('meet') || s.contains('huddle')) return Icons.groups_outlined;
    if (s.contains('person') || s.contains('personal')) return Icons.person_outline;
    if (s.contains('net') || s.contains('phone') || s.contains('network')) return Icons.wifi_rounded;
    if (s.contains('wash') || s.contains('rest') || s.contains('wc')) return Icons.wc_rounded;
    if (s.contains('train') || s.contains('shift')) return Icons.description_outlined;
    return Icons.more_horiz_rounded;
  }

  Future<void> _handleConfirm() async {
    setState(() {
      _errorMessage = null;
    });

    if (_selectedReason == null) {
      setState(() {
        _errorMessage = 'Please select a reason to stop.';
      });
      return;
    }

    if (_requiresNotes && _notesController.text.trim().isEmpty) {
      setState(() {
        _errorMessage = 'Please provide notes when selecting "Other".';
      });
      return;
    }

    setState(() {
      _isSubmitting = true;
    });

    try {
      final message = await ref.read(activeSessionNotifierProvider.notifier).pauseSession(
            sessionId: widget.sessionId,
            reason: _selectedReason!.slug.isNotEmpty
                ? _selectedReason!.slug
                : _selectedReason!.name,
            notes: _notesController.text.trim().isNotEmpty
                ? _notesController.text.trim()
                : null,
          );

      await ref.read(campaignNotifierProvider.notifier).refreshCampaigns();

      if (mounted) {
        Navigator.of(context).pop();
        if (message != null) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(message),
              backgroundColor: const Color(0xFF1E293B),
              behavior: SnackBarBehavior.floating,
              duration: const Duration(seconds: 3),
            ),
          );
        }
      }
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isSubmitting = false;
        if (e is BackendApiError) {
          _errorMessage = AutodialerErrorCodeHandler.getErrorMessage(e.code, defaultMessage: e.message);
        } else if (e is AppError) {
          _errorMessage = e.message;
        } else {
          _errorMessage = e.toString();
        }
      });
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
    final inputBg = isDark ? const Color(0xFF0F1725) : AppColors.lightInputBackground;

    final pauseReasonsAsync = ref.watch(pauseReasonsProvider);

    return Padding(
      padding: EdgeInsets.only(
        bottom: MediaQuery.of(context).viewInsets.bottom,
      ),
      child: Container(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.of(context).size.height * 0.90,
        ),
        decoration: BoxDecoration(
          color: surfaceColor,
          borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
          border: Border.all(color: borderColor),
        ),
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Header Drag Handle
              Center(
                child: Container(
                  width: 44,
                  height: 4,
                  decoration: BoxDecoration(
                    color: const Color(0xFF334155),
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),
              const SizedBox(height: 16),

              // Title Row with Close Icon
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Stop Calling',
                        style: AppTypography.h2(color: textPrimary).copyWith(
                          fontWeight: FontWeight.w700,
                          fontSize: 20,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Select a reason to stop the Auto Dialer.',
                        style: AppTypography.caption(color: textSecondary),
                      ),
                    ],
                  ),
                  IconButton(
                    icon: const Icon(Icons.close_rounded, size: 20),
                    color: textSecondary,
                    splashRadius: 20,
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                ],
              ),
              const SizedBox(height: 16),

              // Error display if any
              if (_errorMessage != null) ...[
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(
                    color: AppColors.errorSoft.withValues(alpha: 0.15),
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

              // ─── 2-Column Grid of Reason Cards ──────────────────────────────
              pauseReasonsAsync.when(
                loading: () => const SizedBox(
                  height: 80,
                  child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
                ),
                error: (e, st) => Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: AppColors.errorSoft.withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: AppColors.error),
                  ),
                  child: Text('Failed to load reasons. Please try again.',
                      style: AppTypography.bodyMedium(color: AppColors.error)),
                ),
                data: (reasons) => LayoutBuilder(
                  builder: (context, constraints) {
                    final itemWidth = (constraints.maxWidth - 12) / 2;
                    return Wrap(
                      spacing: 12,
                      runSpacing: 10,
                      children: reasons.map((reason) {
                        final isSelected = _selectedReason?.id == reason.id;
                        final icon = _iconForReason(reason);
                        final accentColor = reason.color;

                        return InkWell(
                          onTap: () {
                            setState(() {
                              _selectedReason = reason;
                              _errorMessage = null;
                            });
                          },
                          borderRadius: BorderRadius.circular(12),
                          child: Container(
                            width: itemWidth,
                            height: 52,
                            padding: const EdgeInsets.symmetric(horizontal: 12),
                            decoration: BoxDecoration(
                              color: isSelected
                                  ? accentColor.withValues(alpha: 0.12)
                                  : cardColor,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: isSelected ? accentColor : borderColor,
                                width: isSelected ? 1.5 : 1.0,
                              ),
                            ),
                            child: Stack(
                              alignment: Alignment.centerLeft,
                              children: [
                                Row(
                                  children: [
                                    Icon(
                                      icon,
                                      size: 18,
                                      color: isSelected ? accentColor : textSecondary,
                                    ),
                                    const SizedBox(width: 10),
                                    Expanded(
                                      child: Text(
                                        reason.name,
                                        style: TextStyle(
                                          color: isSelected
                                              ? textPrimary
                                              : textPrimary.withValues(alpha: 0.85),
                                          fontSize: 13,
                                          fontWeight: isSelected
                                              ? FontWeight.w600
                                              : FontWeight.w500,
                                        ),
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                    ),
                                  ],
                                ),
                                if (isSelected)
                                  Positioned(
                                    top: 0,
                                    right: 0,
                                    child: Container(
                                      width: 16,
                                      height: 16,
                                      decoration: BoxDecoration(
                                        color: accentColor,
                                        shape: BoxShape.circle,
                                      ),
                                      child: const Icon(
                                        Icons.check,
                                        size: 11,
                                        color: Colors.white,
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        );
                      }).toList(),
                    );
                  },
                ),
              ),
              const SizedBox(height: 20),

              // ─── Add a note (optional / required for other) ────────────────
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    _requiresNotes ? 'Add a note (Required)' : 'Add a note (optional)',
                    style: TextStyle(
                      color: textSecondary,
                      fontSize: 13,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ),
              if (_requiresNotes) ...[
                const SizedBox(height: 2),
                Text(
                  'Notes (Required)',
                  style: TextStyle(color: AppColors.error, fontSize: 11),
                ),
              ],
              const SizedBox(height: 8),

              // Notes Text Area with Character Counter
              Container(
                decoration: BoxDecoration(
                  color: inputBg,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: borderColor),
                ),
                padding: const EdgeInsets.all(12),
                child: Column(
                  children: [
                    TextField(
                      controller: _notesController,
                      maxLength: 100,
                      maxLines: 3,
                      onChanged: (_) => setState(() {}),
                      style: AppTypography.bodyMedium(color: textPrimary),
                      buildCounter: (_, {required currentLength, required isFocused, maxLength}) => null,
                      decoration: InputDecoration(
                        isDense: true,
                        hintText: 'Enter additional details...',
                        hintStyle: TextStyle(
                          color: textSecondary.withValues(alpha: 0.6),
                          fontSize: 13,
                        ),
                        border: InputBorder.none,
                        contentPadding: EdgeInsets.zero,
                      ),
                    ),
                    Align(
                      alignment: Alignment.bottomRight,
                      child: Text(
                        '${_notesController.text.length}/100',
                        style: TextStyle(
                          color: textSecondary.withValues(alpha: 0.6),
                          fontSize: 11,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),

              // Helper notice
              Row(
                children: [
                  Icon(Icons.info_outline, size: 14, color: textSecondary),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      'Calling stops after the current call finishes.',
                      style: AppTypography.caption(color: textSecondary),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 20),

              // ─── Confirm Stop Action Button ──────────────────────────────
              SizedBox(
                width: double.infinity,
                height: 48,
                child: ElevatedButton(
                  onPressed: _isSubmitting ? null : _handleConfirm,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.brandPrimary,
                    foregroundColor: Colors.white,
                    elevation: 0,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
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
                      : const Text(
                          'Confirm Stop',
                          style: TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w700,
                          ),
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
