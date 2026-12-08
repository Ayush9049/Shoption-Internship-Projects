import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/utils/autodialer_formatters.dart';
import '../../domain/models/autodialer_api_models.dart';
import 'autodialer_providers.dart';

/// Range filter option for personal mobile stats
enum StatsRangePreset {
  today(label: 'Today', key: 'today'),
  thisWeek(label: 'This Week', key: 'this_week');

  final String label;
  final String key;
  const StatsRangePreset({required this.label, required this.key});
}

/// Holds currently selected stats filter range
class StatsFilterState {
  final StatsRangePreset preset;
  final DateTime from;
  final DateTime to;

  const StatsFilterState({
    required this.preset,
    required this.from,
    required this.to,
  });

  factory StatsFilterState.initial() {
    final range = DateRangeHelper.getPresetRange('today');
    return StatsFilterState(
      preset: StatsRangePreset.today,
      from: range.from,
      to: range.to,
    );
  }

  StatsFilterState copyWithPreset(StatsRangePreset newPreset) {
    final range = DateRangeHelper.getPresetRange(newPreset.key);
    return StatsFilterState(
      preset: newPreset,
      from: range.from,
      to: range.to,
    );
  }
}

/// Notifier controlling personal stats filter
class StatsFilterNotifier extends StateNotifier<StatsFilterState> {
  StatsFilterNotifier() : super(StatsFilterState.initial());

  void selectPreset(StatsRangePreset preset) {
    state = state.copyWithPreset(preset);
  }
}

final statsFilterProvider =
    StateNotifierProvider<StatsFilterNotifier, StatsFilterState>((ref) {
  return StatsFilterNotifier();
});

/// Fetches personal mobile stats (GET /mobile/stats/me?from&to)
final mobileStatsProvider = FutureProvider.autoDispose<MobileStatsResponse>((ref) async {
  final filter = ref.watch(statsFilterProvider);
  final repository = ref.watch(autodialerRepositoryProvider);
  return repository.getMobileStats(from: filter.from, to: filter.to);
});
