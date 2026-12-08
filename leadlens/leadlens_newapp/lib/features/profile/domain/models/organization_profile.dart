/// LeadLens Enterprise — Organization Profile Model
///
/// Maps response from `GET /auth/organization`.
class OrganizationProfile {
  final int? id;
  final String orgCode;
  final String orgName;
  final String? gstNumber;
  final String status;
  final String? createdAt;

  const OrganizationProfile({
    this.id,
    required this.orgCode,
    required this.orgName,
    this.gstNumber,
    required this.status,
    this.createdAt,
  });

  factory OrganizationProfile.fromJson(Map<String, dynamic> json) {
    final rawId = json['id'];
    final int? id = rawId is int
        ? rawId
        : rawId is String
            ? int.tryParse(rawId)
            : null;

    final rawOrgCode = json['org_code']?.toString() ?? 'Not available';
    final rawOrgName = json['org_name']?.toString() ?? 'Not available';
    final rawStatus = json['status']?.toString() ?? 'Not available';

    return OrganizationProfile(
      id: id,
      orgCode: rawOrgCode,
      orgName: rawOrgName,
      gstNumber: json['gst_number']?.toString(),
      status: rawStatus,
      createdAt: json['created_at']?.toString(),
    );
  }

  @override
  String toString() => 'OrganizationProfile(orgName: $orgName, status: $status, orgCode: $orgCode)';
}
