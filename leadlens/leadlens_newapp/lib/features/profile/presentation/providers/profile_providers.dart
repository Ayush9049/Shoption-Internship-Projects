import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../auth/presentation/providers/auth_providers.dart';
import '../../data/datasources/profile_remote_data_source.dart';
import '../../data/repositories/profile_repository.dart';
import '../../domain/models/profile_data.dart';

/// Provider for ProfileRemoteDataSource
final profileRemoteDataSourceProvider = Provider<ProfileRemoteDataSource>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return HttpProfileRemoteDataSource(apiClient: apiClient);
});

/// Provider for ProfileRepository
final profileRepositoryProvider = Provider<ProfileRepository>((ref) {
  final remoteDataSource = ref.watch(profileRemoteDataSourceProvider);
  return EnterpriseProfileRepository(remoteDataSource: remoteDataSource);
});

/// AsyncNotifier managing the ProfileData state lifecycle (loading, data, error)
class ProfileNotifier extends AutoDisposeAsyncNotifier<ProfileData> {
  @override
  Future<ProfileData> build() async {
    final link = ref.keepAlive();
    ref.listen(currentSessionProvider, (prev, next) {
      if (next == null) {
        link.close();
      }
    });

    final repository = ref.watch(profileRepositoryProvider);
    return repository.getProfileData();
  }

  /// Triggers a fresh load / retry
  Future<void> refreshProfile() async {
    state = const AsyncValue.loading();
    state = await AsyncValue.guard(() async {
      final repository = ref.read(profileRepositoryProvider);
      return repository.getProfileData();
    });
  }
}

/// Provider exposing the profile state
final profileNotifierProvider =
    AutoDisposeAsyncNotifierProvider<ProfileNotifier, ProfileData>(
  ProfileNotifier.new,
);
