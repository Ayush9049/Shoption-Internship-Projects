import 'package:flutter/material.dart';
import '../theme/app_colors.dart';
import '../theme/app_typography.dart';
import '../theme/app_dimensions.dart';

/// LeadLens Enterprise — Reusable Loading Widgets
///
/// Three variants available:
///   - [AppLoader]            : Inline spinner (use inside cards/content areas)
///   - [AppFullScreenLoader]  : Full-screen overlay spinner with optional message
///   - [AppSkeletonBox]       : Shimmer-style skeleton placeholder for list items
///
/// All loaders use brand tokens. Never use raw colors in loaders.

// ─── 1. Inline Spinner ────────────────────────────────────────────────────────

/// A lightweight circular progress indicator using the brand primary color.
///
/// Usage:
/// ```dart
/// if (isLoading) const AppLoader()
/// ```
class AppLoader extends StatelessWidget {
  final double size;
  final Color? color;
  final double strokeWidth;

  const AppLoader({
    super.key,
    this.size = 24,
    this.color,
    this.strokeWidth = 2.5,
  });

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: size,
      height: size,
      child: CircularProgressIndicator(
        strokeWidth: strokeWidth,
        valueColor: AlwaysStoppedAnimation<Color>(
          color ?? AppColors.brandPrimary,
        ),
      ),
    );
  }
}

// ─── 2. Full-Screen Overlay Loader ────────────────────────────────────────────

/// Full-screen modal loader. Blocks interaction while async work completes.
///
/// Usage — show via overlay or simply place it in a Stack:
/// ```dart
/// if (isLoading)
///   const AppFullScreenLoader(message: 'Loading data...')
/// ```
class AppFullScreenLoader extends StatelessWidget {
  final String? message;

  const AppFullScreenLoader({super.key, this.message});

  @override
  Widget build(BuildContext context) {
    return ColoredBox(
      color: AppColors.darkBackground.withValues(alpha: 0.85),
      child: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            // Logo pulse container
            Container(
              width: 72,
              height: 72,
              decoration: BoxDecoration(
                color: AppColors.darkSurface,
                borderRadius: BorderRadius.circular(AppRadius.lg),
                border: Border.all(color: AppColors.darkBorder),
              ),
              child: Padding(
                padding: const EdgeInsets.all(AppSpacing.md),
                child: Image.asset(
                  'assets/images/header_leadlens.png',
                  fit: BoxFit.contain,
                  semanticLabel: 'Loading',
                ),
              ),
            ),

            const SizedBox(height: AppSpacing.lg),

            const AppLoader(size: 28),

            if (message != null) ...[
              const SizedBox(height: AppSpacing.base),
              Text(
                message!,
                style: AppTypography.bodyMedium(
                  color: AppColors.darkTextSecondary,
                ),
                textAlign: TextAlign.center,
              ),
            ],
          ],
        ),
      ),
    );
  }
}

// ─── 3. Skeleton / Shimmer Placeholder ────────────────────────────────────────

/// Animated shimmer skeleton box for content placeholders.
///
/// Use to represent loading list rows, cards, or any rectangular content area.
///
/// Usage:
/// ```dart
/// AppSkeletonBox(width: double.infinity, height: 56)
/// AppSkeletonBox(width: 120, height: 12, radius: AppRadius.pill)
/// ```
class AppSkeletonBox extends StatefulWidget {
  final double width;
  final double height;
  final double radius;

  const AppSkeletonBox({
    super.key,
    required this.width,
    required this.height,
    this.radius = AppRadius.sm,
  });

  @override
  State<AppSkeletonBox> createState() => _AppSkeletonBoxState();
}

class _AppSkeletonBoxState extends State<AppSkeletonBox>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _animation;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1200),
    )..repeat(reverse: true);

    _animation = Tween<double>(begin: 0.3, end: 0.7).animate(
      CurvedAnimation(parent: _controller, curve: Curves.easeInOut),
    );
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _animation,
      builder: (_, _) => Container(
        width: widget.width,
        height: widget.height,
        decoration: BoxDecoration(
          color: AppColors.darkBorder.withValues(alpha: _animation.value),
          borderRadius: BorderRadius.circular(widget.radius),
        ),
      ),
    );
  }
}

// ─── 4. Skeleton List Row Preset ──────────────────────────────────────────────

/// Pre-built skeleton row matching a typical data list item layout.
///
/// Shows an icon placeholder + two text-line skeletons.
/// Compose multiple to fill a loading list.
///
/// Usage:
/// ```dart
/// ListView.separated(
///   itemCount: 6,
///   itemBuilder: (_, __) => const AppSkeletonListRow(),
///   separatorBuilder: (_, __) => const Divider(),
/// )
/// ```
class AppSkeletonListRow extends StatelessWidget {
  const AppSkeletonListRow({super.key});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.base,
        vertical: AppSpacing.md,
      ),
      child: Row(
        children: [
          // Icon placeholder
          AppSkeletonBox(
            width: 40,
            height: 40,
            radius: AppRadius.sm,
          ),
          const SizedBox(width: AppSpacing.md),
          // Text lines
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                AppSkeletonBox(
                  width: double.infinity,
                  height: 14,
                  radius: AppRadius.pill,
                ),
                const SizedBox(height: AppSpacing.sm),
                AppSkeletonBox(
                  width: 160,
                  height: 12,
                  radius: AppRadius.pill,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// ─── 5. Loading Overlay Helper ────────────────────────────────────────────────

/// Wraps any [child] widget with a conditional full-screen loading overlay.
///
/// When [isLoading] is true, the child is hidden behind [AppFullScreenLoader].
/// Prevents interaction with the underlying content during loading.
///
/// Usage:
/// ```dart
/// AppLoadingOverlay(
///   isLoading: state.isLoading,
///   message: 'Saving...',
///   child: MyFormWidget(),
/// )
/// ```
class AppLoadingOverlay extends StatelessWidget {
  final bool isLoading;
  final String? message;
  final Widget child;

  const AppLoadingOverlay({
    super.key,
    required this.isLoading,
    required this.child,
    this.message,
  });

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        child,
        if (isLoading)
          Positioned.fill(
            child: AppFullScreenLoader(message: message),
          ),
      ],
    );
  }
}
