import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class UserPhoneSettings {
  final String companyPhone;
  final String personalPhone;
  final bool isConfigured;

  const UserPhoneSettings({
    this.companyPhone = '',
    this.personalPhone = '',
    this.isConfigured = false,
  });

  UserPhoneSettings copyWith({
    String? companyPhone,
    String? personalPhone,
    bool? isConfigured,
  }) {
    return UserPhoneSettings(
      companyPhone: companyPhone ?? this.companyPhone,
      personalPhone: personalPhone ?? this.personalPhone,
      isConfigured: isConfigured ?? this.isConfigured,
    );
  }
}

class UserPhoneSettingsStorage {
  final FlutterSecureStorage _storage;

  static const String _keyCompanyPhone = 'leadlens_user_company_phone';
  static const String _keyPersonalPhone = 'leadlens_user_personal_phone';
  static const String _keyConfigured = 'leadlens_user_phone_configured';

  UserPhoneSettingsStorage({FlutterSecureStorage? storage})
      : _storage = storage ??
            const FlutterSecureStorage(
              aOptions: AndroidOptions(),
              iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock),
            );

  Future<UserPhoneSettings> readSettings() async {
    try {
      final comp = await _storage.read(key: _keyCompanyPhone) ?? '';
      final pers = await _storage.read(key: _keyPersonalPhone) ?? '';
      final conf = await _storage.read(key: _keyConfigured) == 'true';
      return UserPhoneSettings(
        companyPhone: comp,
        personalPhone: pers,
        isConfigured: conf && comp.isNotEmpty,
      );
    } catch (_) {
      return const UserPhoneSettings();
    }
  }

  Future<void> saveSettings({required String companyPhone, String? personalPhone}) async {
    await _storage.write(key: _keyCompanyPhone, value: companyPhone.trim());
    if (personalPhone != null) {
      await _storage.write(key: _keyPersonalPhone, value: personalPhone.trim());
    }
    await _storage.write(key: _keyConfigured, value: 'true');
  }

  Future<void> clearSettings() async {
    await _storage.delete(key: _keyCompanyPhone);
    await _storage.delete(key: _keyPersonalPhone);
    await _storage.delete(key: _keyConfigured);
  }
}

