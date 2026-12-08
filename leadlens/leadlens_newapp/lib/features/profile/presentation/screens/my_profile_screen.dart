import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/errors/app_error.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../../core/widgets/app_bottom_nav_bar.dart';
import '../../../../core/widgets/app_error_view.dart';
import '../../../../core/widgets/app_loaders.dart';
import '../../../../core/widgets/app_side_panel.dart';
import '../providers/profile_providers.dart';
import '../widgets/profile_info_card.dart';
import '../widgets/company_phone_card.dart';
import '../widgets/agent_performance_card.dart';

class MyProfileScreen extends ConsumerStatefulWidget {
  const MyProfileScreen({super.key});

  @override
  ConsumerState<MyProfileScreen> createState() => _MyProfileScreenState();
}

class _MyProfileScreenState extends ConsumerState<MyProfileScreen> {
  bool _drawerReady = false;

  @override
  void initState() {
    super.initState();
    // Defer drawer creation until after the first layout frame to avoid
    // "RenderBox never laid out" hit-test errors during page transitions.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) setState(() => _drawerReady = true);
    });
  }

  @override
  Widget build(BuildContext context) {
    final profileAsync = ref.watch(profileNotifierProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final isWide = MediaQuery.sizeOf(context).width >= 800;

    return Scaffold(
      appBar: AppBar(
        leading: isWide
            ? null
            : Builder(
                builder: (ctx) => IconButton(
                  icon: const Icon(Icons.menu_rounded),
                  tooltip: 'Open Navigation Drawer',
                  onPressed: () => Scaffold.of(ctx).openDrawer(),
                ),
              ),
        title: Text(
          'My Profile',
          style: AppTypography.h3(color: textPrimary),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh_rounded),
            tooltip: 'Refresh Profile',
            onPressed: () => ref.read(profileNotifierProvider.notifier).refreshProfile(),
          ),
        ],
      ),
      drawer: (!isWide && _drawerReady)
          ? const Drawer(
              child: AppSidePanel(currentRoute: '/profile'),
            )
          : null,
      bottomNavigationBar: isWide ? null : const AppBottomNavBar(currentRoute: '/profile'),
      body: Row(
        children: [
          if (isWide) const AppSidePanel(currentRoute: '/profile'),
          Expanded(
            child: SafeArea(
              child: profileAsync.when(
                loading: () => const Center(
                  child: AppLoader(
                    size: 36,
                    color: AppColors.brandPrimary,
                  ),
                ),
                error: (error, _) {
                  final errorMessage = error is AppError
                      ? error.message
                      : 'Unable to load profile information. Please try again.';
                  return AppErrorView(
                    title: 'Profile Unavailable',
                    message: errorMessage,
                    onRetry: () =>
                        ref.read(profileNotifierProvider.notifier).refreshProfile(),
                  );
                },
                data: (profile) => SingleChildScrollView(
                  padding: const EdgeInsets.all(AppSpacing.lg),
                  child: Center(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 700),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          ProfileInfoCard(profile: profile),
                          const SizedBox(height: AppSpacing.lg),
                          const AgentPerformanceCard(),
                          const SizedBox(height: AppSpacing.lg),
                          const CompanyPhoneCard(),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
