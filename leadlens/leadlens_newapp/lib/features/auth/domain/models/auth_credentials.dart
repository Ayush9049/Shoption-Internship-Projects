/// Encapsulates user login credentials for LeadLens Enterprise.
///
/// Trims organization code and email address.
/// Never alters or logs the password.
final class LoginCredentials {
  final String orgCode;
  final String email;
  final String password;

  LoginCredentials({
    required String orgCode,
    required String email,
    required this.password,
  })  : orgCode = orgCode.trim(),
        email = email.trim();

  Map<String, dynamic> toJson() => {
        'org_code': orgCode,
        'email': email,
        'password': password,
      };

  @override
  String toString() =>
      'LoginCredentials(orgCode: $orgCode, email: $email, password: [REDACTED])';
}
