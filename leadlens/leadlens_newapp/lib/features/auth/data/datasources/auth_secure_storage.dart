import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../../../../core/errors/app_error.dart';
import '../../domain/models/auth_session.dart';

/// Contract for persisting authentication tokens and organization context securely.
abstract interface class AuthStorageDataSource {
  Future<void> saveSession(AuthSession session);
  Future<AuthSession?> readSession();
  Future<void> clearSession();
}

/// Production implementation backed by platform keychain / keystore via [FlutterSecureStorage].
final class SecureAuthStorageDataSource implements AuthStorageDataSource {
  final FlutterSecureStorage _storage;

  static const String _keyAccessToken = 'leadlens_enterprise_access_token';
  static const String _keyTokenType = 'leadlens_enterprise_token_type';
  static const String _keyOrgCode = 'leadlens_enterprise_org_code';
  static const String _keyOrgId = 'leadlens_enterprise_org_id';

  SecureAuthStorageDataSource({FlutterSecureStorage? storage})
      : _storage = storage ??
            const FlutterSecureStorage(
              aOptions: AndroidOptions(),
              iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock),
            );

  @override
  Future<void> saveSession(AuthSession session) async {
    try {
      await Future.wait([
        _storage.write(key: _keyAccessToken, value: session.accessToken),
        _storage.write(key: _keyTokenType, value: session.tokenType),
        _storage.write(key: _keyOrgCode, value: session.orgCode),
        _storage.write(key: _keyOrgId, value: session.orgId.toString()),
      ]);
    } catch (e) {
      throw StorageError(technicalDetails: e.toString());
    }
  }

  @override
  Future<AuthSession?> readSession() async {
    try {
      final token = await _storage.read(key: _keyAccessToken);
      final orgCode = await _storage.read(key: _keyOrgCode);
      final orgIdStr = await _storage.read(key: _keyOrgId);
      final tokenType = await _storage.read(key: _keyTokenType) ?? 'bearer';

      if (token == null || token.isEmpty || orgCode == null || orgCode.isEmpty || orgIdStr == null) {
        return null;
      }

      final orgId = int.tryParse(orgIdStr);
      if (orgId == null) return null;

      return AuthSession(
        accessToken: token,
        tokenType: tokenType,
        orgCode: orgCode,
        orgId: orgId,
      );
    } catch (e) {
      // In case of storage read issue, return null to prompt clean re-login
      return null;
    }
  }

  @override
  Future<void> clearSession() async {
    try {
      await Future.wait([
        _storage.delete(key: _keyAccessToken),
        _storage.delete(key: _keyTokenType),
        _storage.delete(key: _keyOrgCode),
        _storage.delete(key: _keyOrgId),
      ]);
    } catch (e) {
      throw StorageError(technicalDetails: e.toString());
    }
  }
}
