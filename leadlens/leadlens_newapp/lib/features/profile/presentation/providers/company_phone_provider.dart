import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../auth/presentation/providers/auth_providers.dart';
import '../../data/datasources/user_phone_settings_storage.dart';
import '../../data/employee_directory_data.dart';
import '../../domain/services/employee_directory_service.dart';
import 'profile_providers.dart';

final userPhoneSettingsStorageProvider = Provider<UserPhoneSettingsStorage>((ref) {
  return UserPhoneSettingsStorage();
});

class UserPhoneNotifier extends AsyncNotifier<UserPhoneSettings> {
  @override
  Future<UserPhoneSettings> build() async {
    final storage = ref.watch(userPhoneSettingsStorageProvider);
    final settings = await storage.readSettings();

    // If not configured, attempt to auto-match with the logged-in user profile
    if (!settings.isConfigured || settings.companyPhone.isEmpty) {
      final matched = _findCurrentEmployeeMatch();
      if (matched != null) {
        final autoPhone = matched.companyPhone.isNotEmpty ? matched.companyPhone : matched.personalPhone;
        return UserPhoneSettings(
          companyPhone: autoPhone,
          personalPhone: matched.personalPhone,
          isConfigured: autoPhone.isNotEmpty,
        );
      }
    }

    return settings;
  }

  EmployeeRecord? get matchedEmployee => _findCurrentEmployeeMatch();

  EmployeeRecord? _findCurrentEmployeeMatch() {
    try {
      final session = ref.read(currentSessionProvider);
      final profile = ref.read(profileNotifierProvider).valueOrNull;

      // 0. Direct server backend values from /auth/me
      if (profile?.user.companyPhone != null && profile!.user.companyPhone!.isNotEmpty) {
        return EmployeeRecord(
          sNo: 0,
          fullName: profile.user.fullName ?? 'Current User',
          designation: profile.user.role,
          officialGmail: profile.user.email ?? '',
          companyPhone: profile.user.companyPhone!,
          personalPhone: profile.user.personalPhone ?? '',
          userId: profile.user.userId,
        );
      }

      // 1. Try by profile userId / email
      final userId = profile?.user.userId;
      if (userId != null && userId.isNotEmpty) {
        final match = EmployeeDirectoryService.findByUserIdOrEmail(userId);
        if (match != null) return match;
      }

      // 2. Try by orgName or display name
      final orgName = profile?.orgName;
      if (orgName != null && orgName.isNotEmpty) {
        final match = EmployeeDirectoryService.findByName(orgName);
        if (match != null) return match;
      }

      // 3. Fallback check for common user identifiers (like piyush)
      if (session != null) {
        final match = EmployeeDirectoryService.findByName('Piyush');
        if (match != null) return match;
      }
    } catch (_) {}
    return null;
  }

  Future<void> saveCompanyPhone(
    String companyPhone, {
    String? personalPhone,
  }) async {
    await saveSettings(companyPhone: companyPhone, personalPhone: personalPhone);
  }

  Future<void> saveSettings({
    required String companyPhone,
    String? personalPhone,
  }) async {
    final cleanComp = EmployeeDirectoryService.normalizePhone(companyPhone);
    final cleanPers = personalPhone != null ? EmployeeDirectoryService.normalizePhone(personalPhone) : null;

    final storage = ref.read(userPhoneSettingsStorageProvider);
    await storage.saveSettings(
      companyPhone: cleanComp,
      personalPhone: cleanPers,
    );

    state = AsyncValue.data(
      UserPhoneSettings(
        companyPhone: cleanComp,
        personalPhone: cleanPers ?? state.valueOrNull?.personalPhone ?? '',
        isConfigured: cleanComp.isNotEmpty,
      ),
    );
  }

  Future<void> clearSettings() async {
    final storage = ref.read(userPhoneSettingsStorageProvider);
    await storage.clearSettings();
    state = const AsyncValue.data(UserPhoneSettings());
  }
}

final companyPhoneProvider = AsyncNotifierProvider<UserPhoneNotifier, UserPhoneSettings>(
  UserPhoneNotifier.new,
);

/// Alias used by setup dialogs and widgets
final userPhoneProvider = companyPhoneProvider;
