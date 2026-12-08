import 'organization_profile.dart';
import 'user_profile.dart';

/// Aggregates user profile and organization details for the My Profile screen.
class ProfileData {
  final UserProfile user;
  final OrganizationProfile organization;

  const ProfileData({
    required this.user,
    required this.organization,
  });

  /// The four required fields:
  String get orgCode => user.orgCode.isNotEmpty ? user.orgCode : organization.orgCode;
  String get role => user.role;
  String get orgName => organization.orgName;
  String get status => organization.status;
}
