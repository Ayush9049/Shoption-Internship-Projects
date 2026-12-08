/// Represents an active, authenticated application session.
///
/// Holds the secure token and organization context required for all subsequent API requests.
final class AuthSession {
  final String accessToken;
  final String tokenType;
  final String orgCode;
  final int orgId;

  const AuthSession({
    required this.accessToken,
    required this.tokenType,
    required this.orgCode,
    required this.orgId,
  });

  /// Constructs the standard HTTP Authorization header value.
  String get authorizationHeader {
    final prefix = tokenType.toLowerCase() == 'bearer' ? 'Bearer' : tokenType;
    return '$prefix $accessToken';
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AuthSession &&
          runtimeType == other.runtimeType &&
          accessToken == other.accessToken &&
          tokenType == other.tokenType &&
          orgCode == other.orgCode &&
          orgId == other.orgId;

  @override
  int get hashCode =>
      accessToken.hashCode ^
      tokenType.hashCode ^
      orgCode.hashCode ^
      orgId.hashCode;

  @override
  String toString() =>
      'AuthSession(token: [REDACTED], tokenType: $tokenType, orgCode: $orgCode, orgId: $orgId)';
}
