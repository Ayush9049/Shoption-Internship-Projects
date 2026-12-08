import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../../core/utils/autodialer_formatters.dart';
import '../../../../core/widgets/app_loaders.dart';
import '../../../../core/widgets/app_side_panel.dart';
import '../../domain/models/autodialer_api_models.dart';
import '../providers/pending_dispositions_provider.dart';
import '../widgets/disposition_bottom_sheet.dart';

/// LeadLens Enterprise — Pending Outcomes List Screen
class PendingDispositionsScreen extends ConsumerWidget {
  const PendingDispositionsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(pendingDispositionsProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;
    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;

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
            title: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  'Pending Outcomes',
                  style: AppTypography.h3(color: textPrimary),
                ),
                if (state.totalCount > 0) ...[
                  const SizedBox(width: AppSpacing.sm),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                    decoration: BoxDecoration(
                      color: AppColors.warning.withValues(alpha: 0.15),
                      borderRadius: BorderRadius.circular(AppRadius.pill),
                      border: Border.all(color: AppColors.warning.withValues(alpha: 0.4)),
                    ),
                    child: Text(
                      '${state.totalCount}',
                      style: AppTypography.small(color: AppColors.warning).copyWith(
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                ],
              ],
            ),
            actions: [
              IconButton(
                icon: const Icon(Icons.refresh_rounded),
                tooltip: 'Refresh',
                onPressed: () =>
                    ref.read(pendingDispositionsProvider.notifier).loadDispositions(),
              ),
            ],
          ),
          drawer: isWide
              ? null
              : const Drawer(
                  child: AppSidePanel(currentRoute: '/autodialer/pending'),
                ),
          body: Row(
            children: [
              if (isWide) const AppSidePanel(currentRoute: '/autodialer/pending'),
              Expanded(
                child: SafeArea(
                  child: RefreshIndicator(
                    onRefresh: () async {
                      await ref
                          .read(pendingDispositionsProvider.notifier)
                          .loadDispositions();
                    },
                    child: SingleChildScrollView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.all(AppSpacing.lg),
                      child: Center(
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 900),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              // ─── Waiting For Your Outcome Notice ─────────────────
                              if (state.items.isNotEmpty) ...[
                                Container(
                                  padding: const EdgeInsets.all(AppSpacing.md),
                                  margin: const EdgeInsets.only(bottom: AppSpacing.lg),
                                  decoration: BoxDecoration(
                                    color: AppColors.brandPrimary.withValues(alpha: 0.08),
                                    borderRadius: BorderRadius.circular(AppRadius.md),
                                    border: Border.all(
                                      color: AppColors.brandPrimary.withValues(alpha: 0.3),
                                    ),
                                  ),
                                  child: Row(
                                    children: [
                                      const Icon(Icons.pending_actions_rounded,
                                          color: AppColors.brandPrimary),
                                      const SizedBox(width: AppSpacing.md),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              'Waiting for your outcome',
                                              style: AppTypography.bodyMediumEmphasis(
                                                  color: AppColors.brandPrimary),
                                            ),
                                            Text(
                                              'Tap an item below to select call outcome and set follow-ups.',
                                              style: AppTypography.caption(color: textSecondary),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],

                              // ─── Feedback message ────────────────────────────────
                              if (state.successMessage != null) ...[
                                Container(
                                  padding: const EdgeInsets.all(AppSpacing.md),
                                  margin: const EdgeInsets.only(bottom: AppSpacing.md),
                                  decoration: BoxDecoration(
                                    color: AppColors.successSoft.withValues(alpha: 0.15),
                                    borderRadius: BorderRadius.circular(AppRadius.md),
                                    border: Border.all(color: AppColors.success),
                                  ),
                                  child: Text(
                                    state.successMessage!,
                                    style: AppTypography.bodyMedium(color: AppColors.success),
                                  ),
                                ),
                              ],

                              if (state.errorMessage != null) ...[
                                Container(
                                  padding: const EdgeInsets.all(AppSpacing.md),
                                  margin: const EdgeInsets.only(bottom: AppSpacing.md),
                                  decoration: BoxDecoration(
                                    color: AppColors.errorSoft.withValues(alpha: 0.15),
                                    borderRadius: BorderRadius.circular(AppRadius.md),
                                    border: Border.all(color: AppColors.error),
                                  ),
                                  child: Text(
                                    state.errorMessage!,
                                    style: AppTypography.bodyMedium(color: AppColors.error),
                                  ),
                                ),
                              ],

                              // ─── List Content ────────────────────────────────────
                              if (state.isLoading)
                                const Center(
                                  child: Padding(
                                    padding: EdgeInsets.symmetric(vertical: 48),
                                    child: AppLoader(size: 36, color: AppColors.brandPrimary),
                                  ),
                                )
                              else if (state.items.isEmpty)
                                _buildEmptyState(textPrimary, textSecondary)
                              else
                                ListView.separated(
                                  shrinkWrap: true,
                                  physics: const NeverScrollableScrollPhysics(),
                                  itemCount: state.items.length,
                                  separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.md),
                                  itemBuilder: (context, index) {
                                    final item = state.items[index];
                                    return _buildPendingItemCard(
                                      context,
                                      item,
                                      surfaceColor: surfaceColor,
                                      borderColor: borderColor,
                                      textPrimary: textPrimary,
                                      textSecondary: textSecondary,
                                    );
                                  },
                                ),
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

  Widget _buildEmptyState(Color textPrimary, Color textSecondary) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 64),
        child: Column(
          children: [
            const Icon(
              Icons.check_circle_outline_rounded,
              size: 56,
              color: AppColors.success,
            ),
            const SizedBox(height: AppSpacing.md),
            Text(
              'No Pending Outcomes',
              style: AppTypography.h3(color: textPrimary),
            ),
            const SizedBox(height: AppSpacing.xs),
            Text(
              "You're all caught up! Outcomes will appear here after calls complete.",
              style: AppTypography.bodyMedium(color: textSecondary),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPendingItemCard(
    BuildContext context,
    PendingDispositionItem item, {
    required Color surfaceColor,
    required Color borderColor,
    required Color textPrimary,
    required Color textSecondary,
  }) {
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppRadius.lg),
        side: BorderSide(color: borderColor),
      ),
      color: surfaceColor,
      child: InkWell(
        borderRadius: BorderRadius.circular(AppRadius.lg),
        onTap: () => DispositionBottomSheet.show(context, item: item),
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.lg),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Lead name, phone, duration badge
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          item.leadName,
                          style: AppTypography.h3(color: textPrimary),
                        ),
                        const SizedBox(height: 2),
                        Row(
                          children: [
                            const Icon(Icons.phone_rounded,
                                size: 14, color: AppColors.brandPrimary),
                            const SizedBox(width: 4),
                            Text(
                              item.phone,
                              style: AppTypography.bodyMediumEmphasis(
                                color: AppColors.brandPrimary,
                              ),
                            ),
                            if (item.city != null && item.city!.isNotEmpty) ...[
                              const SizedBox(width: 8),
                              Text('•', style: TextStyle(color: textSecondary)),
                              const SizedBox(width: 8),
                              const Icon(Icons.location_on_outlined,
                                  size: 14, color: AppColors.darkTextDisabled),
                              const SizedBox(width: 2),
                              Text(
                                item.city!,
                                style: AppTypography.caption(color: textSecondary),
                              ),
                            ],
                          ],
                        ),
                      ],
                    ),
                  ),

                  // Call duration badge
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: AppColors.infoSoft.withValues(alpha: 0.15),
                      borderRadius: BorderRadius.circular(AppRadius.pill),
                      border: Border.all(color: AppColors.info.withValues(alpha: 0.3)),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.timer_outlined, size: 14, color: AppColors.info),
                        const SizedBox(width: 4),
                        Text(
                          AutodialerFormatters.formatDurationClock(item.durationSeconds),
                          style: AppTypography.small(color: AppColors.info).copyWith(
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.md),
              const Divider(height: 1),
              const SizedBox(height: AppSpacing.sm),

              // Campaign & Call time
              Row(
                children: [
                  Expanded(
                    child: Text(
                      'Campaign: ${item.campaignName}',
                      style: AppTypography.caption(color: textSecondary),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  Text(
                    AutodialerFormatters.formatTimeOfDay(item.calledAt),
                    style: AppTypography.caption(color: textSecondary),
                  ),
                ],
              ),

              if (item.notes != null && item.notes!.trim().isNotEmpty) ...[
                const SizedBox(height: 6),
                Text(
                  'Note: ${item.notes}',
                  style: AppTypography.bodySmall(color: textSecondary),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ],

              const SizedBox(height: AppSpacing.sm),
              // Call to action
              Align(
                alignment: Alignment.centerRight,
                child: Text(
                  'Tap to set outcome →',
                  style: AppTypography.small(color: AppColors.brandPrimary).copyWith(
                    fontWeight: FontWeight.w700,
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
