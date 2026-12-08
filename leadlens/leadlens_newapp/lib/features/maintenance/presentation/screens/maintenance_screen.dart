import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';

/// LeadLens Enterprise — Dedicated Maintenance Screen
///
/// Displayed when Firestore `maintenance/mode` has `Leadlens-Enterprise-App: true`.
/// Replaces the normal application interface and automatically restores when maintenance ends.
class MaintenanceScreen extends StatefulWidget {
  final String? message;
  final Future<void> Function()? onRefresh;

  const MaintenanceScreen({
    super.key,
    this.message,
    this.onRefresh,
  });

  @override
  State<MaintenanceScreen> createState() => _MaintenanceScreenState();
}

class _MaintenanceScreenState extends State<MaintenanceScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _pulseController;
  late final Animation<double> _pulseAnimation;
  bool _isRefreshing = false;

  @override
  void initState() {
    super.initState();
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2000),
    )..repeat(reverse: true);

    _pulseAnimation = Tween<double>(begin: 0.8, end: 1.0).animate(
      CurvedAnimation(parent: _pulseController, curve: Curves.easeInOut),
    );
  }

  @override
  void dispose() {
    _pulseController.dispose();
    super.dispose();
  }

  Future<void> _handleRefresh() async {
    if (_isRefreshing || widget.onRefresh == null) return;
    setState(() => _isRefreshing = true);
    try {
      await widget.onRefresh!();
    } finally {
      if (mounted) {
        setState(() => _isRefreshing = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final backgroundColor =
        isDark ? AppColors.darkBackground : AppColors.lightBackground;
    final surfaceColor =
        isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final borderColor =
        isDark ? AppColors.darkBorder : AppColors.lightBorder;
    final textPrimary =
        isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary =
        isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    final displayMessage = (widget.message != null && widget.message!.trim().isNotEmpty)
        ? widget.message!.trim()
        : "The portal is temporarily unavailable due to scheduled maintenance or system improvements.";

    return Scaffold(
      backgroundColor: backgroundColor,
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            return SingleChildScrollView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.symmetric(
                horizontal: AppSpacing.lg,
                vertical: AppSpacing.base,
              ),
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  minHeight: constraints.maxHeight - (AppSpacing.base * 2),
                ),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    // ── Header / Top Bar ─────────────────────────────────────────
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        // Brand Wordmark + Badge
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Image.asset(
                              'assets/images/header_leadlens.png',
                              width: 32,
                              height: 32,
                              errorBuilder: (context, error, stackTrace) =>
                                  const Icon(
                                Icons.lens_blur_rounded,
                                color: AppColors.brandPrimary,
                                size: 32,
                              ),
                            ),
                            const SizedBox(width: AppSpacing.sm),
                            RichText(
                              text: TextSpan(
                                children: [
                                  TextSpan(
                                    text: 'Lead',
                                    style: AppTypography.h3(color: textPrimary),
                                  ),
                                  TextSpan(
                                    text: 'Lens',
                                    style: AppTypography.h3(
                                        color: AppColors.brandPrimary),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: AppSpacing.sm),
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: AppSpacing.xs + 2,
                                vertical: 2,
                              ),
                              decoration: BoxDecoration(
                                color: AppColors.brandPrimary
                                    .withValues(alpha: 0.15),
                                borderRadius:
                                    BorderRadius.circular(AppRadius.pill),
                                border: Border.all(
                                  color: AppColors.brandPrimary
                                      .withValues(alpha: 0.3),
                                ),
                              ),
                              child: Text(
                                'ENTERPRISE',
                                style: AppTypography.small(
                                  color: AppColors.brandPrimary,
                                ).copyWith(
                                  fontSize: 9,
                                  letterSpacing: 1.2,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                          ],
                        ),

                        // Live Monitor Active status indicator
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: AppSpacing.sm,
                            vertical: AppSpacing.xs,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.success.withValues(alpha: 0.1),
                            borderRadius: BorderRadius.circular(AppRadius.pill),
                            border: Border.all(
                              color: AppColors.success.withValues(alpha: 0.3),
                            ),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              AnimatedBuilder(
                                animation: _pulseAnimation,
                                builder: (context, child) {
                                  return Container(
                                    width: 8,
                                    height: 8,
                                    decoration: BoxDecoration(
                                      shape: BoxShape.circle,
                                      color: AppColors.success,
                                      boxShadow: [
                                        BoxShadow(
                                          color: AppColors.success
                                              .withValues(alpha: 0.5),
                                          blurRadius: 6 * _pulseAnimation.value,
                                          spreadRadius:
                                              1.5 * _pulseAnimation.value,
                                        ),
                                      ],
                                    ),
                                  );
                                },
                              ),
                              const SizedBox(width: AppSpacing.xs + 2),
                              Text(
                                'Live Monitor Active',
                                style: AppTypography.small(
                                  color: AppColors.success,
                                ).copyWith(fontWeight: FontWeight.w600),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),

                    const SizedBox(height: AppSpacing.xl),

                    // ── Central Card ─────────────────────────────────────────────
                    Center(
                      child: Container(
                        constraints: const BoxConstraints(maxWidth: 480),
                        padding: const EdgeInsets.all(AppSpacing.xl),
                        decoration: BoxDecoration(
                          color: surfaceColor,
                          borderRadius: BorderRadius.circular(AppRadius.lg),
                          border: Border.all(color: borderColor),
                          boxShadow: [
                            BoxShadow(
                              color: Colors.black.withValues(alpha: 0.25),
                              blurRadius: 24,
                              offset: const Offset(0, 8),
                            ),
                          ],
                        ),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.center,
                          children: [
                            // Maintenance Illustration / Glowing Icon
                            Container(
                              width: 88,
                              height: 88,
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                gradient: LinearGradient(
                                  begin: Alignment.topLeft,
                                  end: Alignment.bottomRight,
                                  colors: [
                                    AppColors.brandPrimary
                                        .withValues(alpha: 0.2),
                                    AppColors.warning.withValues(alpha: 0.1),
                                  ],
                                ),
                                border: Border.all(
                                  color: AppColors.brandPrimary
                                      .withValues(alpha: 0.3),
                                  width: 1.5,
                                ),
                              ),
                              child: const Icon(
                                Icons.construction_rounded,
                                size: 44,
                                color: AppColors.brandPrimary,
                              ),
                            ),

                            const SizedBox(height: AppSpacing.lg),

                            // Heading
                            Text(
                              "We'll Be Back Soon!",
                              style: AppTypography.h1(color: textPrimary),
                              textAlign: TextAlign.center,
                            ),

                            const SizedBox(height: AppSpacing.md),

                            // Message explaining maintenance
                            Text(
                              displayMessage,
                              style: AppTypography.bodyMedium(
                                color: textSecondary,
                              ),
                              textAlign: TextAlign.center,
                            ),

                            const SizedBox(height: AppSpacing.sm),

                            // Reassurance message
                            Text(
                              "We're working to improve your experience. Please check back shortly.",
                              style: AppTypography.bodyMediumEmphasis(
                                color: textPrimary,
                              ),
                              textAlign: TextAlign.center,
                            ),

                            const SizedBox(height: AppSpacing.xl),

                            // Auto-Restoration Informational Banner
                            Container(
                              padding: const EdgeInsets.all(AppSpacing.md),
                              decoration: BoxDecoration(
                                color: AppColors.brandPrimary
                                    .withValues(alpha: 0.08),
                                borderRadius:
                                    BorderRadius.circular(AppRadius.md),
                                border: Border.all(
                                  color: AppColors.brandPrimary
                                      .withValues(alpha: 0.2),
                                ),
                              ),
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  const Icon(
                                    Icons.bolt_rounded,
                                    color: AppColors.brandPrimary,
                                    size: 20,
                                  ),
                                  const SizedBox(width: AppSpacing.sm),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          'Instant Auto-Restoration',
                                          style: AppTypography.caption(
                                            color: AppColors.brandPrimary,
                                          ).copyWith(
                                              fontWeight: FontWeight.w600),
                                        ),
                                        const SizedBox(height: 2),
                                        Text(
                                          'This screen will automatically reconnect as soon as maintenance is complete. No restart or refresh is required.',
                                          style: AppTypography.small(
                                            color: textSecondary,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),

                            const SizedBox(height: AppSpacing.xl),

                            // Check Status Button
                            SizedBox(
                              width: double.infinity,
                              height: 48,
                              child: ElevatedButton.icon(
                                onPressed:
                                    _isRefreshing ? null : _handleRefresh,
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: AppColors.brandPrimary,
                                  foregroundColor: Colors.white,
                                  elevation: 0,
                                  shape: RoundedRectangleBorder(
                                    borderRadius:
                                        BorderRadius.circular(AppRadius.md),
                                  ),
                                ),
                                icon: _isRefreshing
                                    ? const SizedBox(
                                        width: 18,
                                        height: 18,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2,
                                          valueColor:
                                              AlwaysStoppedAnimation<Color>(
                                                  Colors.white),
                                        ),
                                      )
                                    : const Icon(Icons.refresh_rounded, size: 20),
                                label: Text(
                                  _isRefreshing
                                      ? 'Checking System Status...'
                                      : 'Check Status Now',
                                  style: AppTypography.bodyMediumEmphasis(
                                    color: Colors.white,
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),

                    const SizedBox(height: AppSpacing.xl),

                    // ── Footer ───────────────────────────────────────────────────
                    Padding(
                      padding: const EdgeInsets.only(bottom: AppSpacing.sm),
                      child: Text(
                        'LeadLens Enterprise • Call Intelligence & Workforce Management',
                        style: AppTypography.small(color: textSecondary),
                        textAlign: TextAlign.center,
                      ),
                    ),
                  ],
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}
