import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../../core/widgets/app_error_view.dart';
import '../../domain/models/tracking_models.dart';
import '../../domain/utils/tracking_formatters.dart';
import '../providers/tracking_providers.dart';
import 'call_recording_player.dart';
import '../../domain/services/call_categorisation_service.dart';
import '../../domain/models/call_categorisation.dart';
import 'call_categorisation_widgets.dart';

class RecordingAnalysisBottomSheet extends ConsumerStatefulWidget {
  final TrackingCallLogItem item;

  const RecordingAnalysisBottomSheet({
    super.key,
    required this.item,
  });

  static Future<void> show(BuildContext context, {required TrackingCallLogItem item}) {
    return showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => RecordingAnalysisBottomSheet(item: item),
    );
  }

  @override
  ConsumerState<RecordingAnalysisBottomSheet> createState() =>
      _RecordingAnalysisBottomSheetState();
}

class _RecordingAnalysisBottomSheetState
    extends ConsumerState<RecordingAnalysisBottomSheet> {
  bool _isLoading = true;
  TrackingRecordingAnalysis? _analysis;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    _fetchAnalysis();
  }

  Future<void> _fetchAnalysis() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final repo = ref.read(trackingRepositoryProvider);
      final result = await repo.getRecordingAnalysis(
        widget.item.id,
        recordingUrl: widget.item.recordingUrl,
      );

      if (mounted) {
        setState(() {
          _analysis = result;
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage = e.toString();
          _isLoading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surfaceColor = isDark ? AppColors.darkSurface : AppColors.lightSurface;
    final elevatedColor = isDark ? AppColors.darkElevatedSurface : AppColors.lightElevatedSurface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    final formattedTime = TrackingFormatters.formatCallTimestamp(widget.item.callTimestamp);

    final categorisation = CallCategorisationService.instance.resolveCategorisation(
      contactPhone: widget.item.phoneNumber,
      callId: widget.item.id.toString(),
      timestamp: widget.item.callTimestamp,
      callSource: widget.item.callSource,
    );

    return Container(
      constraints: BoxConstraints(
        maxHeight: MediaQuery.of(context).size.height * 0.88,
      ),
      decoration: BoxDecoration(
        color: surfaceColor,
        borderRadius: const BorderRadius.vertical(
          top: Radius.circular(AppRadius.lg),
        ),
        border: Border.all(color: borderColor),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          // ─── Drag Handle ───────────────────────────────────────────────
          const SizedBox(height: AppSpacing.sm),
          Center(
            child: Container(
              width: 38,
              height: 4,
              decoration: BoxDecoration(
                color: textSecondary.withValues(alpha: 0.3),
                borderRadius: BorderRadius.circular(AppRadius.pill),
              ),
            ),
          ),
          const SizedBox(height: AppSpacing.sm),

          // ─── Modal Header ──────────────────────────────────────────────
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
            child: Row(
              children: [
                Container(
                  width: 36,
                  height: 36,
                  decoration: BoxDecoration(
                    color: AppColors.brandPrimary.withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(AppRadius.compact),
                  ),
                  child: const Icon(
                    Icons.auto_awesome_rounded,
                    color: AppColors.brandPrimary,
                    size: 20,
                  ),
                ),
                const SizedBox(width: AppSpacing.md),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Flexible(
                            child: Text(
                              'Recording AI Analysis',
                              style: AppTypography.bodyLarge(color: textPrimary).copyWith(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                          if (categorisation.connectedTo == CallContactType.colleague) ...[
                            const SizedBox(width: 8),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                              decoration: BoxDecoration(
                                color: AppColors.chartPurple.withValues(alpha: 0.15),
                                borderRadius: BorderRadius.circular(AppRadius.pill),
                                border: Border.all(color: AppColors.chartPurple.withValues(alpha: 0.4)),
                              ),
                              child: const Text(
                                'Same Company Colleague',
                                style: TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.chartPurple,
                                ),
                              ),
                            ),
                          ],
                        ],
                      ),
                      Text(
                        categorisation.colleagueName != null ? '${categorisation.colleagueName} • ${widget.item.phoneNumber} • $formattedTime' : '${widget.item.phoneNumber} • $formattedTime',
                        style: AppTypography.caption(color: textSecondary),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.close_rounded),
                  tooltip: 'Close',
                  color: textSecondary,
                  onPressed: () => Navigator.of(context).pop(),
                ),
              ],
            ),
          ),
          const Divider(height: 1),

          // ─── Call Categorisation Detail Card ───────────────────────────
          Padding(
            padding: const EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.md, AppSpacing.lg, 0),
            child: CallCategorisationDetailCard(categorisation: categorisation),
          ),

          // ─── Modal Body ────────────────────────────────────────────────
          Flexible(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(AppSpacing.lg),
              child: _buildContent(
                isDark: isDark,
                surfaceColor: surfaceColor,
                elevatedColor: elevatedColor,
                borderColor: borderColor,
                textPrimary: textPrimary,
                textSecondary: textSecondary,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildContent({
    required bool isDark,
    required Color surfaceColor,
    required Color elevatedColor,
    required Color borderColor,
    required Color textPrimary,
    required Color textSecondary,
  }) {
    if (_isLoading) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: AppSpacing.xl),
        child: Column(
          children: [
            const SizedBox(
              width: 42,
              height: 42,
              child: CircularProgressIndicator(
                strokeWidth: 3,
                valueColor: AlwaysStoppedAnimation<Color>(AppColors.brandPrimary),
              ),
            ),
            const SizedBox(height: AppSpacing.base),
            Text(
              'Analyzing call recording with AI...',
              style: AppTypography.bodyMediumEmphasis(color: textPrimary),
            ),
            const SizedBox(height: AppSpacing.xs),
            Text(
              'Extracting speech, detecting regional language, and scoring sentiment',
              style: AppTypography.caption(color: textSecondary),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      );
    }

    if (_errorMessage != null) {
      return AppErrorView(
        title: 'Analysis Failed',
        message: _errorMessage!,
        onRetry: _fetchAnalysis,
      );
    }

    final analysis = _analysis;
    if (analysis == null) {
      return const SizedBox.shrink();
    }

    final sentiment = analysis.sentimentAnalysis;
    final timing = analysis.timing;

    // Overall sentiment badge styling
    Color sentimentColor = AppColors.brandPrimary;
    IconData sentimentIcon = Icons.sentiment_satisfied_rounded;
    final overallLower = sentiment.overallSentiment.toLowerCase();
    if (overallLower.contains('pos')) {
      sentimentColor = AppColors.success;
      sentimentIcon = Icons.sentiment_very_satisfied_rounded;
    } else if (overallLower.contains('neg')) {
      sentimentColor = AppColors.error;
      sentimentIcon = Icons.sentiment_very_dissatisfied_rounded;
    } else if (overallLower.contains('neut')) {
      sentimentColor = AppColors.warning;
      sentimentIcon = Icons.sentiment_neutral_rounded;
    }

    final recUrl = widget.item.recordingUrl ?? analysis.sourceUrl;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // ─── 1. Embedded Recording Audio Player ───────────────────────────
        if (recUrl.isNotEmpty) ...[
          CallRecordingPlayer(
            recordingUrl: recUrl,
            title: analysis.filename.isNotEmpty ? analysis.filename : 'Call Audio Recording',
          ),
          const SizedBox(height: AppSpacing.lg),
        ],

        // ─── 2. Sentiment & Language Overview Row ────────────────────────
        Row(
          children: [
            // Overall Sentiment Badge
            Expanded(
              child: Container(
                padding: const EdgeInsets.all(AppSpacing.md),
                decoration: BoxDecoration(
                  color: sentimentColor.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(AppRadius.md),
                  border: Border.all(color: sentimentColor.withValues(alpha: 0.3)),
                ),
                child: Row(
                  children: [
                    Icon(sentimentIcon, color: sentimentColor, size: 28),
                    const SizedBox(width: AppSpacing.sm),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Overall Sentiment',
                          style: AppTypography.caption(color: textSecondary),
                        ),
                        Text(
                          sentiment.overallSentiment,
                          style: AppTypography.bodyMediumEmphasis(color: sentimentColor).copyWith(
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(width: AppSpacing.md),

            // Language Detected Badge
            Expanded(
              child: Container(
                padding: const EdgeInsets.all(AppSpacing.md),
                decoration: BoxDecoration(
                  color: elevatedColor,
                  borderRadius: BorderRadius.circular(AppRadius.md),
                  border: Border.all(color: borderColor),
                ),
                child: Row(
                  children: [
                    const Icon(
                      Icons.translate_rounded,
                      color: AppColors.chartPurple,
                      size: 28,
                    ),
                    const SizedBox(width: AppSpacing.sm),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Text(
                                'Language',
                                style: AppTypography.caption(color: textSecondary),
                              ),
                              if (analysis.autoDetected) ...[
                                const SizedBox(width: 4),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 1),
                                  decoration: BoxDecoration(
                                    color: AppColors.brandPrimary.withValues(alpha: 0.15),
                                    borderRadius: BorderRadius.circular(AppRadius.compact),
                                  ),
                                  child: Text(
                                    'AUTO',
                                    style: TextStyle(
                                      fontSize: 8,
                                      fontWeight: FontWeight.bold,
                                      color: AppColors.brandPrimary,
                                    ),
                                  ),
                                ),
                              ],
                            ],
                          ),
                          Text(
                            '${analysis.detectedLanguage} (${analysis.languageCode})',
                            style: AppTypography.bodyMediumEmphasis(color: textPrimary).copyWith(
                              fontWeight: FontWeight.w700,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: AppSpacing.lg),

        // ─── 3. AI Summary (when returned by model) ──────────────────────
        if (sentiment.summary50Words.trim().isNotEmpty) ...[
          Container(
            padding: const EdgeInsets.all(AppSpacing.base),
            decoration: BoxDecoration(
              color: elevatedColor,
              borderRadius: BorderRadius.circular(AppRadius.md),
              border: Border.all(color: borderColor),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(
                      Icons.format_quote_rounded,
                      size: 18,
                      color: AppColors.brandPrimary,
                    ),
                    const SizedBox(width: 6),
                    Text(
                      'AI Summary',
                      style: AppTypography.bodyMediumEmphasis(color: textPrimary).copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: AppSpacing.sm),
                Text(
                  sentiment.summary50Words.trim(),
                  style: AppTypography.bodyMedium(color: textPrimary).copyWith(
                    height: 1.5,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.lg),
        ],

        // ─── 4. Call Insights (Customer Sentiment, Agent Tone, Resolution) ─
        if (sentiment.customerSentiment.trim().isNotEmpty ||
            sentiment.agentTone.trim().isNotEmpty ||
            sentiment.resolutionStatus.trim().isNotEmpty) ...[
          Container(
            padding: const EdgeInsets.all(AppSpacing.base),
            decoration: BoxDecoration(
              color: surfaceColor,
              borderRadius: BorderRadius.circular(AppRadius.md),
              border: Border.all(color: borderColor),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Assessment Breakdown',
                  style: AppTypography.bodyMediumEmphasis(color: textPrimary).copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                if (sentiment.customerSentiment.trim().isNotEmpty) ...[
                  const SizedBox(height: AppSpacing.md),
                  _buildInsightRow(
                    icon: Icons.person_outline_rounded,
                    iconColor: AppColors.brandPrimary,
                    label: 'Customer Sentiment',
                    value: sentiment.customerSentiment.trim(),
                    textPrimary: textPrimary,
                    textSecondary: textSecondary,
                  ),
                ],
                if (sentiment.agentTone.trim().isNotEmpty) ...[
                  if (sentiment.customerSentiment.trim().isNotEmpty)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: AppSpacing.sm),
                      child: Divider(height: 1),
                    ),
                  _buildInsightRow(
                    icon: Icons.support_agent_rounded,
                    iconColor: AppColors.chartSecondary,
                    label: 'Agent Tone',
                    value: sentiment.agentTone.trim(),
                    textPrimary: textPrimary,
                    textSecondary: textSecondary,
                  ),
                ],
                if (sentiment.resolutionStatus.trim().isNotEmpty) ...[
                  if (sentiment.customerSentiment.trim().isNotEmpty ||
                      sentiment.agentTone.trim().isNotEmpty)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: AppSpacing.sm),
                      child: Divider(height: 1),
                    ),
                  _buildInsightRow(
                    icon: Icons.task_alt_rounded,
                    iconColor: AppColors.success,
                    label: 'Resolution Status',
                    value: sentiment.resolutionStatus.trim(),
                    textPrimary: textPrimary,
                    textSecondary: textSecondary,
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.lg),
        ],

        // ─── 5. Transcribed Speech (STT Result) ──────────────────────────
        if (analysis.formattedTranscript?.trim().isNotEmpty == true ||
            analysis.transcriptText?.trim().isNotEmpty == true) ...[
          Builder(
            builder: (context) {
              final transcript = analysis.formattedTranscript?.trim().isNotEmpty == true
                  ? analysis.formattedTranscript!.trim()
                  : analysis.transcriptText!.trim();

              return Container(
                padding: const EdgeInsets.all(AppSpacing.base),
                decoration: BoxDecoration(
                  color: elevatedColor,
                  borderRadius: BorderRadius.circular(AppRadius.md),
                  border: Border.all(color: borderColor),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Row(
                          children: [
                            const Icon(
                              Icons.record_voice_over_rounded,
                              size: 18,
                              color: AppColors.chartPurple,
                            ),
                            const SizedBox(width: 8),
                            Text(
                              'Transcribed Speech',
                              style: AppTypography.bodyMediumEmphasis(color: textPrimary).copyWith(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ],
                        ),
                        InkWell(
                          onTap: () {
                            Clipboard.setData(ClipboardData(text: transcript));
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(
                                content: Text('Transcript copied to clipboard'),
                                duration: Duration(seconds: 2),
                              ),
                            );
                          },
                          borderRadius: BorderRadius.circular(AppRadius.compact),
                          child: Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(
                                  Icons.copy_rounded,
                                  size: 14,
                                  color: AppColors.brandPrimary,
                                ),
                                const SizedBox(width: 4),
                                Text(
                                  'Copy',
                                  style: AppTypography.caption(color: AppColors.brandPrimary).copyWith(
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: AppSpacing.sm),
                    Container(
                      constraints: const BoxConstraints(maxHeight: 200),
                      child: SingleChildScrollView(
                        child: Text(
                          transcript,
                          style: AppTypography.bodyMedium(color: textPrimary).copyWith(
                            height: 1.5,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              );
            },
          ),
          const SizedBox(height: AppSpacing.lg),
        ],

        // ─── 5. Technical AI Pipeline & Latency Metrics ────────────────────
        Container(
          padding: const EdgeInsets.all(AppSpacing.md),
          decoration: BoxDecoration(
            color: elevatedColor.withValues(alpha: 0.6),
            borderRadius: BorderRadius.circular(AppRadius.md),
            border: Border.all(color: borderColor.withValues(alpha: 0.5)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    'PIPELINE METRICS',
                    style: AppTypography.small(color: textSecondary).copyWith(
                      fontWeight: FontWeight.w700,
                      letterSpacing: 1.1,
                    ),
                  ),
                  Text(
                    sentiment.aiModel,
                    style: AppTypography.caption(color: AppColors.brandPrimary).copyWith(
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.sm),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  _buildMetricPill(
                    label: 'STT Latency',
                    value: '${timing.sttLatencySec.toStringAsFixed(2)}s',
                    textSecondary: textSecondary,
                    textPrimary: textPrimary,
                  ),
                  _buildMetricPill(
                    label: 'AI Latency',
                    value: '${timing.aiLatencySec.toStringAsFixed(2)}s',
                    textSecondary: textSecondary,
                    textPrimary: textPrimary,
                  ),
                  _buildMetricPill(
                    label: 'Total Pipeline',
                    value: '${timing.totalPipelineSec.toStringAsFixed(2)}s',
                    textSecondary: textSecondary,
                    textPrimary: textPrimary,
                  ),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildInsightRow({
    required IconData icon,
    required Color iconColor,
    required String label,
    required String value,
    required Color textPrimary,
    required Color textSecondary,
  }) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          padding: const EdgeInsets.all(6),
          decoration: BoxDecoration(
            color: iconColor.withValues(alpha: 0.12),
            borderRadius: BorderRadius.circular(AppRadius.compact),
          ),
          child: Icon(icon, size: 16, color: iconColor),
        ),
        const SizedBox(width: AppSpacing.sm),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: AppTypography.caption(color: textSecondary),
              ),
              const SizedBox(height: 2),
              Text(
                value,
                style: AppTypography.bodyMedium(color: textPrimary).copyWith(
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildMetricPill({
    required String label,
    required String value,
    required Color textSecondary,
    required Color textPrimary,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: AppTypography.caption(color: textSecondary),
        ),
        Text(
          value,
          style: AppTypography.small(color: textPrimary).copyWith(
            fontWeight: FontWeight.w700,
          ),
        ),
      ],
    );
  }
}
