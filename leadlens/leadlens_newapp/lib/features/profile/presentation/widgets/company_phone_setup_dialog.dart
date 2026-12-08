import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../domain/services/employee_directory_service.dart';
import '../providers/company_phone_provider.dart';

/// LeadLens Enterprise — Form to collect and configure the employee's company phone number.
class CompanyPhoneSetupDialog extends ConsumerStatefulWidget {
  final bool isDismissible;
  final VoidCallback? onSaved;

  const CompanyPhoneSetupDialog({
    super.key,
    this.isDismissible = true,
    this.onSaved,
  });

  /// Displays the Company Phone Collection dialog
  static Future<bool?> show(
    BuildContext context, {
    bool isDismissible = true,
    VoidCallback? onSaved,
  }) {
    return showDialog<bool>(
      context: context,
      barrierDismissible: isDismissible,
      builder: (_) => CompanyPhoneSetupDialog(
        isDismissible: isDismissible,
        onSaved: onSaved,
      ),
    );
  }

  @override
  ConsumerState<CompanyPhoneSetupDialog> createState() => _CompanyPhoneSetupDialogState();
}

class _CompanyPhoneSetupDialogState extends ConsumerState<CompanyPhoneSetupDialog> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _companyController;
  late final TextEditingController _personalController;
  bool _isSaving = false;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    final settings = ref.read(userPhoneProvider).valueOrNull;
    final matchedEmp = ref.read(userPhoneProvider.notifier).matchedEmployee;

    final initialComp = settings?.companyPhone.isNotEmpty == true
        ? settings!.companyPhone
        : (matchedEmp?.companyPhone ?? '');

    final initialPers = settings?.personalPhone.isNotEmpty == true
        ? settings!.personalPhone
        : (matchedEmp?.personalPhone ?? '');

    _companyController = TextEditingController(text: initialComp);
    _personalController = TextEditingController(text: initialPers);
  }

  @override
  void dispose() {
    _companyController.dispose();
    _personalController.dispose();
    super.dispose();
  }

  Future<void> _handleSave() async {
    if (!_formKey.currentState!.validate()) return;

    setState(() {
      _isSaving = true;
      _errorMessage = null;
    });

    try {
      final compPhone = _companyController.text.trim();
      final persPhone = _personalController.text.trim();

      await ref.read(userPhoneProvider.notifier).saveCompanyPhone(
            compPhone,
            personalPhone: persPhone.isNotEmpty ? persPhone : null,
          );

      if (mounted) {
        widget.onSaved?.call();
        Navigator.of(context).pop(true);
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Company phone number saved successfully!'),
            backgroundColor: AppColors.success,
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isSaving = false;
          _errorMessage = e.toString();
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surfaceColor = isDark ? const Color(0xFF141C2E) : Colors.white;
    final borderColor = isDark ? const Color(0xFF26354D) : AppColors.lightBorder;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? const Color(0xFF94A3B8) : AppColors.lightTextSecondary;

    final matchedEmp = ref.watch(userPhoneProvider.notifier).matchedEmployee;

    return Dialog(
      backgroundColor: surfaceColor,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppRadius.lg),
        side: BorderSide(color: borderColor, width: 1),
      ),
      insetPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 480),
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(AppSpacing.xl),
          child: Form(
            key: _formKey,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // ─── Header ────────────────────────────────────────────────
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(
                        color: AppColors.brandPrimary.withValues(alpha: 0.15),
                        borderRadius: BorderRadius.circular(AppRadius.md),
                        border: Border.all(
                          color: AppColors.brandPrimary.withValues(alpha: 0.3),
                        ),
                      ),
                      child: const Icon(
                        Icons.sim_card_outlined,
                        color: AppColors.brandPrimary,
                        size: 24,
                      ),
                    ),
                    const SizedBox(width: AppSpacing.md),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Company Phone Number',
                            style: AppTypography.h3(color: textPrimary),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Used to accurately categorise all calls made from or received on your official SIM.',
                            style: AppTypography.bodySmall(color: textSecondary),
                          ),
                        ],
                      ),
                    ),
                    if (widget.isDismissible)
                      IconButton(
                        icon: const Icon(Icons.close_rounded, size: 20),
                        color: textSecondary,
                        onPressed: () => Navigator.of(context).pop(false),
                      ),
                  ],
                ),
                const SizedBox(height: AppSpacing.lg),
                const Divider(height: 1),
                const SizedBox(height: AppSpacing.md),

                // ─── Auto-Detected Colleague Profile Banner ────────────────
                if (matchedEmp != null) ...[
                  Container(
                    padding: const EdgeInsets.all(AppSpacing.md),
                    decoration: BoxDecoration(
                      color: AppColors.chartPurple.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(AppRadius.md),
                      border: Border.all(
                        color: AppColors.chartPurple.withValues(alpha: 0.25),
                      ),
                    ),
                    child: Row(
                      children: [
                        const Icon(
                          Icons.verified_user_rounded,
                          color: AppColors.chartPurple,
                          size: 20,
                        ),
                        const SizedBox(width: AppSpacing.sm),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Employee: ${matchedEmp.fullName}',
                                style: AppTypography.bodySmall(color: textPrimary).copyWith(fontWeight: FontWeight.w600),
                              ),
                              Text(
                                '${matchedEmp.designation} • ${matchedEmp.userId}',
                                style: AppTypography.caption(color: textSecondary),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: AppSpacing.md),
                ],

                // ─── Error Message ──────────────────────────────────────────
                if (_errorMessage != null) ...[
                  Container(
                    padding: const EdgeInsets.all(AppSpacing.sm),
                    decoration: BoxDecoration(
                      color: AppColors.errorSoft.withValues(alpha: 0.15),
                      borderRadius: BorderRadius.circular(AppRadius.compact),
                      border: Border.all(color: AppColors.error.withValues(alpha: 0.3)),
                    ),
                    child: Row(
                      children: [
                        const Icon(Icons.error_outline_rounded, color: AppColors.error, size: 16),
                        const SizedBox(width: AppSpacing.xs),
                        Expanded(
                          child: Text(
                            _errorMessage!,
                            style: AppTypography.caption(color: AppColors.error),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: AppSpacing.md),
                ],

                // ─── Company Phone Field ────────────────────────────────────
                Text(
                  'Company Mobile Number *',
                  style: AppTypography.bodySmall(color: textPrimary).copyWith(fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 6),
                TextFormField(
                  controller: _companyController,
                  keyboardType: TextInputType.phone,
                  inputFormatters: [
                    FilteringTextInputFormatter.digitsOnly,
                    LengthLimitingTextInputFormatter(10),
                  ],
                  style: AppTypography.bodyMedium(color: textPrimary),
                  decoration: InputDecoration(
                    hintText: 'e.g. 7972246942',
                    hintStyle: AppTypography.bodyMedium(color: textSecondary.withValues(alpha: 0.6)),
                    prefixIcon: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
                      child: Text(
                        '+91',
                        style: AppTypography.bodyMediumEmphasis(color: AppColors.brandPrimary),
                      ),
                    ),
                    prefixIconConstraints: const BoxConstraints(minWidth: 0, minHeight: 0),
                    suffixIcon: _companyController.text.isNotEmpty
                        ? IconButton(
                            icon: const Icon(Icons.clear_rounded, size: 18),
                            color: textSecondary,
                            onPressed: () => setState(() => _companyController.clear()),
                          )
                        : null,
                    filled: true,
                    fillColor: isDark ? const Color(0xFF0D1321) : const Color(0xFFF8FAFC),
                    contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(AppRadius.md),
                      borderSide: BorderSide(color: borderColor),
                    ),
                    focusedBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(AppRadius.md),
                      borderSide: const BorderSide(color: AppColors.brandPrimary, width: 1.5),
                    ),
                    errorBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(AppRadius.md),
                      borderSide: const BorderSide(color: AppColors.error),
                    ),
                    focusedErrorBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(AppRadius.md),
                      borderSide: const BorderSide(color: AppColors.error, width: 1.5),
                    ),
                  ),
                  validator: (value) {
                    final clean = EmployeeDirectoryService.normalizePhone(value);
                    if (clean.isEmpty) {
                      return 'Please enter your company mobile number';
                    }
                    if (clean.length != 10) {
                      return 'Mobile number must be exactly 10 digits';
                    }
                    return null;
                  },
                  onChanged: (_) => setState(() {}),
                ),
                const SizedBox(height: AppSpacing.md),

                // ─── Personal Phone Field (Optional) ────────────────────────
                Text(
                  'Personal Mobile Number (Optional)',
                  style: AppTypography.bodySmall(color: textPrimary).copyWith(fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 6),
                TextFormField(
                  controller: _personalController,
                  keyboardType: TextInputType.phone,
                  inputFormatters: [
                    FilteringTextInputFormatter.digitsOnly,
                    LengthLimitingTextInputFormatter(10),
                  ],
                  style: AppTypography.bodyMedium(color: textPrimary),
                  decoration: InputDecoration(
                    hintText: 'e.g. 9822012345',
                    hintStyle: AppTypography.bodyMedium(color: textSecondary.withValues(alpha: 0.6)),
                    prefixIcon: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
                      child: Text(
                        '+91',
                        style: AppTypography.bodyMediumEmphasis(color: textSecondary),
                      ),
                    ),
                    prefixIconConstraints: const BoxConstraints(minWidth: 0, minHeight: 0),
                    suffixIcon: _personalController.text.isNotEmpty
                        ? IconButton(
                            icon: const Icon(Icons.clear_rounded, size: 18),
                            color: textSecondary,
                            onPressed: () => setState(() => _personalController.clear()),
                          )
                        : null,
                    filled: true,
                    fillColor: isDark ? const Color(0xFF0D1321) : const Color(0xFFF8FAFC),
                    contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(AppRadius.md),
                      borderSide: BorderSide(color: borderColor),
                    ),
                    focusedBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(AppRadius.md),
                      borderSide: const BorderSide(color: AppColors.brandPrimary, width: 1.5),
                    ),
                  ),
                  onChanged: (_) => setState(() {}),
                ),
                const SizedBox(height: AppSpacing.xl),

                // ─── Actions ────────────────────────────────────────────────
                Row(
                  children: [
                    if (widget.isDismissible) ...[
                      Expanded(
                        child: OutlinedButton(
                          onPressed: _isSaving ? null : () => Navigator.of(context).pop(false),
                          style: OutlinedButton.styleFrom(
                            foregroundColor: textSecondary,
                            side: BorderSide(color: borderColor),
                            padding: const EdgeInsets.symmetric(vertical: 14),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(AppRadius.md),
                            ),
                          ),
                          child: const Text('Cancel'),
                        ),
                      ),
                      const SizedBox(width: AppSpacing.md),
                    ],
                    Expanded(
                      flex: 2,
                      child: ElevatedButton(
                        onPressed: _isSaving ? null : _handleSave,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.brandPrimary,
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 14),
                          elevation: 0,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(AppRadius.md),
                          ),
                        ),
                        child: _isSaving
                            ? const SizedBox(
                                width: 20,
                                height: 20,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: Colors.white,
                                ),
                              )
                            : const Text(
                                'Save Company Number',
                                style: TextStyle(fontWeight: FontWeight.w700),
                              ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
