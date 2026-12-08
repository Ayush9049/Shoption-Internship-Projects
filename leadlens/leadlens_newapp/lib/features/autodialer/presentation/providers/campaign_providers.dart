import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../auth/presentation/providers/auth_providers.dart';
import '../../data/datasources/campaign_remote_data_source.dart';
import '../../data/repositories/campaign_repository.dart';
import '../../domain/models/campaign.dart';

/// Provider for CampaignRemoteDataSource
final campaignRemoteDataSourceProvider = Provider<CampaignRemoteDataSource>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return HttpCampaignRemoteDataSource(apiClient: apiClient);
});

/// Provider for CampaignRepository
final campaignRepositoryProvider = Provider<CampaignRepository>((ref) {
  final remoteDataSource = ref.watch(campaignRemoteDataSourceProvider);
  return EnterpriseCampaignRepository(remoteDataSource: remoteDataSource);
});

/// AsyncNotifier managing the `List<Campaign>` state lifecycle
class CampaignNotifier extends AutoDisposeAsyncNotifier<List<Campaign>> {
  @override
  Future<List<Campaign>> build() async {
    final link = ref.keepAlive();
    ref.listen(currentSessionProvider, (prev, next) {
      if (next == null) {
        link.close();
      }
    });

    final repository = ref.watch(campaignRepositoryProvider);
    return repository.getCampaigns();
  }

  /// Triggers a fresh load or retry
  Future<void> refreshCampaigns() async {
    state = const AsyncValue.loading();
    state = await AsyncValue.guard(() async {
      final repository = ref.read(campaignRepositoryProvider);
      return repository.getCampaigns();
    });
  }
}

/// Provider exposing the campaign state
final campaignNotifierProvider =
    AutoDisposeAsyncNotifierProvider<CampaignNotifier, List<Campaign>>(
  CampaignNotifier.new,
);
