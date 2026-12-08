import 'package:flutter/material.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/theme/app_dimensions.dart';

/// Temporary placeholder for screens not yet implemented.
///
/// Remove and replace with the real screen once built.
/// Never ship this screen in production.
class PlaceholderScreen extends StatelessWidget {
  final String title;
  const PlaceholderScreen({super.key, required this.title});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.darkBackground,
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.construction_rounded,
              size: 48,
              color: AppColors.brandPrimary,
            ),
            const SizedBox(height: AppSpacing.base),
            Text(
              title,
              style: AppTypography.h2(color: AppColors.darkTextPrimary),
            ),
            const SizedBox(height: AppSpacing.sm),
            Text(
              'Coming soon',
              style: AppTypography.bodyMedium(color: AppColors.darkTextSecondary),
            ),
          ],
        ),
      ),
    );
  }
}
