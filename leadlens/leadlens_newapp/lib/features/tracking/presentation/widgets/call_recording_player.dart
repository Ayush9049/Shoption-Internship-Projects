import 'dart:async';
import 'dart:io';
import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/theme/app_typography.dart';

/// Compact, professional audio player for call recordings
class CallRecordingPlayer extends StatefulWidget {
  final String recordingUrl;
  final String? title;
  final VoidCallback? onClose;
  final bool isCompact;

  const CallRecordingPlayer({
    super.key,
    required this.recordingUrl,
    this.title,
    this.onClose,
    this.isCompact = false,
  });

  @override
  State<CallRecordingPlayer> createState() => _CallRecordingPlayerState();
}

class _CallRecordingPlayerState extends State<CallRecordingPlayer> {
  late final AudioPlayer _audioPlayer;

  PlayerState _playerState = PlayerState.stopped;
  Duration _duration = Duration.zero;
  Duration _position = Duration.zero;
  bool _isLoading = false;
  String? _errorMessage;
  double _playbackSpeed = 1.0;

  String? _loadedUrl;
  Source? _activeSource;

  StreamSubscription? _durationSub;
  StreamSubscription? _positionSub;
  StreamSubscription? _stateSub;
  StreamSubscription? _completeSub;

  @override
  void initState() {
    super.initState();
    _audioPlayer = AudioPlayer();
    _initAudioPlayer();
  }

