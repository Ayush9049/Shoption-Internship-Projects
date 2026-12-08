import 'package:flutter/material.dart';

import 'package:flutter/services.dart';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:url_launcher/url_launcher.dart';

import '../../../../core/theme/app_colors.dart';

import '../../../../core/theme/app_dimensions.dart';

import '../../../../core/theme/app_typography.dart';

import '../../../autodialer/domain/models/lead_item.dart';

import '../../../autodialer/domain/services/native_dialer.dart';

import '../../../autodialer/presentation/providers/autodialer_providers.dart';

import '../../../autodialer/presentation/widgets/manual_call_outcome_bottom_sheet.dart';

import '../providers/missed_calls_provider.dart';

import '../../domain/services/call_categorisation_service.dart';

import '../widgets/call_categorisation_widgets.dart';



class MissedCallsScreen extends ConsumerStatefulWidget {

  const MissedCallsScreen({super.key});



  @override

  ConsumerState<MissedCallsScreen> createState() => _MissedCallsScreenState();

}



class _MissedCallsScreenState extends ConsumerState<MissedCallsScreen> {

  final TextEditingController _searchController = TextEditingController();



  @override

  void dispose() {

    _searchController.dispose();

    super.dispose();

  }



  @override

  Widget build(BuildContext context) {

    final state = ref.watch(missedCallsProvider);

    final notifier = ref.read(missedCallsProvider.notifier);



    final isDark = Theme.of(context).brightness == Brightness.dark;

    final backgroundColor = isDark ? const Color(0xFF0A0F18) : AppColors.lightBackground;

    final surfaceColor = isDark ? const Color(0xFF101726) : AppColors.lightSurface;

    final borderColor = isDark ? const Color(0xFF1E293B) : AppColors.lightBorder;

    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;

    final textSecondary = isDark ? const Color(0xFF94A3B8) : AppColors.lightTextSecondary;



    final filteredItems = state.filteredItems;



    return Scaffold(

      backgroundColor: backgroundColor,

      appBar: AppBar(

        backgroundColor: surfaceColor,

        elevation: 0,

        leading: IconButton(

          icon: const Icon(Icons.arrow_back_rounded),

          onPressed: () => Navigator.of(context).pop(),

        ),

        title: Column(

          crossAxisAlignment: CrossAxisAlignment.start,

          children: [

            Text(

              'Missed & Inbound Calls',

              style: AppTypography.h3(color: textPrimary).copyWith(fontWeight: FontWeight.w700),

            ),

            Text(

              '${state.unrespondedCount} waiting for callback',

              style: AppTypography.caption(color: AppColors.error),

            ),

          ],

        ),

        actions: [

          IconButton(

            icon: const Icon(Icons.refresh_rounded),

            tooltip: 'Refresh',

            onPressed: () => notifier.fetchMissedCalls(),

          ),

        ],

      ),

      body: Column(

        children: [

          // ─── Search & Tab Filters ──────────────────────────────────────

          Container(

            color: surfaceColor,

            padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),

            child: Column(

              children: [

                // Search field

                TextField(

                  controller: _searchController,

                  onChanged: (val) => notifier.setSearchQuery(val),

                  style: TextStyle(color: textPrimary, fontSize: 13),

                  decoration: InputDecoration(

                    hintText: 'Search by number or name...',

                    hintStyle: TextStyle(color: textSecondary, fontSize: 13),

                    prefixIcon: Icon(Icons.search_rounded, color: textSecondary, size: 20),

                    suffixIcon: _searchController.text.isNotEmpty

                        ? IconButton(

                            icon: const Icon(Icons.clear_rounded, size: 18),

                            onPressed: () {

                              _searchController.clear();

                              notifier.setSearchQuery('');

                            },

                          )

                        : null,

                    filled: true,

                    fillColor: backgroundColor,

                    contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),

                    border: OutlineInputBorder(

                      borderRadius: BorderRadius.circular(10),

                      borderSide: BorderSide(color: borderColor),

                    ),

                    enabledBorder: OutlineInputBorder(

                      borderRadius: BorderRadius.circular(10),

                      borderSide: BorderSide(color: borderColor),

                    ),

                    focusedBorder: OutlineInputBorder(

                      borderRadius: BorderRadius.circular(10),

                      borderSide: const BorderSide(color: AppColors.brandPrimary),

                    ),

                  ),

                ),

                const SizedBox(height: 12),



                // Tab Filter Pills

                Row(

                  children: [

                    _buildTabPill(

                      label: 'Unanswered',

                      count: state.unrespondedCount,

                      isSelected: state.activeTab == MissedFilterTab.unresponded,

                      onTap: () => notifier.setTab(MissedFilterTab.unresponded),

                      badgeColor: AppColors.error,

                      isDark: isDark,

                    ),

                    const SizedBox(width: 8),

                    _buildTabPill(

                      label: 'Called Back',

                      count: state.calledBackCount,

                      isSelected: state.activeTab == MissedFilterTab.calledBack,

                      onTap: () => notifier.setTab(MissedFilterTab.calledBack),

                      badgeColor: AppColors.success,

                      isDark: isDark,

                    ),

                    const SizedBox(width: 8),

                    _buildTabPill(

                      label: 'All (${state.items.length})',

                      isSelected: state.activeTab == MissedFilterTab.all,

                      onTap: () => notifier.setTab(MissedFilterTab.all),

                      isDark: isDark,

                    ),

                  ],

                ),

              ],

            ),

          ),

          const Divider(height: 1, thickness: 1),



          // ─── List Content ──────────────────────────────────────────────

          Expanded(

            child: state.isLoading

                ? const Center(child: CircularProgressIndicator())

                : RefreshIndicator(

                    onRefresh: () => notifier.fetchMissedCalls(),

                    child: filteredItems.isEmpty

                        ? _buildEmptyState(

                            isDark: isDark,

                            textPrimary: textPrimary,

                            textSecondary: textSecondary,

                            tab: state.activeTab,

                          )

                        : ListView.separated(

                            padding: const EdgeInsets.all(16),

                            itemCount: filteredItems.length,

                            separatorBuilder: (_, __) => const SizedBox(height: 10),

                            itemBuilder: (context, index) {

                              final item = filteredItems[index];

                              return _buildMissedCallCard(

                                context: context,

                                item: item,

                                surfaceColor: surfaceColor,

                                borderColor: borderColor,

                                textPrimary: textPrimary,

                                textSecondary: textSecondary,

                                isDark: isDark,

                              );

                            },

                          ),

                  ),

          ),

        ],

      ),

    );

  }



  Widget _buildTabPill({

    required String label,

    int? count,

    required bool isSelected,

    required VoidCallback onTap,

    Color? badgeColor,

    required bool isDark,

  }) {

    return GestureDetector(

      onTap: onTap,

      child: AnimatedContainer(

        duration: const Duration(milliseconds: 180),

        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),

        decoration: BoxDecoration(

          color: isSelected

              ? AppColors.brandPrimary.withValues(alpha: 0.18)

              : (isDark ? const Color(0xFF161F30) : const Color(0xFFF1F5F9)),

          borderRadius: BorderRadius.circular(20),

          border: Border.all(

            color: isSelected ? AppColors.brandPrimary : Colors.transparent,

            width: 1.2,

          ),

        ),

        child: Row(

          mainAxisSize: MainAxisSize.min,

          children: [

            Text(

              label,

              style: TextStyle(

                fontSize: 12,

                fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,

                color: isSelected

                    ? AppColors.brandPrimary

                    : (isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary),

              ),

            ),

            if (count != null && count > 0) ...[

              const SizedBox(width: 5),

              Container(

                padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),

                decoration: BoxDecoration(

                  color: badgeColor ?? AppColors.brandPrimary,

                  borderRadius: BorderRadius.circular(10),

                ),

                child: Text(

                  count.toString(),

                  style: const TextStyle(

                    fontSize: 10,

                    fontWeight: FontWeight.w700,

                    color: Colors.white,

                  ),

                ),

              ),

            ],

          ],

        ),

      ),

    );

  }



  Widget _buildMissedCallCard({

    required BuildContext context,

    required MissedCallItem item,

    required Color surfaceColor,

    required Color borderColor,

    required Color textPrimary,

    required Color textSecondary,

    required bool isDark,

  }) {

    final timeStr = _formatTimestamp(item.callTimestamp);



    return Container(

      padding: const EdgeInsets.all(14),

      decoration: BoxDecoration(

        color: surfaceColor,

        borderRadius: BorderRadius.circular(14),

        border: Border.all(

          color: item.isCalledBack ? borderColor : AppColors.error.withValues(alpha: 0.4),

          width: item.isCalledBack ? 1.0 : 1.3,

        ),

      ),

      child: Column(

        crossAxisAlignment: CrossAxisAlignment.start,

        children: [

          Row(

            crossAxisAlignment: CrossAxisAlignment.start,

            children: [

              // Status icon

              Container(

                width: 38,

                height: 38,

                decoration: BoxDecoration(

                  color: item.isCalledBack

                      ? AppColors.success.withValues(alpha: 0.14)

                      : AppColors.error.withValues(alpha: 0.14),

                  shape: BoxShape.circle,

                ),

                child: Icon(

                  item.isCalledBack ? Icons.call_made_rounded : Icons.call_missed_rounded,

                  color: item.isCalledBack ? AppColors.success : AppColors.error,

                  size: 20,

                ),

              ),

              const SizedBox(width: 12),



              // Caller Details

              Expanded(

                child: Column(

                  crossAxisAlignment: CrossAxisAlignment.start,

                  children: [

                    Row(

                      children: [

                        Expanded(

                          child: Text(

                            item.callerName,

                            style: TextStyle(

                              color: textPrimary,

                              fontSize: 14,

                              fontWeight: FontWeight.w700,

                            ),

                            maxLines: 1,

                            overflow: TextOverflow.ellipsis,

                          ),

                        ),

                        if (item.isCalledBack)

                          Container(

                            padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),

                            decoration: BoxDecoration(

                              color: AppColors.success.withValues(alpha: 0.15),

                              borderRadius: BorderRadius.circular(8),

                            ),

                            child: const Text(

                              'Called Back',

                              style: TextStyle(

                                fontSize: 10,

                                fontWeight: FontWeight.w700,

                                color: AppColors.success,

                              ),

                            ),

                          )

                        else

                          Container(

                            padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),

                            decoration: BoxDecoration(

                              color: AppColors.error.withValues(alpha: 0.15),

                              borderRadius: BorderRadius.circular(8),

                            ),

                            child: const Text(

                              'Unanswered',

                              style: TextStyle(

                                fontSize: 10,

                                fontWeight: FontWeight.w700,

                                color: AppColors.error,

                              ),

                            ),

                          ),

                      ],

                    ),

                    const SizedBox(height: 3),

                    Text(

                      item.phoneNumber,

                      style: TextStyle(

                        color: textSecondary,

                        fontSize: 12,

                        fontWeight: FontWeight.w500,

                      ),

                    ),

                    const SizedBox(height: 4),

                    Row(

                      children: [

                        Icon(Icons.access_time_rounded, size: 12, color: textSecondary),

                        const SizedBox(width: 4),

                        Text(

                          timeStr,

                          style: TextStyle(color: textSecondary, fontSize: 11),

                        ),

                        if (item.isFromDeviceTelephony) ...[

                          const SizedBox(width: 8),

                          Container(

                            padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),

                            decoration: BoxDecoration(

                              color: Colors.blue.withValues(alpha: 0.12),

                              borderRadius: BorderRadius.circular(6),

                            ),

                            child: const Text(

                              'Device SIM',

                              style: TextStyle(fontSize: 9, color: Colors.blue, fontWeight: FontWeight.w600),

                            ),

                          ),

                        ],

                      ],

                    ),

                    const SizedBox(height: 6),

                    CallCategorisationBadgeRow(

                      categorisation: CallCategorisationService.instance.resolveCategorisation(

                        contactPhone: item.phoneNumber,

                        leadName: item.callerName != item.phoneNumber ? item.callerName : null,

                      ),

                    ),

                  ],

                ),

              ),

            ],

          ),

          const SizedBox(height: 12),

          const Divider(height: 1, thickness: 0.8),

          const SizedBox(height: 10),



          // Action Buttons

          Row(

            children: [

              // WhatsApp Quick Action

              InkWell(

                onTap: () => _openWhatsApp(item.phoneNumber),

                borderRadius: BorderRadius.circular(8),

                child: Container(

                  padding: const EdgeInsets.all(8),

                  decoration: BoxDecoration(

                    color: const Color(0xFF25D366).withValues(alpha: 0.12),

                    borderRadius: BorderRadius.circular(8),

                    border: Border.all(color: const Color(0xFF25D366).withValues(alpha: 0.3)),

                  ),

                  child: const Icon(Icons.chat_bubble_outline_rounded, color: Color(0xFF25D366), size: 16),

                ),

              ),

              const SizedBox(width: 8),



              // Log Outcome button

              Expanded(

                flex: 2,

                child: OutlinedButton.icon(

                  icon: const Icon(Icons.assignment_outlined, size: 14),

                  label: const Text('Outcome', style: TextStyle(fontSize: 12)),

                  style: OutlinedButton.styleFrom(

                    foregroundColor: textPrimary,

                    side: BorderSide(color: borderColor),

                    padding: const EdgeInsets.symmetric(vertical: 8),

                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),

                  ),

                  onPressed: () => _openOutcomeBottomSheet(context, item),

                ),

              ),

              const SizedBox(width: 8),



              // Call Back button (Primary)

              Expanded(

                flex: 3,

                child: ElevatedButton.icon(

                  icon: const Icon(Icons.call_rounded, size: 15, color: Colors.white),

                  label: const Text(

                    'Call Back',

                    style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Colors.white),

                  ),

                  style: ElevatedButton.styleFrom(

                    backgroundColor: item.isCalledBack ? AppColors.brandPrimary : AppColors.success,

                    padding: const EdgeInsets.symmetric(vertical: 8),

                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),

                    elevation: 0,

                  ),

                  onPressed: () => _handleCallBack(context, item),

                ),

              ),

            ],

          ),

        ],

      ),

    );

  }



  Future<void> _handleCallBack(BuildContext context, MissedCallItem item) async {

    final notifier = ref.read(missedCallsProvider.notifier);

    final messenger = ScaffoldMessenger.of(context);



    // 1. Copy phone number to clipboard

    await Clipboard.setData(ClipboardData(text: item.phoneNumber));



    // 2. Launch phone dialer

    try {

      final dialer = ref.read(nativeDialerProvider);

      await dialer.openDialer(item.phoneNumber);

      notifier.markAsCalledBack(item.phoneNumber);

      messenger.showSnackBar(

        SnackBar(

          content: Text('Dialing ${item.phoneNumber} • Marked as Called Back'),

          backgroundColor: AppColors.success,

          duration: const Duration(seconds: 2),

        ),

      );

    } catch (_) {

      messenger.showSnackBar(

        SnackBar(

          content: Text('Copied ${item.phoneNumber} to clipboard'),

          duration: const Duration(seconds: 2),

        ),

      );

    }



    // 3. Prompt outcome dialog

    if (!mounted) return;

    await _openOutcomeBottomSheet(context, item);

  }



  Future<void> _openOutcomeBottomSheet(BuildContext context, MissedCallItem item) async {

    final notifier = ref.read(missedCallsProvider.notifier);



    // Synthetic lead representation for standalone outcome

    final dummyLead = LeadItem(

      id: -1,

      firstName: item.callerName,

      phone: item.phoneNumber,

      status: 'missed',

      tags: const [],

    );



    final result = await ManualCallOutcomeBottomSheet.show(

      context,

      lead: dummyLead,

      campaignId: 0,

      stages: const [],

    );



    if (result != null) {

      notifier.markAsCalledBack(

        item.phoneNumber,

        disposition: result.disposition,

        notes: result.notes,

      );

    }

  }



  Future<void> _openWhatsApp(String phone) async {

    final clean = phone.replaceAll(RegExp(r'[^\d]'), '');

    final url = Uri.parse('https://wa.me/$clean');

    if (await canLaunchUrl(url)) {

      await launchUrl(url, mode: LaunchMode.externalApplication);

    }

  }



  String _formatTimestamp(DateTime dt) {

    final now = DateTime.now();

    final diff = now.difference(dt);



    if (diff.inMinutes < 1) return 'Just now';

    if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';

    if (diff.inHours < 24) return '${diff.inHours}h ago';



    final monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    final hour = dt.hour % 12 == 0 ? 12 : dt.hour % 12;

    final ampm = dt.hour >= 12 ? 'PM' : 'AM';

    final minuteStr = dt.minute.toString().padLeft(2, '0');

    return '${dt.day} ${monthNames[dt.month - 1]}, $hour:$minuteStr $ampm';

  }



  Widget _buildEmptyState({

    required bool isDark,

    required Color textPrimary,

    required Color textSecondary,

    required MissedFilterTab tab,

  }) {

    String message = 'No missed calls found';

    String subtitle = 'All incoming calls have been answered or called back.';



    if (tab == MissedFilterTab.unresponded) {

      message = '🎉 All Caught Up!';

      subtitle = 'You have zero unanswered missed calls. Great job!';

    } else if (tab == MissedFilterTab.calledBack) {

      message = 'No called-back records';

      subtitle = 'Calls you follow up on will appear here.';

    }



    return Center(

      child: SingleChildScrollView(

        child: Column(

          mainAxisAlignment: MainAxisAlignment.center,

          children: [

            Container(

              width: 64,

              height: 64,

              decoration: BoxDecoration(

                color: AppColors.brandPrimary.withValues(alpha: 0.12),

                shape: BoxShape.circle,

              ),

              child: const Icon(

                Icons.check_circle_outline_rounded,

                color: AppColors.brandPrimary,

                size: 32,

              ),

            ),

            const SizedBox(height: 16),

            Text(

              message,

              style: TextStyle(

                color: textPrimary,

                fontSize: 16,

                fontWeight: FontWeight.w700,

              ),

            ),

            const SizedBox(height: 6),

            Padding(

              padding: const EdgeInsets.symmetric(horizontal: 40),

              child: Text(

                subtitle,

                style: TextStyle(

                  color: textSecondary,

                  fontSize: 12,

                ),

                textAlign: TextAlign.center,

              ),

            ),

          ],

        ),

      ),

    );

  }

}



