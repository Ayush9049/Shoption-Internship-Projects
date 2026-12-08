import 'dart:convert';
import '../../../../core/errors/app_error.dart';
import '../../../../core/network/api_client.dart';
import '../../domain/models/campaign.dart';

/// Abstract remote data source for campaigns
abstract interface class CampaignRemoteDataSource {
  Future<List<Campaign>> getCampaigns();
}

/// HTTP implementation using centralized ApiClient
class HttpCampaignRemoteDataSource implements CampaignRemoteDataSource {
  final ApiClient apiClient;

  const HttpCampaignRemoteDataSource({required this.apiClient});

  @override
  Future<List<Campaign>> getCampaigns() async {
    final response = await apiClient.get('/api/v1/autodialer/campaigns');

    final dynamic decoded = jsonDecode(response.body);

    if (decoded is List) {
      return decoded
          .whereType<Map<String, dynamic>>()
          .map(Campaign.fromJson)
          .toList();
    } else if (decoded is Map<String, dynamic>) {
      // 1. Standard AgentCampaignsListResponse: {"agent_id": ..., "campaigns": [...]}
      if (decoded['campaigns'] is List) {
        return (decoded['campaigns'] as List)
            .whereType<Map<String, dynamic>>()
            .map(Campaign.fromJson)
            .toList();
      }

      // 2. Kanban view response: {"view": "kanban", "columns": {"upcoming": {"campaigns": [...]}, ...}}
      if (decoded['columns'] is Map<String, dynamic>) {
        final columns = decoded['columns'] as Map<String, dynamic>;
        final allCampaigns = <Campaign>[];
        for (final column in columns.values) {
          if (column is Map<String, dynamic> && column['campaigns'] is List) {
            allCampaigns.addAll(
              (column['campaigns'] as List)
                  .whereType<Map<String, dynamic>>()
                  .map(Campaign.fromJson),
            );
          }
        }
        return allCampaigns;
      }

      // 3. Nested data wrapper: {"data": [...]}
      if (decoded['data'] is List) {
        return (decoded['data'] as List)
            .whereType<Map<String, dynamic>>()
            .map(Campaign.fromJson)
            .toList();
      }
    }

    throw const MalformedResponseError(
      technicalDetails: 'Expected campaign list or campaigns container in /api/v1/autodialer/campaigns response',
    );
  }
}
