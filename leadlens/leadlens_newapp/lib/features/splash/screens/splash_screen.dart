import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/theme/app_dimensions.dart';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../auth/domain/models/auth_state.dart';
import '../../auth/presentation/providers/auth_providers.dart';

/// LeadLens Enterprise — Splash / Burst Screen
///
/// Displayed on app launch. Shows the LeadLens logo + wordmark,
/// checks for an existing saved session, and routes to `/dashboard`
/// if authenticated, or `/login` if unauthenticated.
class SplashScreen extends ConsumerStatefulWidget {
  /// Route override for testing. If null, dynamically routes based on auth state.
  final String? nextRoute;

  const SplashScreen({super.key, this.nextRoute});

  @override
  ConsumerState<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends ConsumerState<SplashScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  // Logo scale + fade
  late final Animation<double> _logoScale;
  late final Animation<double> _logoOpacity;

  // Text fade (slightly delayed)
  late final Animation<double> _textOpacity;

  // Tagline fade (further delayed)
  late final Animation<double> _taglineOpacity;

  @override
  void initState() {
    super.initState();

    // Force dark status bar icons so they are visible on the dark background
    SystemChrome.setSystemUIOverlayStyle(
      const SystemUiOverlayStyle(
        statusBarColor: Colors.transparent,
        statusBarIconBrightness: Brightness.light,
      ),
    );

    // Trigger session restoration asynchronously while the animation plays
    ref.read(authControllerProvider.notifier).restoreSession();

    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1800),
    );

    // Logo: scales from 0.7 → 1.0 and fades in during first 60 %
    _logoScale = Tween<double>(begin: 0.7, end: 1.0).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.0, 0.6, curve: Curves.easeOutCubic),
      ),
    );
    _logoOpacity = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.0, 0.5, curve: Curves.easeIn),
      ),
    );

    // Product name: fades in from 30 % → 70 %
    _textOpacity = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.3, 0.7, curve: Curves.easeIn),
      ),
    );

    // Tagline: fades in from 55 % → 90 %
    _taglineOpacity = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.55, 0.9, curve: Curves.easeIn),
      ),
    );

    _controller.forward().then((_) {
      // Hold for a moment, then navigate
      Future.delayed(const Duration(milliseconds: 600), _navigate);
    });
  }

  void _navigate() {
    if (!mounted) return;

    if (widget.nextRoute != null) {
      Navigator.of(context).pushReplacementNamed(widget.nextRoute!);
      return;
    }

    final authState = ref.read(authControllerProvider);
    final targetRoute = authState is AuthAuthenticated ? '/dashboard' : '/login';
    Navigator.of(context).pushReplacementNamed(targetRoute);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.darkBackground,
      body: SafeArea(
        child: Center(
          child: AnimatedBuilder(
            animation: _controller,
            builder: (context, _) => Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                // ── Logo ──────────────────────────────────────────────────
                Opacity(
                  opacity: _logoOpacity.value,
                  child: Transform.scale(
                    scale: _logoScale.value,
                    child: Image.asset(
                      'assets/images/header_leadlens.png',
                      width: 96,
                      height: 96,
                      semanticLabel: 'LeadLens logo',
                    ),
                  ),
                ),

                const SizedBox(height: AppSpacing.lg),

                // ── Product name ──────────────────────────────────────────
                Opacity(
                  opacity: _textOpacity.value,
                  child: Column(
                    children: [
                      RichText(
                        text: TextSpan(
                          children: [
                            TextSpan(
                              text: 'Lead',
                              style: AppTypography.h1(
                                color: AppColors.darkTextPrimary,
                              ),
                            ),
                            TextSpan(
                              text: 'Lens',
                              style: AppTypography.h1(
                                color: AppColors.brandPrimary,
                              ),
                            ),
                          ],
                        ),
                      ),

                      const SizedBox(height: AppSpacing.xs),

                      // "Enterprise" badge
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: AppSpacing.sm,
                          vertical: AppSpacing.xs,
                        ),
                        decoration: BoxDecoration(
                          color: AppColors.brandPrimary.withValues(alpha: 0.15),
                          borderRadius: BorderRadius.circular(AppRadius.pill),
                          border: Border.all(
                            color: AppColors.brandPrimary.withValues(alpha: 0.4),
                          ),
                        ),
                        child: Text(
                          'ENTERPRISE',
                          style: AppTypography.small(
                            color: AppColors.brandPrimary,
                          ).copyWith(letterSpacing: 2),
                        ),
                      ),
                    ],
                  ),
                ),

                const SizedBox(height: AppSpacing.xl),

                // ── Tagline ───────────────────────────────────────────────
                Opacity(
                  opacity: _taglineOpacity.value,
                  child: Text(
                    'Call Intelligence. Enterprise Scale.',
                    style: AppTypography.bodyMedium(
                      color: AppColors.darkTextSecondary,
                    ),
                    textAlign: TextAlign.center,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
