import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/errors/app_error.dart';
import '../../../../core/network/network_info.dart';
import '../../../../core/utils/autodialer_formatters.dart';
import '../../data/repositories/autodialer_repository.dart';
import '../../domain/models/autodialer_api_models.dart';
import 'autodialer_providers.dart';

class ActiveSessionUiState {
  final bool isLoading;
  final bool isActionLoading;
  final bool hasActiveSession;
  final ActiveSessionDetail? session;
  final String? notice;
  final String? errorMessage;
  final String? errorCode;
  final bool isUnavailableForAccount;

  const ActiveSessionUiState({
    this.isLoading = false,
    this.isActionLoading = false,
    this.hasActiveSession = false,
    this.session,
    this.notice,
    this.errorMessage,
    this.errorCode,
    this.isUnavailableForAccount = false,
  });

  ActiveSessionUiState copyWith({
    bool? isLoading,
    bool? isActionLoading,
    bool? hasActiveSession,
    ActiveSessionDetail? session,
    bool clearSession = false,
    String? notice,
    bool clearNotice = false,
    String? errorMessage,
    String? errorCode,
    bool? isUnavailableForAccount,
    bool clearError = false,
  }) {
    return ActiveSessionUiState(
      isLoading: isLoading ?? this.isLoading,
      isActionLoading: isActionLoading ?? this.isActionLoading,
      hasActiveSession: hasActiveSession ?? this.hasActiveSession,
      session: clearSession ? null : (session ?? this.session),
      notice: clearNotice ? null : (notice ?? this.notice),
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      errorCode: clearError ? null : (errorCode ?? this.errorCode),
      isUnavailableForAccount:
          isUnavailableForAccount ?? this.isUnavailableForAccount,
    );
  }
}

class ActiveSessionNotifier extends StateNotifier<ActiveSessionUiState> {
  final Ref _ref;
  Timer? _pollingTimer;
  bool _isScreenVisible = false;
  bool _isPolling = false;

  ActiveSessionNotifier(this._ref) : super(const ActiveSessionUiState(isLoading: true)) {
    loadSession();
  }

  AutodialerRepository get _repository => _ref.read(autodialerRepositoryProvider);
  NetworkInfo get _networkInfo => _ref.read(networkInfoProvider);

  /// Dismisses / clears current backend notice banner
  void clearNotice() {
    state = state.copyWith(clearNotice: true);
  }

  /// Called when the Auto Dialer screen enters foreground or becomes visible
  void onScreenVisibilityChanged(bool isVisible) {
    _isScreenVisible = isVisible;
    if (isVisible) {
      loadSession();
      _ensurePolling();
    } else {
      _stopPolling();
    }
  }

  /// Refreshes active session manually (pull to refresh or screen resume)
  Future<void> loadSession({int? campaignId}) async {
    try {
      final res = await _repository.syncActiveSession(campaignId: campaignId);
      state = state.copyWith(
        isLoading: false,
        hasActiveSession: res.hasActiveSession,
        session: res.session,
        clearSession: res.session == null,
        notice: res.notice,
        clearNotice: res.notice == null,
        clearError: true,
      );
      _ensurePolling();
    } catch (e) {
      _handleError(e);
    }
  }

  void _ensurePolling() {
    if (!_isScreenVisible) {
      _stopPolling();
      return;
    }

    final isRunningOrPaused = state.session?.status == 'running' ||
        state.session?.status == 'paused';

    if (isRunningOrPaused && !_isPolling) {
      _isPolling = true;
      _scheduleNextPoll();
    } else if (!isRunningOrPaused) {
      _stopPolling();
    }
  }

  void _scheduleNextPoll() {
    _pollingTimer = Timer(const Duration(seconds: 10), () async {
      if (!_isScreenVisible || !_isPolling) return;
      await _silentPoll();
      final isRunningOrPaused = state.session?.status == 'running' ||
          state.session?.status == 'paused';
      if (_isScreenVisible && _isPolling && isRunningOrPaused) {
        _scheduleNextPoll();
      } else {
        _isPolling = false;
      }
    });
  }

  Future<void> _silentPoll() async {
    try {
      final res = await _repository.syncActiveSession();
      state = state.copyWith(
        hasActiveSession: res.hasActiveSession,
        session: res.session,
        clearSession: res.session == null,
        notice: res.notice,
        clearNotice: res.notice == null,
      );
      if (res.session?.status != 'running' && res.session?.status != 'paused') {
        _stopPolling();
      }
    } catch (_) {
      // Don't interrupt UI on background silent poll failure
    }
  }

  void _stopPolling() {
    _isPolling = false;
    _pollingTimer?.cancel();
    _pollingTimer = null;
  }

  /// Executes Stop / Pause session action
  Future<String?> pauseSession({
    required int sessionId,
    required String reason,
    String? notes,
  }) async {
    final connected = await _networkInfo.isConnected;
    if (!connected) {
      state = state.copyWith(
        errorMessage: 'Needs an internet connection',
      );
      throw const NetworkError(message: 'Needs an internet connection');
    }

    state = state.copyWith(isActionLoading: true, clearError: true);
    try {
      final response = await _repository.sendSessionAction(
        sessionId: sessionId,
        action: 'pause',
        reason: reason,
        notes: notes,
      );
      await loadSession();
      return response.message.isNotEmpty ? response.message : null;
    } catch (e) {
      _handleError(e);
      rethrow;
    } finally {
      state = state.copyWith(isActionLoading: false);
    }
  }

  /// Executes Resume session action
  Future<void> resumeSession({required int sessionId}) async {
    final connected = await _networkInfo.isConnected;
    if (!connected) {
      state = state.copyWith(
        errorMessage: 'Needs an internet connection',
      );
      throw const NetworkError(message: 'Needs an internet connection');
    }

    state = state.copyWith(isActionLoading: true, clearError: true);
    try {
      await _repository.sendSessionAction(
        sessionId: sessionId,
        action: 'resume',
      );
      await loadSession();
    } catch (e) {
      _handleError(e);
      rethrow;
    } finally {
      state = state.copyWith(isActionLoading: false);
    }
  }

  void _handleError(Object error) {
    if (error is BackendApiError) {
      final isUnavailable = AutodialerErrorCodeHandler.isFeatureUnavailable(error.code);
      final msg = AutodialerErrorCodeHandler.getErrorMessage(error.code, defaultMessage: error.message);
      state = state.copyWith(
        isLoading: false,
        errorCode: error.code,
        errorMessage: msg,
        isUnavailableForAccount: isUnavailable,
      );
    } else if (error is AppError) {
      state = state.copyWith(
        isLoading: false,
        errorMessage: error.message,
      );
    } else {
      state = state.copyWith(
        isLoading: false,
        errorMessage: error.toString(),
      );
    }
  }

  @override
  void dispose() {
    _stopPolling();
    super.dispose();
  }
}

final activeSessionNotifierProvider =
    StateNotifierProvider<ActiveSessionNotifier, ActiveSessionUiState>((ref) {
  return ActiveSessionNotifier(ref);
});
