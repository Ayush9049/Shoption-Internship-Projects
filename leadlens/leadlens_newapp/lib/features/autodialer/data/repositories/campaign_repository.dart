import '../../domain/models/campaign.dart';
import '../datasources/campaign_remote_data_source.dart';

/// Repository contract for retrieving enterprise campaigns
abstract interface class CampaignRepository {
  Future<List<Campaign>> getCampaigns();
}

/// Enterprise Campaign Repository implementation
class EnterpriseCampaignRepository implements CampaignRepository {
  final CampaignRemoteDataSource remoteDataSource;

  const EnterpriseCampaignRepository({required this.remoteDataSource});

  @override
  Future<List<Campaign>> getCampaigns() async {
    return remoteDataSource.getCampaigns();
  }
}
