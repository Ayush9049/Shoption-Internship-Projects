/// LeadLens Enterprise — User Profile Model
///
/// Maps response from `GET /auth/me`.
class UserProfile {
  final String userId;
  final int? tenantId;
  final int? orgId;
  final String orgCode;
  final String role;
  final String? scope;
  final String? fullName;
  final String? email;
  final String? companyPhone;
  final String? personalPhone;

  const UserProfile({
    required this.userId,
    this.tenantId,
    this.orgId,
    required this.orgCode,
    required this.role,
    this.scope,
    this.fullName,
    this.email,
    this.companyPhone,
    this.personalPhone,
  });

  factory UserProfile.fromJson(Map<String, dynamic> json) {
    final rawUserId = json['user_id']?.toString() ?? 'Not available';
    final rawOrgCode = json['org_code']?.toString() ?? 'Not available';
    final rawRole = json['role']?.toString() ?? 'Not available';

    final tenantVal = json['tenant_id'];
    final int? tenantId = tenantVal is int
        ? tenantVal
        : tenantVal is String
            ? int.tryParse(tenantVal)
            : null;

    final orgVal = json['org_id'];
    final int? orgId = orgVal is int
        ? orgVal
        : orgVal is String
            ? int.tryParse(orgVal)
            : null;

    return UserProfile(
      userId: rawUserId,
      tenantId: tenantId,
      orgId: orgId,
      orgCode: rawOrgCode,
      role: rawRole,
      scope: json['scope']?.toString(),
      fullName: json['full_name']?.toString() ?? json['name']?.toString(),
      email: json['email']?.toString(),
      companyPhone: json['company_phone']?.toString() ?? json['phone']?.toString(),
      personalPhone: json['personal_phone']?.toString(),
    );
  }

  @override
  String toString() => 'UserProfile(orgCode: $orgCode, role: $role, userId: $userId, companyPhone: $companyPhone)';
}
