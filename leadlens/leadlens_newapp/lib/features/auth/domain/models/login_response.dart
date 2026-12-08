import '../../../../core/errors/app_error.dart';

/// Parsed and validated authentication response returned by `POST /auth/login`.
///
/// Response format:
/// ```json
/// {
///   "access_token": "<ACCESS_TOKEN>",
///   "token_type": "bearer",
///   "must_change_password": false,
///   "org_code": "ORG1001",
///   "org_id": 1
/// }
/// ```
final class LoginResponse {
  final String accessToken;
  final String tokenType;
  final bool mustChangePassword;
  final String orgCode;
  final int orgId;

  const LoginResponse({
    required this.accessToken,
    required this.tokenType,
    required this.mustChangePassword,
    required this.orgCode,
    required this.orgId,
  });

  /// Parses and strictly validates backend JSON.
  /// Throws [MalformedResponseError] if any required field is absent or of an unexpected type.
  factory LoginResponse.fromJson(Map<String, dynamic> json) {
    final token = json['access_token'];
    if (token is! String || token.isEmpty) {
      throw const MalformedResponseError(
        technicalDetails: 'Missing or empty access_token in response',
      );
    }

    final type = json['token_type'];
    final resolvedType = (type is String && type.isNotEmpty) ? type : 'bearer';

    final mustChange = json['must_change_password'];
    if (mustChange is! bool) {
      throw const MalformedResponseError(
        technicalDetails: 'Missing or invalid must_change_password boolean',
      );
    }

    final orgCodeVal = json['org_code'];
    if (orgCodeVal is! String || orgCodeVal.isEmpty) {
      throw const MalformedResponseError(
        technicalDetails: 'Missing or empty org_code in response',
      );
    }

    final orgIdVal = json['org_id'];
    final int resolvedOrgId;
    if (orgIdVal is int) {
      resolvedOrgId = orgIdVal;
    } else if (orgIdVal is num) {
      resolvedOrgId = orgIdVal.toInt();
    } else if (orgIdVal is String && int.tryParse(orgIdVal) != null) {
      resolvedOrgId = int.parse(orgIdVal);
    } else {
      throw const MalformedResponseError(
        technicalDetails: 'Missing or invalid org_id in response',
      );
    }

    return LoginResponse(
      accessToken: token,
      tokenType: resolvedType,
      mustChangePassword: mustChange,
      orgCode: orgCodeVal,
      orgId: resolvedOrgId,
    );
  }

  @override
  String toString() =>
      'LoginResponse(token: [REDACTED], tokenType: $tokenType, mustChangePassword: $mustChangePassword, orgCode: $orgCode, orgId: $orgId)';
}
