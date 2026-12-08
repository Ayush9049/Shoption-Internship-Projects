import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/errors/app_error.dart';
import '../../../../core/network/network_info.dart';
import '../../../auth/presentation/providers/auth_providers.dart';
import '../../data/datasources/tracking_remote_datasource.dart';
import '../../data/repositories/tracking_repository.dart';
import '../../domain/models/tracking_models.dart';
import '../../../profile/domain/services/employee_directory_service.dart';

final trackingRemoteDataSourceProvider = Provider<TrackingRemoteDataSource>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return TrackingRemoteDataSourceImpl(apiClient: apiClient);
});

final trackingRepositoryProvider = Provider<TrackingRepository>((ref) {
  final ds = ref.watch(trackingRemoteDataSourceProvider);
  return TrackingRepositoryImpl(remoteDataSource: ds);
});


/// Filter tab for the My Tracking call logs view
enum TrackingTabFilter {
  all(apiKey: 'all', label: 'All'),
  missed(apiKey: 'missed', label: 'Missed'),
  unresponded(apiKey: 'unresponded', label: 'Callback Needed'),
  responded(apiKey: 'responded', label: 'Responded');

  final String apiKey;
  final String label;
  const TrackingTabFilter({required this.apiKey, required this.label});
}

class TrackingUiState {
  final TrackingRangePreset selectedPreset;
  final String? customFrom;
  final String? customTo;
  final String? directionFilter; // 'incoming' | 'outgoing' | null
  final bool isUnrespondedOnly;
  final TrackingTabFilter activeTab;

  final TrackingSummaryResponse? summary;
  final bool isSummaryLoading;
  final String? summaryError;
  final String? summaryErrorCode;

  final List<TrackingCallLogItem> callLogs;
  final String? nextCursor;
  final bool isListLoading;
  final bool isLoadingMore;
  final String? listError;

  final String? activeExportKey; // e.g. 'all_csv', 'missed_csv', 'excel', 'pdf'
  final String? exportMessage;
  final bool isOffline;
  final bool isUnavailableForAccount;
  final DateTime? lastLoadedTimestamp;

  const TrackingUiState({
    this.selectedPreset = TrackingRangePreset.all,
    this.customFrom,
    this.customTo,
    this.directionFilter,
    this.isUnrespondedOnly = false,
    this.activeTab = TrackingTabFilter.all,
    this.summary,
    this.isSummaryLoading = false,
    this.summaryError,
    this.summaryErrorCode,
    this.callLogs = const [],
    this.nextCursor,
    this.isListLoading = false,
    this.isLoadingMore = false,
    this.listError,
    this.activeExportKey,
    this.exportMessage,
    this.isOffline = false,
    this.isUnavailableForAccount = false,
    this.lastLoadedTimestamp,
  });

  TrackingUiState copyWith({
    TrackingRangePreset? selectedPreset,
    String? customFrom,
    String? customTo,
    String? directionFilter,
    bool clearDirectionFilter = false,
    bool? isUnrespondedOnly,
    TrackingTabFilter? activeTab,
    TrackingSummaryResponse? summary,
    bool? isSummaryLoading,
    String? summaryError,
    bool clearSummaryError = false,
    String? summaryErrorCode,
    List<TrackingCallLogItem>? callLogs,
    String? nextCursor,
    bool clearNextCursor = false,
    bool? isListLoading,
    bool? isLoadingMore,
    String? listError,
    bool clearListError = false,
    String? activeExportKey,
    bool clearExportKey = false,
    String? exportMessage,
    bool clearExportMessage = false,
    bool? isOffline,
    bool? isUnavailableForAccount,
    DateTime? lastLoadedTimestamp,
  }) {
    return TrackingUiState(
      selectedPreset: selectedPreset ?? this.selectedPreset,
      customFrom: customFrom ?? this.customFrom,
      customTo: customTo ?? this.customTo,
      directionFilter: clearDirectionFilter ? null : (directionFilter ?? this.directionFilter),
      isUnrespondedOnly: isUnrespondedOnly ?? (activeTab != null ? activeTab == TrackingTabFilter.unresponded : this.isUnrespondedOnly),
      activeTab: activeTab ?? (isUnrespondedOnly != null ? (isUnrespondedOnly ? TrackingTabFilter.unresponded : TrackingTabFilter.all) : this.activeTab),
      summary: summary ?? this.summary,
      isSummaryLoading: isSummaryLoading ?? this.isSummaryLoading,
      summaryError: clearSummaryError ? null : (summaryError ?? this.summaryError),
      summaryErrorCode: clearSummaryError ? null : (summaryErrorCode ?? this.summaryErrorCode),
      callLogs: callLogs ?? this.callLogs,
      nextCursor: clearNextCursor ? null : (nextCursor ?? this.nextCursor),
      isListLoading: isListLoading ?? this.isListLoading,
      isLoadingMore: isLoadingMore ?? this.isLoadingMore,
      listError: clearListError ? null : (listError ?? this.listError),
      activeExportKey: clearExportKey ? null : (activeExportKey ?? this.activeExportKey),
      exportMessage: clearExportMessage ? null : (exportMessage ?? this.exportMessage),
      isOffline: isOffline ?? this.isOffline,
      isUnavailableForAccount: isUnavailableForAccount ?? this.isUnavailableForAccount,
      lastLoadedTimestamp: lastLoadedTimestamp ?? this.lastLoadedTimestamp,
    );
  }
}

