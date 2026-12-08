import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../../../../core/network/api_client.dart';
import '../../data/employee_directory_data.dart';

/// Indicates whether an admin-registered user was matched by their Company or Personal phone number.
enum AdminPhoneType {
  company,
  personal,
}

/// Represents a successful match against an admin-created user in the organization.
class AdminEmployeeMatch {
  final EmployeeRecord employee;
  final AdminPhoneType phoneType;

  const AdminEmployeeMatch({
    required this.employee,
    required this.phoneType,
  });

  bool get isCompanyPhone => phoneType == AdminPhoneType.company;
  bool get isPersonalPhone => phoneType == AdminPhoneType.personal;
}

/// Dynamic enterprise employee directory service.
/// Exclusively uses employees created via the Admin website's Add User function
/// and fetched from the backend API (`/mobile/tracking/colleagues`).
abstract final class EmployeeDirectoryService {
  static final List<EmployeeRecord> _dynamicEmployees = [];
  static bool _isInitialized = false;

  static const String _storageKey = 'leadlens_dynamic_colleagues_v1';
  static const FlutterSecureStorage _storage = FlutterSecureStorage(
    aOptions: AndroidOptions(),
    iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock),
  );

  /// Initializes cached directory from secure storage
  static Future<void> init() async {
    if (_isInitialized) return;
    try {
      final raw = await _storage.read(key: _storageKey);
      if (raw != null && raw.isNotEmpty) {
        final decoded = jsonDecode(raw);
        if (decoded is List) {
          _dynamicEmployees.clear();
          for (final item in decoded) {
            if (item is Map<String, dynamic>) {
              _dynamicEmployees.add(EmployeeRecord(
                sNo: item['srNo'] ?? item['sNo'] is int ? item['srNo'] as int : int.tryParse(item['srNo']?.toString() ?? '0') ?? 0,
                fullName: item['fullName']?.toString() ?? '',
                designation: item['designation']?.toString() ?? 'Team Member',
                officialGmail: item['officialGmail']?.toString() ?? '',
                companyPhone: item['companyPhone']?.toString() ?? '',
                personalPhone: item['personalPhone']?.toString() ?? '',
                userId: item['userId']?.toString() ?? '',
              ));
            }
          }
        }
      }
      _isInitialized = true;
    } catch (e) {
      debugPrint('[EmployeeDirectoryService] Error reading stored colleagues: $e');
      _isInitialized = true;
    }
  }

  /// Syncs live organization colleagues from backend API
  static Future<void> syncFromBackend(ApiClient apiClient) async {
    try {
      final response = await apiClient.get('/mobile/tracking/colleagues');
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final decoded = jsonDecode(response.body);
        if (decoded is List) {
          final list = <EmployeeRecord>[];
          for (final item in decoded) {
            if (item is Map<String, dynamic>) {
              final id = item['id'] is int ? item['id'] as int : int.tryParse(item['id']?.toString() ?? '0') ?? 0;
              final name = item['full_name']?.toString() ?? '';
              final desig = item['designation']?.toString() ?? item['designation_title']?.toString() ?? 'Team Member';
              final email = item['email']?.toString() ?? '';
              final compPhone = item['company_phone']?.toString() ?? '';
              final persPhone = item['personal_phone']?.toString() ?? '';

              list.add(EmployeeRecord(
                sNo: id,
                fullName: name,
                designation: desig,
                officialGmail: email,
                companyPhone: compPhone,
                personalPhone: persPhone,
                userId: email,
              ));
            }
          }

          if (list.isNotEmpty) {
            _dynamicEmployees.clear();
            _dynamicEmployees.addAll(list);

            // Persist to storage
            final jsonList = list
                .map((e) => {
                      's_no': e.sNo,
                      'srNo': e.sNo,
                      'fullName': e.fullName,
                      'designation': e.designation,
                      'officialGmail': e.officialGmail,
                      'companyPhone': e.companyPhone,
                      'personalPhone': e.personalPhone,
                      'userId': e.userId,
                    })
                .toList();
            await _storage.write(key: _storageKey, value: jsonEncode(jsonList));
            debugPrint('[EmployeeDirectoryService] Synced ${list.length} colleagues from backend');
          }
        }
      }
    } catch (e) {
      debugPrint('[EmployeeDirectoryService] Background sync error: $e');
    }
  }

  /// List of active employees registered via Admin website
  static List<EmployeeRecord> get allEmployees => List.unmodifiable(_dynamicEmployees);

  @visibleForTesting
  static void setDynamicEmployees(List<EmployeeRecord> employees) {
    _dynamicEmployees.clear();
    _dynamicEmployees.addAll(employees);
  }

  /// Normalizes any raw phone number into a standard 10-digit mobile string.
  static String normalizePhone(String? phone) {
    if (phone == null || phone.isEmpty) return '';
    var digits = phone.replaceAll(RegExp(r'\D'), '');
    if (digits.length == 12 && digits.startsWith('91')) {
      digits = digits.substring(2);
    } else if (digits.length == 11 && digits.startsWith('0')) {
      digits = digits.substring(1);
    } else if (digits.length > 10) {
      digits = digits.substring(digits.length - 10);
    }
    return digits;
  }

  /// Exclusively checks numbers registered via the Admin website's Add User function.
  /// Returns the employee record and whether the matched number was their Company or Personal phone.
  static AdminEmployeeMatch? findAdminUserMatch(String? phone) {
    final clean = normalizePhone(phone);
    if (clean.isEmpty || clean.length < 10) return null;

    for (final emp in _dynamicEmployees) {
      if (emp.companyPhone.isNotEmpty && normalizePhone(emp.companyPhone) == clean) {
        return AdminEmployeeMatch(employee: emp, phoneType: AdminPhoneType.company);
      }
      if (emp.personalPhone.isNotEmpty && normalizePhone(emp.personalPhone) == clean) {
        return AdminEmployeeMatch(employee: emp, phoneType: AdminPhoneType.personal);
      }
    }
    return null;
  }

  /// Finds an employee whose company or personal number matches the given phone.
  static EmployeeRecord? findByPhone(String? phone) => findAdminUserMatch(phone)?.employee;

  /// Checks if a contact phone number belongs to an admin-registered colleague.
  static bool isColleague(String? phone) => findAdminUserMatch(phone) != null;

  /// Looks up an employee by User ID or Official Gmail (case-insensitive).
  static EmployeeRecord? findByUserIdOrEmail(String? identifier) {
    if (identifier == null || identifier.trim().isEmpty) return null;
    final cleanId = identifier.trim().toLowerCase();

    for (final emp in _dynamicEmployees) {
      if (emp.userId.trim().toLowerCase() == cleanId ||
          emp.officialGmail.trim().toLowerCase() == cleanId) {
        return emp;
      }
      final userPrefix = emp.userId.split('@').first.toLowerCase();
      final inputPrefix = cleanId.split('@').first.toLowerCase();
      if (userPrefix.isNotEmpty && userPrefix == inputPrefix) {
        return emp;
      }
    }
    return null;
  }

  /// Looks up an employee by name (fuzzy case-insensitive match).
  static EmployeeRecord? findByName(String? name) {
    if (name == null || name.trim().isEmpty) return null;
    final cleanName = name.trim().toLowerCase().replaceAll(RegExp(r'\s+'), ' ');

    for (final emp in _dynamicEmployees) {
      final empName = emp.fullName.toLowerCase().replaceAll(RegExp(r'\s+'), ' ');
      if (empName == cleanName) return emp;
      if (cleanName.length >= 4 && (empName.contains(cleanName) || cleanName.contains(empName))) {
        return emp;
      }
    }
    return null;
  }

  /// Convenience matcher trying User ID, Name, and Phone in order.
  static EmployeeRecord? findBestMatch({
    String? userId,
    String? name,
    String? phone,
  }) {
    if (userId != null && userId.isNotEmpty) {
      final byId = findByUserIdOrEmail(userId);
      if (byId != null) return byId;
    }
    if (name != null && name.isNotEmpty) {
      final byName = findByName(name);
      if (byName != null) return byName;
    }
    if (phone != null && phone.isNotEmpty) {
      final byPhone = findByPhone(phone);
      if (byPhone != null) return byPhone;
    }
    return null;
  }
}
