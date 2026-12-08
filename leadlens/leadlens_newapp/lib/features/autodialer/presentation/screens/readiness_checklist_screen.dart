import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:permission_handler/permission_handler.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../domain/models/campaign.dart';
import '../providers/autodialer_providers.dart';
import 'dialer_screen.dart';

class ReadinessChecklistScreen extends ConsumerStatefulWidget {
  final Campaign campaign;

  const ReadinessChecklistScreen({super.key, required this.campaign});

  @override
  ConsumerState<ReadinessChecklistScreen> createState() => _ReadinessChecklistScreenState();
}

class _ReadinessChecklistScreenState extends ConsumerState<ReadinessChecklistScreen>
    with WidgetsBindingObserver {
  bool _phonePermission = false;
  bool _phoneStatePermission = false;
  bool _notificationPermission = false;
  String _brand = 'android';

  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _checkAllReadiness();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _checkAllReadiness();
    }
  }

  Future<void> _checkAllReadiness() async {
    setState(() => _isLoading = true);

    final phoneStatus = await Permission.phone.status;
    final notifStatus = await Permission.notification.status;
    final nativeDialer = ref.read(nativeDialerProvider);
    final brand = await nativeDialer.getDeviceBrand();

    if (mounted) {
      setState(() {
        _phonePermission = phoneStatus.isGranted;
        _phoneStatePermission = phoneStatus.isGranted;
        _notificationPermission = notifStatus.isGranted;
        _brand = brand;
        _isLoading = false;
      });
    }
  }

  bool get _allBlockersResolved =>
      _phonePermission && _phoneStatePermission && _notificationPermission;

  void _proceedToDialer() {
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(
        builder: (_) => DialerScreen(campaign: widget.campaign),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;
    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;

    return Scaffold(
      appBar: AppBar(
        title: Text(
          'Dialer Readiness Checklist',
          style: AppTypography.h3(color: textPrimary),
        ),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: AppColors.brandPrimary))
          : SingleChildScrollView(
              padding: const EdgeInsets.all(AppSpacing.lg),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 700),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      // Header Card
                      Container(
                        padding: const EdgeInsets.all(AppSpacing.lg),
                        decoration: BoxDecoration(
                          color: AppColors.brandPrimary.withValues(alpha: 0.08),
                          borderRadius: BorderRadius.circular(AppRadius.lg),
                          border: Border.all(color: AppColors.brandPrimary.withValues(alpha: 0.2)),
                        ),
                        child: Row(
                          children: [
                            const Icon(
                              Icons.verified_user_rounded,
                              color: AppColors.brandPrimary,
                              size: 32,
                            ),
                            const SizedBox(width: AppSpacing.md),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    widget.campaign.name,
                                    style: AppTypography.h3(color: textPrimary),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    'Ensure the device is configured to handle seamless background dialing and call logging.',
                                    style: AppTypography.bodySmall(color: textSecondary),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: AppSpacing.xl),

                      // Section 1: Required Blockers
                      Text(
                        'REQUIRED PERMISSIONS (BLOCKERS)',
                        style: AppTypography.caption(color: textSecondary).copyWith(
                          fontWeight: FontWeight.bold,
                          letterSpacing: 1.1,
                        ),
                      ),
                      const SizedBox(height: AppSpacing.sm),

                      _buildCheckItem(
                        title: 'Phone Calling Permission',
                        subtitle: 'Required to hand lead numbers to native dialer (ACTION_CALL)',
                        isGranted: _phonePermission,
                        isBlocker: true,
                        surfaceColor: surfaceColor,
                        borderColor: borderColor,
                        textPrimary: textPrimary,
                        textSecondary: textSecondary,
                        onAction: () async {
                          await Permission.phone.request();
                          _checkAllReadiness();
                        },
                      ),
                      const SizedBox(height: AppSpacing.sm),

                      _buildCheckItem(
                        title: 'Phone State Listener',
                        subtitle: 'Required to detect when call connects (OFFHOOK) and ends (IDLE)',
                        isGranted: _phoneStatePermission,
                        isBlocker: true,
                        surfaceColor: surfaceColor,
                        borderColor: borderColor,
                        textPrimary: textPrimary,
                        textSecondary: textSecondary,
                        onAction: () async {
                          await Permission.phone.request();
                          _checkAllReadiness();
                        },
                      ),
                      const SizedBox(height: AppSpacing.sm),

                      _buildCheckItem(
                        title: 'Notifications Permission',
                        subtitle: 'Required for ongoing session alert and heads-up when next lead is ready',
                        isGranted: _notificationPermission,
                        isBlocker: true,
                        surfaceColor: surfaceColor,
                        borderColor: borderColor,
                        textPrimary: textPrimary,
                        textSecondary: textSecondary,
                        onAction: () async {
                          await Permission.notification.request();
                          _checkAllReadiness();
                        },
                      ),
                      const SizedBox(height: AppSpacing.xl),

                      // Section 2: Recommended Optimizations
                      Text(
                        'RECOMMENDED SETTINGS',
                        style: AppTypography.caption(color: textSecondary).copyWith(
                          fontWeight: FontWeight.bold,
                          letterSpacing: 1.1,
                        ),
                      ),
                      const SizedBox(height: AppSpacing.sm),

                      _buildCheckItem(
                        title: 'Battery Optimization Settings',
                        subtitle: 'Disable battery restrictions to prevent Android killing active session',
                        isGranted: true,
                        isBlocker: false,
                        actionLabel: 'Open Settings',
                        surfaceColor: surfaceColor,
                        borderColor: borderColor,
                        textPrimary: textPrimary,
                        textSecondary: textSecondary,
                        onAction: () => ref.read(nativeDialerProvider).openBatterySettings(),
                      ),
                      const SizedBox(height: AppSpacing.sm),

                      _buildCheckItem(
                        title: 'Exact Alarms Permission',
                        subtitle: 'Ensures calling window reminders arrive precisely on time',
                        isGranted: true,
                        isBlocker: false,
                        actionLabel: 'Open Settings',
                        surfaceColor: surfaceColor,
                        borderColor: borderColor,
                        textPrimary: textPrimary,
                        textSecondary: textSecondary,
                        onAction: () => ref.read(nativeDialerProvider).openExactAlarmSettings(),
                      ),
                      const SizedBox(height: AppSpacing.sm),

                      // Brand-specific help
                      _buildBrandHelpCard(surfaceColor, borderColor, textPrimary, textSecondary),

                      const SizedBox(height: AppSpacing.xl),

                      // Bottom CTA
                      SizedBox(
                        height: 52,
                        child: ElevatedButton(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: _allBlockersResolved
                                ? AppColors.brandPrimary
                                : (isDark ? AppColors.darkElevatedSurface : AppColors.lightElevatedSurface),
                            foregroundColor: Colors.white,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(AppRadius.md),
                            ),
                          ),
                          onPressed: _allBlockersResolved ? _proceedToDialer : null,
                          child: Text(
                            _allBlockersResolved
                                ? 'All Set — Launch Dialer'
                                : 'Grant Required Permissions to Start',
                            style: AppTypography.bodyMediumEmphasis(
                              color: _allBlockersResolved ? Colors.white : AppColors.darkTextDisabled,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
    );
  }

  Widget _buildCheckItem({
    required String title,
    required String subtitle,
    required bool isGranted,
    required bool isBlocker,
    String? actionLabel,
    required Color surfaceColor,
    required Color borderColor,
    required Color textPrimary,
    required Color textSecondary,
    required VoidCallback onAction,
  }) {
    return Container(
      padding: const EdgeInsets.all(AppSpacing.md),
      decoration: BoxDecoration(
        color: surfaceColor,
        borderRadius: BorderRadius.circular(AppRadius.md),
        border: Border.all(
          color: isGranted
              ? AppColors.success.withValues(alpha: 0.3)
              : (isBlocker ? AppColors.error.withValues(alpha: 0.4) : borderColor),
        ),
      ),
      child: Row(
        children: [
          Icon(
            isGranted ? Icons.check_circle_rounded : (isBlocker ? Icons.error_outline_rounded : Icons.info_outline_rounded),
            color: isGranted
                ? AppColors.success
                : (isBlocker ? AppColors.error : AppColors.warning),
            size: 26,
          ),
          const SizedBox(width: AppSpacing.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: AppTypography.bodyMediumEmphasis(color: textPrimary),
                ),
                Text(
                  subtitle,
                  style: AppTypography.caption(color: textSecondary),
                ),
              ],
            ),
          ),
          const SizedBox(width: AppSpacing.sm),
          if (!isGranted || actionLabel != null)
            TextButton(
              onPressed: onAction,
              child: Text(
                actionLabel ?? (isGranted ? 'Done' : 'Grant'),
                style: AppTypography.caption(color: AppColors.brandPrimary).copyWith(
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildBrandHelpCard(
    Color surfaceColor,
    Color borderColor,
    Color textPrimary,
    Color textSecondary,
  ) {
    String brandGuide = 'Standard Android autostart settings applied.';
    final b = _brand.toLowerCase();
    if (b.contains('xiaomi') || b.contains('redmi') || b.contains('poco')) {
      brandGuide = 'Xiaomi MIUI / HyperOS: Enable "Autostart" and set Battery Saver to "No restrictions" in App Info.';
    } else if (b.contains('oppo')) {
      brandGuide = 'Oppo ColorOS: Allow "Auto-launch" and disable background sleep in App Battery Management.';
    } else if (b.contains('vivo') || b.contains('iqoo')) {
      brandGuide = 'Vivo FuntouchOS: Allow high background power consumption in Settings > Battery.';
    } else if (b.contains('realme')) {
      brandGuide = 'Realme UI: Enable "Auto Launch" and turn off "Deep Cleanup" in Battery Settings.';
    } else if (b.contains('samsung')) {
      brandGuide = 'Samsung One UI: Remove LeadLens from "Sleeping apps" and "Deep sleeping apps" in Device Care.';
    }

    return Container(
      padding: const EdgeInsets.all(AppSpacing.md),
      decoration: BoxDecoration(
        color: surfaceColor,
        borderRadius: BorderRadius.circular(AppRadius.md),
        border: Border.all(color: borderColor),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(Icons.phone_android_rounded, color: AppColors.brandPrimary, size: 24),
          const SizedBox(width: AppSpacing.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Device Guide (${_brand.toUpperCase()})',
                  style: AppTypography.bodyMediumEmphasis(color: textPrimary),
                ),
                const SizedBox(height: 2),
                Text(
                  brandGuide,
                  style: AppTypography.caption(color: textSecondary),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