class TrackingNotifier extends StateNotifier<TrackingUiState> {
  final Ref _ref;

  TrackingNotifier(this._ref) : super(const TrackingUiState()) {
    init();
  }

  TrackingRepository get _repository => _ref.read(trackingRepositoryProvider);
  NetworkInfo get _networkInfo => _ref.read(networkInfoProvider);

  Future<void> init() async {
    await refreshAll();
  }

  /// App resume refresh check: reloads if data is older than 60 seconds
  Future<void> checkAppResumed() async {
    final last = state.lastLoadedTimestamp;
    if (last == null || DateTime.now().difference(last) > const Duration(seconds: 60)) {
      await refreshAll(silent: true);
    }
  }

  Future<void> setRangePreset(TrackingRangePreset preset, {String? from, String? to}) async {
    if (state.selectedPreset == preset && state.customFrom == from && state.customTo == to) {
      return;
    }
    state = state.copyWith(
      selectedPreset: preset,
      customFrom: from,
      customTo: to,
    );
    await refreshAll();
  }

  Future<void> toggleDirectionFilter(String direction) async {
    final newDir = state.directionFilter == direction ? null : direction;
    state = state.copyWith(
      directionFilter: newDir,
      clearDirectionFilter: newDir == null,
    );
    await loadInitialLogs();
  }

  Future<void> toggleUnrespondedFilter() async {
    final newTab = state.activeTab == TrackingTabFilter.unresponded
        ? TrackingTabFilter.all
        : TrackingTabFilter.unresponded;
    await setTabFilter(newTab);
  }
  Future<void> setTabFilter(TrackingTabFilter tab) async {
    if (state.activeTab == tab) return;
    state = state.copyWith(
      activeTab: tab,
      isUnrespondedOnly: tab == TrackingTabFilter.unresponded,
    );
    await loadInitialLogs();
  }


  Future<void> refreshAll({bool silent = false}) async {
    final isConnected = await _networkInfo.isConnected;
    state = state.copyWith(isOffline: !isConnected);

    // Sync colleagues added via admin portal to tag company & personal calls
    try {
      final apiClient = _ref.read(apiClientProvider);
      EmployeeDirectoryService.syncFromBackend(apiClient);
    } catch (_) {}

    await Future.wait([
      loadSummary(silent: silent),
      loadInitialLogs(silent: silent),
    ]);

    state = state.copyWith(lastLoadedTimestamp: DateTime.now());
  }

  Future<void> loadSummary({bool silent = false}) async {
    if (!silent) {
      state = state.copyWith(isSummaryLoading: true, clearSummaryError: true);
    }

    try {
      final res = await _repository.getSummary(
        range: state.selectedPreset.key,
        from: state.customFrom,
        to: state.customTo,
      );
      state = state.copyWith(
        summary: res,
        isSummaryLoading: false,
        clearSummaryError: true,
      );
    } catch (e) {
      _handleError(e, isSummary: true);
    }
  }

