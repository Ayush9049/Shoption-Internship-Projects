import 'package:flutter/material.dart';

import '../../../../core/theme/app_colors.dart';

import '../../../../core/theme/app_dimensions.dart';

import '../../../../core/theme/app_typography.dart';

import '../../domain/models/tracking_models.dart';

import '../../domain/utils/tracking_formatters.dart';

import '../../domain/services/call_categorisation_service.dart';

import '../../domain/models/call_categorisation.dart';

import 'call_categorisation_widgets.dart';

import 'call_recording_player.dart';

import 'recording_analysis_bottom_sheet.dart';



class TrackingCallLogCard extends StatefulWidget {

  final TrackingCallLogItem item;



  const TrackingCallLogCard({

    super.key,

    required this.item,

  });



  @override

  State<TrackingCallLogCard> createState() => _TrackingCallLogCardState();

}



class _TrackingCallLogCardState extends State<TrackingCallLogCard> {

  bool _isPlayerExpanded = false;



  @override

  Widget build(BuildContext context) {

    final item = widget.item;

    final isDark = Theme.of(context).brightness == Brightness.dark;

    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;

    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;

    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;

    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;



    final isIncoming = item.direction == 'incoming';

    final isAnswered = item.status == 'completed';

    final isMissed = isIncoming && !isAnswered;

    final isOutgoingNotAnswered = !isIncoming && !isAnswered;



    // Accent color & icon

    final Color accentColor = item.accentColor;

    final IconData icon = item.iconData;



    // Time in fixed IST

    final timeStr = TrackingFormatters.formatCallTimestamp(item.callTimestamp);

    final timeOnly = TrackingFormatters.formatTimeOnly(item.callTimestamp);



    final hasAudioUrl = item.recordingUrl != null && item.recordingUrl!.isNotEmpty;



    final categorisation = CallCategorisationService.instance.resolveCategorisation(

      contactPhone: item.phoneNumber,

      callId: item.id.toString(),

      timestamp: item.callTimestamp,

      callSource: item.callSource,

      backendContactType: item.contactType,

      backendPhoneType: item.phoneType,

      backendColleagueName: item.colleagueName,

      backendColleagueDesignation: item.colleagueDesignation,

      leadName: item.leadName,

      campaignName: item.campaignName,

    );



    return Container(

      margin: const EdgeInsets.only(bottom: AppSpacing.sm),

      decoration: BoxDecoration(

        color: surfaceColor,

        borderRadius: BorderRadius.circular(AppRadius.md),

        border: Border.all(color: borderColor),

      ),

      clipBehavior: Clip.antiAlias,

      child: IntrinsicHeight(

        child: Row(

          crossAxisAlignment: CrossAxisAlignment.stretch,

          children: [

            // ─── 4px Colored Left Border ─────────────────────────────────────

            Container(

              width: 4,

              color: accentColor,

            ),



            // ─── Main Content ────────────────────────────────────────────────

            Expanded(

              child: Padding(

                padding: const EdgeInsets.all(AppSpacing.md),

                child: Column(

                  crossAxisAlignment: CrossAxisAlignment.start,

                  children: [

                    Row(

                      crossAxisAlignment: CrossAxisAlignment.start,

                      children: [

                        // Round Icon container

                        Container(

                          width: 36,

                          height: 36,

                          decoration: BoxDecoration(

                            color: accentColor.withValues(alpha: 0.12),

                            shape: BoxShape.circle,

                          ),

                          child: Icon(icon, color: accentColor, size: 20),

                        ),

                        const SizedBox(width: AppSpacing.md),



                        // Phone number, time and details

                        Expanded(

                          child: Column(

                            crossAxisAlignment: CrossAxisAlignment.start,

                            children: [

                              // Phone Number, Same Company Tag, & Auto-dialer tag

                              Wrap(

                                spacing: 6,

                                runSpacing: 4,

                                crossAxisAlignment: WrapCrossAlignment.center,

                                children: [

                                  if (categorisation.colleagueName != null && categorisation.colleagueName!.isNotEmpty) ...[

                                    Text(

                                      categorisation.colleagueName!,

                                      style: AppTypography.bodyMediumEmphasis(color: textPrimary).copyWith(

                                        fontWeight: FontWeight.w700,

                                      ),

                                    ),

                                    Text(

                                      item.phoneNumber,

                                      style: AppTypography.caption(color: textSecondary),

                                    ),

                                  ] else if (categorisation.leadName != null && categorisation.leadName!.isNotEmpty && !categorisation.leadName!.startsWith('Lead #')) ...[

                                    Text(

                                      categorisation.leadName!,

                                      style: AppTypography.bodyMediumEmphasis(color: textPrimary).copyWith(

                                        fontWeight: FontWeight.w700,

                                      ),

                                    ),

                                    Text(

                                      item.phoneNumber,

                                      style: AppTypography.caption(color: textSecondary),

                                    ),

                                  ] else ...[

                                    Text(

                                      item.phoneNumber,

                                      style: AppTypography.bodyMediumEmphasis(color: textPrimary).copyWith(

                                        fontWeight: FontWeight.w700,

                                      ),

                                    ),

                                  ],



                                  if (item.callSource == 'auto_dialer') ...[

                                    const SizedBox(width: 8),

                                    Container(

                                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),

                                      decoration: BoxDecoration(

                                        color: AppColors.brandPrimary.withValues(alpha: 0.12),

                                        borderRadius: BorderRadius.circular(AppRadius.pill),

                                        border: Border.all(

                                          color: AppColors.brandPrimary.withValues(alpha: 0.25),

                                        ),

                                      ),

                                      child: const Text(

                                        'Auto-dialer',

                                        style: TextStyle(

                                          fontSize: 10,

                                          fontWeight: FontWeight.w600,

                                          color: AppColors.brandPrimary,

                                        ),

                                      ),

                                    ),

                                  ],

                                ],

                              ),

                              const SizedBox(height: 2),



                              // Date & Time in IST

                              Text(

                                timeStr,

                                style: AppTypography.caption(color: textSecondary),

                              ),

                              const SizedBox(height: 6),



                              // Enterprise Call Categorisation Badges

                              CallCategorisationBadgeRow(categorisation: categorisation),

                              const SizedBox(height: 6),



                              // Status Specific Description & Badges

                              if (isAnswered)

                                Text(

                                  TrackingFormatters.formatCallDuration(item.durationSeconds),

                                  style: AppTypography.caption(color: textPrimary).copyWith(

                                    fontWeight: FontWeight.w600,

                                  ),

                                )

                              else if (isOutgoingNotAnswered)

                                Wrap(

                                  spacing: 6,

                                  crossAxisAlignment: WrapCrossAlignment.center,

                                  children: [

                                    Text(

                                      'Dialed at $timeOnly',

                                      style: AppTypography.caption(color: textSecondary),

                                    ),

                                    if (item.notConnectedReason != null && item.notConnectedReason!.isNotEmpty)

                                      Container(

                                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),

                                        decoration: BoxDecoration(

                                          color: AppColors.chartPurple.withValues(alpha: 0.12),

                                          borderRadius: BorderRadius.circular(AppRadius.compact),

                                          border: Border.all(

                                            color: AppColors.chartPurple.withValues(alpha: 0.3),

                                          ),

                                        ),

                                        child: Text(

                                          item.notConnectedReason!,

                                          style: const TextStyle(

                                            fontSize: 10,

                                            fontWeight: FontWeight.w600,

                                            color: AppColors.chartPurple,

                                          ),

                                        ),

                                      ),

                                  ],

                                )

                              else if (isMissed)

                                Wrap(

                                  spacing: 6,

                                  crossAxisAlignment: WrapCrossAlignment.center,

                                  children: [

                                    Text(

                                      'Missed at $timeOnly',

                                      style: AppTypography.caption(color: textSecondary),

                                    ),

                                    if (item.responded != null)

                                      Container(

                                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),

                                        decoration: BoxDecoration(

                                          color: item.responded == true

                                              ? AppColors.successSoft.withValues(alpha: 0.15)

                                              : AppColors.errorSoft.withValues(alpha: 0.15),

                                          borderRadius: BorderRadius.circular(AppRadius.compact),

                                          border: Border.all(

                                            color: item.responded == true

                                                ? AppColors.success.withValues(alpha: 0.3)

                                                : AppColors.error.withValues(alpha: 0.3),

                                          ),

                                        ),

                                        child: Text(

                                          item.responded == true ? 'Responded' : 'Unresponded',

                                          style: TextStyle(

                                            fontSize: 10,

                                            fontWeight: FontWeight.w600,

                                            color: item.responded == true

                                                ? AppColors.success

                                                : AppColors.error,

                                          ),

                                        ),

                                      ),

                                  ],

                                ),

                            ],

                          ),

                        ),

                      ],

                    ),



                    // ─── Recording Action Buttons ────────────────────────────────

                    if (item.hasRecording) ...[

                      const SizedBox(height: AppSpacing.sm),

                      const Divider(height: 1),

                      const SizedBox(height: AppSpacing.xs),

                      Row(

                        mainAxisAlignment: MainAxisAlignment.end,

                        children: [

                          // 1. Play Recording Toggle Button

                          InkWell(

                            borderRadius: BorderRadius.circular(AppRadius.compact),

                            onTap: () {

                              setState(() {

                                _isPlayerExpanded = !_isPlayerExpanded;

                              });

                            },

                            child: Padding(

                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),

                              child: Row(

                                mainAxisSize: MainAxisSize.min,

                                children: [

                                  Icon(

                                    _isPlayerExpanded

                                        ? Icons.stop_circle_outlined

                                        : Icons.play_circle_fill_rounded,

                                    size: 16,

                                    color: AppColors.brandPrimary,

                                  ),

                                  const SizedBox(width: 4),

                                  Text(

                                    _isPlayerExpanded ? 'Hide Player' : 'Play',

                                    style: AppTypography.small(color: AppColors.brandPrimary).copyWith(

                                      fontWeight: FontWeight.w600,

                                    ),

                                  ),

                                ],

                              ),

                            ),

                          ),

                          const SizedBox(width: AppSpacing.sm),



                          // 2. Analyze Button

                          InkWell(

                            borderRadius: BorderRadius.circular(AppRadius.compact),

                            onTap: () {

                              RecordingAnalysisBottomSheet.show(context, item: item);

                            },

                            child: Container(

                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),

                              decoration: BoxDecoration(

                                gradient: LinearGradient(

                                  colors: [

                                    AppColors.chartPurple.withValues(alpha: 0.18),

                                    AppColors.brandPrimary.withValues(alpha: 0.18),

                                  ],

                                ),

                                borderRadius: BorderRadius.circular(AppRadius.compact),

                                border: Border.all(

                                  color: AppColors.chartPurple.withValues(alpha: 0.35),

                                ),

                              ),

                              child: Row(

                                mainAxisSize: MainAxisSize.min,

                                children: [

                                  const Icon(

                                    Icons.auto_awesome_rounded,

                                    size: 13,

                                    color: AppColors.chartPurple,

                                  ),

                                  const SizedBox(width: 4),

                                  Text(

                                    'Analyze',

                                    style: AppTypography.small(color: AppColors.chartPurple).copyWith(

                                      fontWeight: FontWeight.w700,

                                    ),

                                  ),

                                ],

                              ),

                            ),

                          ),

                        ],

                      ),



                      // ─── Inline Audio Player (when expanded) ───────────────────

                      if (_isPlayerExpanded && hasAudioUrl) ...[

                        const SizedBox(height: AppSpacing.xs),

                        CallRecordingPlayer(

                          recordingUrl: item.recordingUrl!,

                          title: 'Recording • ${item.phoneNumber}',

                          onClose: () {

                            setState(() => _isPlayerExpanded = false);

                          },

                        ),

                      ],

                    ],

                  ],

                ),

              ),

            ),

          ],

        ),

      ),

    );

  }

}