  @override
  void didUpdateWidget(CallRecordingPlayer oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.recordingUrl != widget.recordingUrl) {
      _audioPlayer.stop();
      _loadedUrl = null;
      _activeSource = null;
      _position = Duration.zero;
      _duration = Duration.zero;
      _errorMessage = null;
    }
  }

  void _initAudioPlayer() {
    _durationSub = _audioPlayer.onDurationChanged.listen((dur) {
      if (mounted) setState(() => _duration = dur);
    });

    _positionSub = _audioPlayer.onPositionChanged.listen((pos) {
      if (mounted) setState(() => _position = pos);
    });

    _stateSub = _audioPlayer.onPlayerStateChanged.listen((state) {
      if (mounted) {
        setState(() {
          _playerState = state;
          _isLoading = false;
        });
      }
    });

    _completeSub = _audioPlayer.onPlayerComplete.listen((_) {
      if (mounted) {
        setState(() {
          _playerState = PlayerState.completed;
          _position = Duration.zero;
        });
      }
    });
  }

  @override
  void dispose() {
    _durationSub?.cancel();
    _positionSub?.cancel();
    _stateSub?.cancel();
    _completeSub?.cancel();
    _audioPlayer.dispose();
    super.dispose();
  }

  String _generateCacheFileName(String url) {
    final uri = Uri.tryParse(url);
    String ext = '.m4a';
    if (uri != null && uri.path.contains('.')) {
      final candidate = '.${uri.path.split('.').last.toLowerCase()}';
      if (candidate.length <= 5 && !candidate.contains('/')) {
        ext = candidate;
      }
    }
    final hash = url.hashCode.toRadixString(16).replaceAll('-', 'n');
    return 'rec_$hash$ext';
  }

  Future<Source> _resolveAudioSource(String rawUrl) async {
    final url = rawUrl.trim();
    if (url.isEmpty) {
      throw const FormatException('Empty recording URL');
    }

    // 1. Local device file path
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      final cleanPath = url.replaceFirst(RegExp(r'^file://'), '');
      return DeviceFileSource(cleanPath);
    }

    // 2. Remote URL: download to local cache so Android MediaPlayer can seek & read metadata regardless of file length
    try {
      final tempDir = await getTemporaryDirectory();
      final cacheDir = Directory('${tempDir.path}/call_recordings');
      if (!await cacheDir.exists()) {
        await cacheDir.create(recursive: true);
      }

      final fileName = _generateCacheFileName(url);
      final cachedFile = File('${cacheDir.path}/$fileName');

      if (await cachedFile.exists() && (await cachedFile.length()) > 0) {
        return DeviceFileSource(cachedFile.path);
      }

      // Download file to cache
      final uri = Uri.parse(Uri.encodeFull(url));
      final client = http.Client();
      try {
        final response = await client.get(uri).timeout(const Duration(seconds: 45));
        if (response.statusCode >= 200 && response.statusCode < 300 && response.bodyBytes.isNotEmpty) {
          await cachedFile.writeAsBytes(response.bodyBytes, flush: true);
          return DeviceFileSource(cachedFile.path);
        }
      } finally {
        client.close();
      }
    } catch (_) {
      // Fallback to direct URL streaming if caching encounters an error
    }

    return UrlSource(url);
  }

  Future<void> _togglePlayPause() async {
    if (widget.recordingUrl.isEmpty) {
      setState(() => _errorMessage = 'Recording URL not available');
      return;
    }

    try {
      if (_playerState == PlayerState.playing) {
        await _audioPlayer.pause();
      } else if (_playerState == PlayerState.paused &&
          _loadedUrl == widget.recordingUrl &&
          _activeSource != null) {
        await _audioPlayer.resume();
      } else {
        setState(() {
          _isLoading = true;
          _errorMessage = null;
        });

        if (_playerState == PlayerState.completed) {
          await _audioPlayer.seek(Duration.zero);
        }

        final source = await _resolveAudioSource(widget.recordingUrl);
        _activeSource = source;
        _loadedUrl = widget.recordingUrl;

        await _audioPlayer.setPlaybackRate(_playbackSpeed);
        await _audioPlayer.play(source);
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isLoading = false;
          _errorMessage = 'Unable to stream recording: ${e.toString()}';
        });
      }
    }
  }

  Future<void> _seek(Duration position) async {
    try {
      await _audioPlayer.seek(position);
    } catch (_) {}
  }

  Future<void> _skip(Duration delta) async {
    final target = _position + delta;
    final clamped = target < Duration.zero
        ? Duration.zero
        : (target > _duration ? _duration : target);
    await _seek(clamped);
  }

  Future<void> _cycleSpeed() async {
    final speeds = [1.0, 1.25, 1.5, 2.0];
    final nextIndex = (speeds.indexOf(_playbackSpeed) + 1) % speeds.length;
    final newSpeed = speeds[nextIndex];
    setState(() => _playbackSpeed = newSpeed);
    await _audioPlayer.setPlaybackRate(newSpeed);
  }

  String _formatDuration(Duration dur) {
    final minutes = dur.inMinutes.remainder(60).toString().padLeft(2, '0');
    final seconds = dur.inSeconds.remainder(60).toString().padLeft(2, '0');
    final hours = dur.inHours;
    if (hours > 0) {
      final hStr = hours.toString().padLeft(2, '0');
      return '$hStr:$minutes:$seconds';
    }
    return '$minutes:$seconds';
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surfaceColor = isDark ? AppColors.darkElevatedSurface : AppColors.lightElevatedSurface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.lightBorder;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    final isPlaying = _playerState == PlayerState.playing;
    final maxSec = _duration.inSeconds > 0 ? _duration.inSeconds.toDouble() : 1.0;
    final currentSec = _position.inSeconds.toDouble().clamp(0.0, maxSec);

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.sm),
      decoration: BoxDecoration(
        color: surfaceColor,
        borderRadius: BorderRadius.circular(AppRadius.md),
        border: Border.all(color: borderColor),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // ─── Header: Title & Close / Status ─────────────────────────────
          Row(
            children: [
              const Icon(
                Icons.graphic_eq_rounded,
                size: 18,
                color: AppColors.brandPrimary,
              ),
              const SizedBox(width: AppSpacing.xs),
              Expanded(
                child: Text(
                  widget.title ?? 'Call Recording',
                  style: AppTypography.small(color: textPrimary).copyWith(
                    fontWeight: FontWeight.w600,
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              // Playback Speed Pill
              InkWell(
                borderRadius: BorderRadius.circular(AppRadius.pill),
                onTap: _cycleSpeed,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                  decoration: BoxDecoration(
                    color: AppColors.brandPrimary.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(AppRadius.pill),
                    border: Border.all(
                      color: AppColors.brandPrimary.withValues(alpha: 0.25),
                    ),
                  ),
                  child: Text(
                    '${_playbackSpeed}x',
                    style: const TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w700,
                      color: AppColors.brandPrimary,
                    ),
                  ),
                ),
              ),
              if (widget.onClose != null) ...[
                const SizedBox(width: AppSpacing.xs),
                IconButton(
                  icon: const Icon(Icons.close_rounded, size: 16),
                  padding: EdgeInsets.zero,
                  constraints: const BoxConstraints(),
                  tooltip: 'Close Player',
                  color: textSecondary,
                  onPressed: widget.onClose,
                ),
              ],
            ],
          ),

          if (_errorMessage != null) ...[
            const SizedBox(height: 4),
            Text(
              _errorMessage!,
              style: AppTypography.caption(color: AppColors.error),
            ),
          ],

          const SizedBox(height: AppSpacing.xs),

          // ─── Timeline Slider ─────────────────────────────────────────────
          SliderTheme(
            data: SliderTheme.of(context).copyWith(
              trackHeight: 3.5,
              thumbShape: const RoundSliderThumbShape(enabledThumbRadius: 6),
              overlayShape: const RoundSliderOverlayShape(overlayRadius: 12),
              activeTrackColor: AppColors.brandPrimary,
              inactiveTrackColor: isDark ? AppColors.darkBorder : AppColors.lightBorder,
              thumbColor: AppColors.brandPrimary,
              overlayColor: AppColors.brandPrimary.withValues(alpha: 0.2),
            ),
            child: Slider(
              value: currentSec,
              min: 0.0,
              max: maxSec,
              onChanged: (val) {
                _seek(Duration(seconds: val.toInt()));
              },
            ),
          ),

          // ─── Time labels & Controls ───────────────────────────────────────
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              // Position
              Text(
                _formatDuration(_position),
                style: AppTypography.caption(color: textSecondary).copyWith(
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
              ),

              // Controls: -10s, Play/Pause, +10s
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  IconButton(
                    icon: const Icon(Icons.replay_10_rounded, size: 20),
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                    constraints: const BoxConstraints(),
                    color: textSecondary,
                    tooltip: 'Skip backward 10s',
                    onPressed: () => _skip(const Duration(seconds: -10)),
                  ),
                  const SizedBox(width: 8),
                  Container(
                    width: 36,
                    height: 36,
                    decoration: const BoxDecoration(
                      color: AppColors.brandPrimary,
                      shape: BoxShape.circle,
                    ),
                    child: _isLoading
                        ? const Center(
                            child: SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                              ),
                            ),
                          )
                        : IconButton(
                            icon: Icon(
                              isPlaying ? Icons.pause_rounded : Icons.play_arrow_rounded,
                              size: 22,
                              color: Colors.white,
                            ),
                            padding: EdgeInsets.zero,
                            tooltip: isPlaying ? 'Pause' : 'Play',
                            onPressed: _togglePlayPause,
                          ),
                  ),
                  const SizedBox(width: 8),
                  IconButton(
                    icon: const Icon(Icons.forward_10_rounded, size: 20),
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                    constraints: const BoxConstraints(),
                    color: textSecondary,
                    tooltip: 'Skip forward 10s',
                    onPressed: () => _skip(const Duration(seconds: 10)),
                  ),
                ],
              ),

              // Total Duration
              Text(
                _duration > Duration.zero ? _formatDuration(_duration) : '--:--',
                style: AppTypography.caption(color: textSecondary).copyWith(
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
