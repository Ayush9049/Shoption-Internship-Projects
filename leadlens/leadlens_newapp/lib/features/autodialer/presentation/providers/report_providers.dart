import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/utils/autodialer_formatters.dart';
import '../../domain/models/autodialer_api_models.dart';
import 'autodialer_providers.dart';

enum ReportRangePreset {
  today(label: 'Today', key: 'today'),
  yesterday(label: 'Yesterday', key: 'yesterday'),
  sevenDays(label: '7 days', key: '7days'),
  custom(label: 'Custom', key: 'custom');

  final String label;
  final String key;
  const ReportRangePreset({required this.label, required this.key});
}

class ReportFilterState {
  final ReportRangePreset preset;
  final DateTime from;
  final DateTime to;

  const ReportFilterState({
    required this.preset,
    required this.from,
    required this.to,
  });

  factory ReportFilterState.initial() {
    final range = DateRangeHelper.getPresetRange('today');
    return ReportFilterState(
      preset: ReportRangePreset.today,
      from: range.from,
      to: range.to,
    );
  }

  ReportFilterState copyWithPreset(ReportRangePreset newPreset) {
    if (newPreset == ReportRangePreset.custom) {
      return ReportFilterState(
        preset: ReportRangePreset.custom,
        from: from,
        to: to,
      );
    }
    final range = DateRangeHelper.getPresetRange(newPreset.key);
    return ReportFilterState(
      preset: newPreset,
      from: range.from,
      to: range.to,
    );
  }

  ReportFilterState copyWithCustomRange(DateTime newFrom, DateTime newTo) {
    return ReportFilterState(
      preset: ReportRangePreset.custom,
      from: newFrom,
      to: newTo,
    );
  }
}

class ReportFilterNotifier extends StateNotifier<ReportFilterState> {
  ReportFilterNotifier() : super(ReportFilterState.initial());

  void selectPreset(ReportRangePreset preset) {
    state = state.copyWithPreset(preset);
  }

  bool setCustomRange(DateTime from, DateTime to) {
    if (!DateRangeHelper.isValidCustomRange(from, to, maxDays: 31)) {
      return false;
    }
    state = state.copyWithCustomRange(from, to);
    return true;
  }
}

final reportFilterProvider =
    StateNotifierProvider<ReportFilterNotifier, ReportFilterState>((ref) {
  return ReportFilterNotifier();
});

/// Fetches agent autodialer report (GET /api/v1/autodialer/me/report?from&to)
final autodialerReportProvider =
    FutureProvider.autoDispose<AutodialerReportResponse>((ref) async {
  final filter = ref.watch(reportFilterProvider);
  final repository = ref.watch(autodialerRepositoryProvider);
  return repository.getReport(from: filter.from, to: filter.to);
});