  Future<void> loadInitialLogs({bool silent = false}) async {
    if (!silent) {
      state = state.copyWith(isListLoading: true, clearListError: true);
    }

    final effectiveFilter = state.activeTab.apiKey;

    try {
      final res = await _repository.getCallLogs(
        range: state.selectedPreset.key,
        from: state.customFrom,
        to: state.customTo,
        filter: effectiveFilter,
        direction: state.directionFilter,
        pageSize: 50,
      );
      state = state.copyWith(
        callLogs: res.items,
        nextCursor: res.nextCursor,
        clearNextCursor: res.nextCursor == null,
        isListLoading: false,
        clearListError: true,
      );
    } catch (e) {
      _handleError(e, isSummary: false);
    }
  }

  Future<void> loadMoreLogs() async {
    final cursor = state.nextCursor;
    if (cursor == null || cursor.isEmpty || state.isLoadingMore || state.isListLoading) {
      return;
    }

    state = state.copyWith(isLoadingMore: true);
    final effectiveFilter = state.activeTab.apiKey;

    try {
      final res = await _repository.getCallLogs(
        range: state.selectedPreset.key,
        from: state.customFrom,
        to: state.customTo,
        filter: effectiveFilter,
        direction: state.directionFilter,
        cursor: cursor,
        pageSize: 50,
      );

      // De-duplicate items by id to ensure stable list
      final existingIds = state.callLogs.map((e) => e.id).toSet();
      final newItems = res.items.where((e) => !existingIds.contains(e.id)).toList();

      state = state.copyWith(
        callLogs: [...state.callLogs, ...newItems],
        nextCursor: res.nextCursor,
        clearNextCursor: res.nextCursor == null,
        isLoadingMore: false,
      );
    } catch (e) {
      state = state.copyWith(isLoadingMore: false);
    }
  }

  Future<String?> exportAndShare({
    required String formatKey, // 'all_csv', 'missed_csv', 'excel', 'pdf'
    required String format, // 'csv', 'xlsx', 'pdf'
    required String filter, // 'all' or 'missed'
  }) async {
    final isConnected = await _networkInfo.isConnected;
    if (!isConnected) {
      return 'Exports require an active internet connection.';
    }

    if (state.activeExportKey != null) {
      return 'An export is already in progress.';
    }

    state = state.copyWith(activeExportKey: formatKey);

    try {
      final res = await _repository.exportAndShare(
        format: format,
        range: state.selectedPreset.key,
        from: state.customFrom,
        to: state.customTo,
        filter: filter,
      );

      if (res.isTruncated && res.totalRows != null) {
        return 'Exported the newest ${res.totalRows} rows (capped).';
      }
      return null;
    } catch (e) {
      if (e is BackendApiError && e.code == 'RATE_LIMITED') {
        return 'Please wait a minute and try again.';
      }
      if (e is AppError) {
        return e.message;
      }
      return 'Export failed. Please try again.';
    } finally {
      state = state.copyWith(clearExportKey: true);
    }
  }

  void _handleError(Object error, {required bool isSummary}) {
    if (error is BackendApiError) {
      final isUnavailable = error.code == 'SUBSCRIPTION_INACTIVE' ||
          error.code == 'FEATURE_NOT_IN_PLAN';

      if (isUnavailable) {
        state = state.copyWith(
          isUnavailableForAccount: true,
          isSummaryLoading: false,
          isListLoading: false,
        );
        return;
      }

      final msg = error.message;
      if (isSummary) {
        state = state.copyWith(
          isSummaryLoading: false,
          summaryError: msg,
          summaryErrorCode: error.code,
        );
      } else {
        state = state.copyWith(
          isListLoading: false,
          listError: msg,
        );
      }
    } else if (error is AppError) {
      if (isSummary) {
        state = state.copyWith(isSummaryLoading: false, summaryError: error.message);
      } else {
        state = state.copyWith(isListLoading: false, listError: error.message);
      }
    } else {
      final msg = error.toString();
      if (isSummary) {
        state = state.copyWith(isSummaryLoading: false, summaryError: msg);
      } else {
        state = state.copyWith(isListLoading: false, listError: msg);
      }
    }
  }
}

final trackingNotifierProvider =
    StateNotifierProvider<TrackingNotifier, TrackingUiState>((ref) {
  return TrackingNotifier(ref);
});
