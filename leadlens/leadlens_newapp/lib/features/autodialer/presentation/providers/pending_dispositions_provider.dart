import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/errors/app_error.dart';
import '../../data/repositories/autodialer_repository.dart';
import '../../domain/models/autodialer_api_models.dart';
import 'autodialer_providers.dart';

class PendingDispositionsState {
  final bool isLoading;
  final bool isSubmitting;
  final int totalCount;
  final List<PendingDispositionItem> items;
  final String? errorMessage;
  final String? successMessage;

  const PendingDispositionsState({
    this.isLoading = false,
    this.isSubmitting = false,
    this.totalCount = 0,
    this.items = const [],
    this.errorMessage,
    this.successMessage,
  });

  PendingDispositionsState copyWith({
    bool? isLoading,
    bool? isSubmitting,
    int? totalCount,
    List<PendingDispositionItem>? items,
    String? errorMessage,
    String? successMessage,
    bool clearError = false,
  }) {
    return PendingDispositionsState(
      isLoading: isLoading ?? this.isLoading,
      isSubmitting: isSubmitting ?? this.isSubmitting,
      totalCount: totalCount ?? this.totalCount,
      items: items ?? this.items,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      successMessage: successMessage,
    );
  }
}

class PendingDispositionsNotifier extends StateNotifier<PendingDispositionsState> {
  final Ref _ref;

  PendingDispositionsNotifier(this._ref) : super(const PendingDispositionsState(isLoading: true)) {
    loadDispositions();
  }

  AutodialerRepository get _repository => _ref.read(autodialerRepositoryProvider);

  Future<void> loadDispositions({int? campaignId, int page = 1}) async {
    try {
      final res = await _repository.getPendingDispositions(
        campaignId: campaignId,
        page: page,
        pageSize: 50,
      );
      state = state.copyWith(
        isLoading: false,
        totalCount: res.totalCount,
        items: res.items,
        clearError: true,
      );
    } catch (e) {
      if (e is AppError) {
        state = state.copyWith(isLoading: false, errorMessage: e.message);
      } else {
        state = state.copyWith(isLoading: false, errorMessage: e.toString());
      }
    }
  }

  /// Submits call disposition. Removes item from list on success OR on 409 DISPOSITION_ALREADY_SET.
  Future<bool> submitDisposition({
    required int callLogId,
    required String disposition,
    String? notes,
    DateTime? callbackRequestedAt,
  }) async {
    state = state.copyWith(isSubmitting: true, clearError: true);
    try {
      await _repository.submitCallDisposition(
        callLogId: callLogId,
        disposition: disposition,
        notes: notes,
        callbackRequestedAt: callbackRequestedAt,
      );

      // Remove item on success
      _removeItem(callLogId);
      state = state.copyWith(
        isSubmitting: false,
        successMessage: 'Disposition saved successfully',
      );
      return true;
    } catch (e) {
      // 409 DISPOSITION_ALREADY_SET means remove it from the list per spec
      if (e is BackendApiError && (e.code == 'DISPOSITION_ALREADY_SET' || e.statusCode == 409)) {
        _removeItem(callLogId);
        state = state.copyWith(
          isSubmitting: false,
          successMessage: 'Disposition was already recorded by system',
        );
        return true;
      }

      if (e is AppError) {
        state = state.copyWith(isSubmitting: false, errorMessage: e.message);
      } else {
        state = state.copyWith(isSubmitting: false, errorMessage: e.toString());
      }
      return false;
    }
  }

  void _removeItem(int callLogId) {
    final updatedList = state.items.where((item) => item.callLogId != callLogId).toList();
    final newCount = (state.totalCount > 0) ? state.totalCount - 1 : updatedList.length;
    state = state.copyWith(
      items: updatedList,
      totalCount: newCount,
    );
  }
}

final pendingDispositionsProvider =
    StateNotifierProvider<PendingDispositionsNotifier, PendingDispositionsState>((ref) {
  return PendingDispositionsNotifier(ref);
});

/// Dedicated badge provider for pending dispositions count
final pendingDispositionsCountProvider = Provider<int>((ref) {
  return ref.watch(pendingDispositionsProvider.select((s) => s.totalCount));
});
