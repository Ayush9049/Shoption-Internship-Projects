import 'dart:convert';
import '../../../../core/errors/app_error.dart';
import '../../../../core/network/api_client.dart';
import '../../domain/models/organization_profile.dart';
import '../../domain/models/user_profile.dart';

abstract interface class ProfileRemoteDataSource {
  Future<UserProfile> getMe();
  Future<OrganizationProfile> getOrganization();
}

class HttpProfileRemoteDataSource implements ProfileRemoteDataSource {
  final ApiClient apiClient;

  const HttpProfileRemoteDataSource({required this.apiClient});

  @override
  Future<UserProfile> getMe() async {
    final response = await apiClient.get('/auth/me');
    final dynamic decoded = jsonDecode(response.body);
    if (decoded is! Map<String, dynamic>) {
      throw const MalformedResponseError(
        technicalDetails: 'Expected JSON object in /auth/me response',
      );
    }
    return UserProfile.fromJson(decoded);
  }

  @override
  Future<OrganizationProfile> getOrganization() async {
    final response = await apiClient.get('/auth/organization');
    final dynamic decoded = jsonDecode(response.body);
    if (decoded is! Map<String, dynamic>) {
      throw const MalformedResponseError(
        technicalDetails: 'Expected JSON object in /auth/organization response',
      );
    }
    return OrganizationProfile.fromJson(decoded);
  }
}
