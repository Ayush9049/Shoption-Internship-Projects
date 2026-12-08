import 'package:flutter/material.dart';
import '../theme/app_colors.dart';
import '../theme/app_typography.dart';

/// LeadLens Enterprise — Bottom Navigation Bar
///
/// Implements the exact 5-tab design shown in enterprise mobile specs:
/// - Home (`/dashboard`)
/// - Leads (`/tracking`)
/// - Dialer (`/autodialer`)
/// - Reports (`/autodialer/report`)
/// - Profile (`/profile`)
///
/// Features active tab cyan/blue glow with blue indicator underline pill.
class AppBottomNavBar extends StatelessWidget {
  final String currentRoute;

  const AppBottomNavBar({
    super.key,
    required this.currentRoute,
  });

  void _onTabSelected(BuildContext context, String targetRoute) {
    if (currentRoute == targetRoute) return;

    // Navigate to top level screens without piling redundant history
    Navigator.of(context).pushNamedAndRemoveUntil(
      targetRoute,
      (route) => false,
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final backgroundColor = isDark ? const Color(0xFF0B1019) : AppColors.lightSurface;
    final borderColor = isDark ? const Color(0xFF1E293B) : AppColors.lightBorder;

    final tabs = [
      _BottomNavItem(
        route: '/dashboard',
        label: 'Home',
        icon: Icons.home_rounded,
      ),
      _BottomNavItem(
        route: '/tracking',
        label: 'Leads',
        icon: Icons.groups_rounded,
      ),
      _BottomNavItem(
        route: '/autodialer',
        label: 'Dialer',
        icon: Icons.phone_rounded,
      ),
      _BottomNavItem(
        route: '/autodialer/report',
        label: 'Reports',
        icon: Icons.bar_chart_rounded,
      ),
      _BottomNavItem(
        route: '/profile',
        label: 'Profile',
        icon: Icons.person_outline_rounded,
      ),
    ];

    return Container(
      decoration: BoxDecoration(
        color: backgroundColor,
        border: Border(
          top: BorderSide(color: borderColor, width: 1),
        ),
      ),
      child: SafeArea(
        top: false,
        child: SizedBox(
          height: 64,
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: tabs.map((tab) {
              final isSelected = currentRoute == tab.route ||
                  (tab.route == '/autodialer' && currentRoute.startsWith('/autodialer/dialer')) ||
                  (tab.route == '/dashboard' && currentRoute == '/');

              return Expanded(
                child: InkWell(
                  onTap: () => _onTabSelected(context, tab.route),
                  splashColor: Colors.transparent,
                  highlightColor: Colors.transparent,
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(
                        tab.icon,
                        color: isSelected ? AppColors.brandPrimary : const Color(0xFF94A3B8),
                        size: 22,
                      ),
                      const SizedBox(height: 3),
                      Text(
                        tab.label,
                        style: isSelected
                            ? AppTypography.caption(color: AppColors.brandPrimary).copyWith(
                                fontWeight: FontWeight.w700,
                                fontSize: 11,
                              )
                            : AppTypography.caption(color: const Color(0xFF94A3B8)).copyWith(
                                fontSize: 11,
                              ),
                      ),
                      const SizedBox(height: 3),
                      // Active indicator pill
                      AnimatedContainer(
                        duration: const Duration(milliseconds: 200),
                        width: isSelected ? 24 : 0,
                        height: 2.5,
                        decoration: BoxDecoration(
                          color: isSelected ? AppColors.brandPrimary : Colors.transparent,
                          borderRadius: BorderRadius.circular(2),
                        ),
                      ),
                    ],
                  ),
                ),
              );
            }).toList(),
          ),
        ),
      ),
    );
  }
}

class _BottomNavItem {
  final String route;
  final String label;
  final IconData icon;

  const _BottomNavItem({
    required this.route,
    required this.label,
    required this.icon,
  });
}
