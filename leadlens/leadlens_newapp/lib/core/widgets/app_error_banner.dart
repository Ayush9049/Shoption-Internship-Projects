import 'package:flutter/material.dart';
import '../theme/app_colors.dart';
import '../theme/app_typography.dart';
import '../theme/app_dimensions.dart';

/// LeadLens Enterprise — Reusable Inline Error Banner
///
/// Follows UI/UX Design System rules:
/// - Semantic error palette (dark / light aware)
/// - Subdued background with distinct border
/// - Error icon and clean typography
/// - Optional dismiss or retry action
class AppErrorBanner extends StatelessWidget {
  final String message;
  final VoidCallback? onDismiss;
  final VoidCallback? onRetry;
  final String? retryLabel;

  const AppErrorBanner({
    super.key,
    required this.message,
    this.onDismiss,
    this.onRetry,
    this.retryLabel,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final backgroundColor = isDark
        ? AppColors.error.withValues(alpha: 0.12)
        : AppColors.errorSoft;
    final borderColor = isDark
        ? AppColors.error.withValues(alpha: 0.35)
        : AppColors.error.withValues(alpha: 0.4);
    final textColor = isDark
        ? const Color(0xFFFDA4AF)
        : const Color(0xFF991B1B);
    final iconColor = isDark
        ? AppColors.error
        : const Color(0xFFDC2626);

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.md,
        vertical: AppSpacing.sm + 2,
      ),
      decoration: BoxDecoration(
        color: backgroundColor,
        borderRadius: BorderRadius.circular(AppRadius.md),
        border: Border.all(color: borderColor, width: 1),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.only(top: 2),
            child: Icon(
              Icons.error_outline_rounded,
              color: iconColor,
              size: 20,
            ),
          ),
          const SizedBox(width: AppSpacing.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  message,
                  style: AppTypography.bodySmall(color: textColor).copyWith(
                    fontWeight: FontWeight.w500,
                    height: 1.35,
                  ),
                ),
                if (onRetry != null) ...[
                  const SizedBox(height: AppSpacing.xs),
                  GestureDetector(
                    onTap: onRetry,
                    child: Text(
                      retryLabel ?? 'Try Again',
                      style: AppTypography.small(color: AppColors.brandPrimary).copyWith(
                        fontWeight: FontWeight.w700,
                        decoration: TextDecoration.underline,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
          if (onDismiss != null) ...[
            const SizedBox(width: AppSpacing.xs),
            GestureDetector(
              onTap: onDismiss,
              child: Padding(
                padding: const EdgeInsets.all(2.0),
                child: Icon(
                  Icons.close_rounded,
                  color: textColor.withValues(alpha: 0.8),
                  size: 18,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
