import '../../domain/models/organization_profile.dart';
import '../../domain/models/profile_data.dart';
import '../../domain/models/user_profile.dart';
import '../datasources/profile_remote_data_source.dart';

abstract interface class ProfileRepository {
  Future<ProfileData> getProfileData();
}

class EnterpriseProfileRepository implements ProfileRepository {
  final ProfileRemoteDataSource remoteDataSource;

  const EnterpriseProfileRepository({required this.remoteDataSource});

  @override
  Future<ProfileData> getProfileData() async {
    // Concurrently fetch both user and organization details
    final results = await Future.wait([
      remoteDataSource.getMe(),
      remoteDataSource.getOrganization(),
    ]);

    final userProfile = results[0] as UserProfile;
    final orgProfile = results[1] as OrganizationProfile;

    return ProfileData(
      user: userProfile,
      organization: orgProfile,
    );
  }
}
