import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../domain/models/lead_item.dart';
import 'lead_card.dart';

/// LeadLens Enterprise — Kanban Board View
///
/// Multi-column Kanban board displaying leads grouped into 4 columns:
/// 1. Assigned (fresh leads)
/// 2. Retry Pending (scheduled for retry)
/// 3. Call Done (connected/disposed)
/// 4. Failed / Exhausted (unreachable/exhausted)
class KanbanBoardView extends StatelessWidget {
  final LeadKanbanData data;
  final Future<void> Function() onRefresh;

  const KanbanBoardView({
    super.key,
    required this.data,
    required this.onRefresh,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;
    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;

    final columnsConfig = [
      _KanbanColumnConfig(
        id: 'assigned',
        label: 'Assigned',
        color: AppColors.info,
        icon: Icons.person_pin_rounded,
        column: data.assignedColumn,
      ),
      _KanbanColumnConfig(
        id: 'retry_pending',
        label: 'Retry Pending',
        color: AppColors.warning,
        icon: Icons.replay_rounded,
        column: data.retryPendingColumn,
      ),
      _KanbanColumnConfig(
        id: 'missed',
        label: 'Missed',
        color: AppColors.error,
        icon: Icons.phone_missed_rounded,
        column: data.missedColumn,
      ),
      _KanbanColumnConfig(
        id: 'call_done',
        label: 'Called',
        color: AppColors.success,
        icon: Icons.check_circle_outline_rounded,
        column: data.callDoneColumn,
      ),
      _KanbanColumnConfig(
        id: 'failed',
        label: 'Failed',
        color: AppColors.error,
        icon: Icons.cancel_outlined,
        column: data.failedColumn,
      ),
    ];

    return DefaultTabController(
      length: columnsConfig.length,
      child: Column(
        children: [
          // ─── Kanban Column Tabs Bar ─────────────────────────────────────
          Container(
            decoration: BoxDecoration(
              color: surfaceColor,
              border: Border(
                bottom: BorderSide(color: borderColor),
              ),
            ),
            child: TabBar(
              isScrollable: false,
              tabAlignment: TabAlignment.fill,
              labelPadding: const EdgeInsets.symmetric(horizontal: 4),
              indicatorColor: AppColors.brandPrimary,
              indicatorWeight: 3,
              labelColor: AppColors.brandPrimary,
              unselectedLabelColor: textSecondary,
              tabs: columnsConfig.map((col) {
                return Tab(
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Flexible(
                        child: Text(
                          col.label,
                          style: AppTypography.caption(color: textPrimary).copyWith(
                            fontWeight: FontWeight.w600,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      const SizedBox(width: 4),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                        decoration: BoxDecoration(
                          color: col.color.withValues(alpha: 0.15),
                          borderRadius: BorderRadius.circular(AppRadius.pill),
                          border: Border.all(
                            color: col.color.withValues(alpha: 0.35),
                          ),
                        ),
                        child: Text(
                          '${col.column.count}',
                          style: TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.w700,
                            color: col.color,
                          ),
                        ),
                      ),
                    ],
                  ),
                );
              }).toList(),
            ),
          ),

          // ─── Column Pages ───────────────────────────────────────────────
          Expanded(
            child: TabBarView(
              children: columnsConfig.map((col) {
                return _buildColumnView(
                  context: context,
                  config: col,
                  isDark: isDark,
                  textPrimary: textPrimary,
                  textSecondary: textSecondary,
                  surfaceColor: surfaceColor,
                  borderColor: borderColor,
                );
              }).toList(),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildColumnView({
    required BuildContext context,
    required _KanbanColumnConfig config,
    required bool isDark,
    required Color textPrimary,
    required Color textSecondary,
    required Color surfaceColor,
    required Color borderColor,
  }) {
    final leads = config.column.leads;

    return RefreshIndicator(
      onRefresh: onRefresh,
      color: AppColors.brandPrimary,
      child: leads.isEmpty
          ? LayoutBuilder(
              builder: (context, constraints) {
                return SingleChildScrollView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  child: ConstrainedBox(
                    constraints: BoxConstraints(minHeight: constraints.maxHeight),
                    child: Center(
                      child: Padding(
                        padding: const EdgeInsets.all(AppSpacing.xl),
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Container(
                              width: 56,
                              height: 56,
                              decoration: BoxDecoration(
                                color: config.color.withValues(alpha: 0.10),
                                shape: BoxShape.circle,
                              ),
                              child: Icon(
                                config.icon,
                                size: 28,
                                color: config.color,
                              ),
                            ),
                            const SizedBox(height: AppSpacing.md),
                            Text(
                              'No ${config.label.toLowerCase()} leads',
                              style: AppTypography.bodyMediumEmphasis(color: textPrimary),
                              textAlign: TextAlign.center,
                            ),
                            const SizedBox(height: AppSpacing.xs),
                            Text(
                              'Leads in this stage will appear here.',
                              style: AppTypography.caption(color: textSecondary),
                              textAlign: TextAlign.center,
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                );
              },
            )
          : ListView.builder(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.all(AppSpacing.md),
              itemCount: leads.length,
              itemBuilder: (context, index) {
                return LeadCard(
                  key: ValueKey(leads[index].id),
                  lead: leads[index],
                );
              },
            ),
    );
  }
}

class _KanbanColumnConfig {
  final String id;
  final String label;
  final Color color;
  final IconData icon;
  final LeadKanbanColumn column;

  const _KanbanColumnConfig({
    required this.id,
    required this.label,
    required this.color,
    required this.icon,
    required this.column,
  });
}
