import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:path_provider/path_provider.dart';

class ApiService {
  static final GlobalKey<NavigatorState> navigatorKey = GlobalKey<NavigatorState>();

  static String get baseUrl {
    final envUrl = dotenv.env['API_BASE_URL'];
    if (envUrl != null && envUrl.isNotEmpty) {
      return envUrl;
    }
    return 'http://192.168.1.96:8000';
  }

  static String get crmBaseUrl {
    final crmUrl = dotenv.env['CRM_BASE_URL'];
    if (crmUrl != null && crmUrl.isNotEmpty) {
      return crmUrl;
    }
    return baseUrl;
  }

  static Future<String?> getToken() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString('access_token');
  }

  static Future<void> saveSession(String token, String role, String email, String name, String userId) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('access_token', token);
    await prefs.setString('user_role', role);
    await prefs.setString('user_email', email);
    await prefs.setString('user_name', name);
    await prefs.setString('user_id', userId);
  }

  static Future<void> clearSession() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('access_token');
    await prefs.remove('user_role');
    await prefs.remove('user_email');
    await prefs.remove('user_name');
    await prefs.remove('user_id');
    await prefs.remove('user_emp_id');
    await prefs.remove('user_org_id');
    await prefs.remove('user_system_id');
    await prefs.remove('user_is_approved');
    await prefs.remove('must_change_password');
  }

  /// Calls POST /auth/logout then clears local session.
  static Future<void> logout() async {
    try {
      final url = Uri.parse('$baseUrl/auth/logout');
      await http.post(url, headers: await _headers());
    } catch (e) {
      debugPrint('Server logout acknowledgment failed (ignored): $e');
    } finally {
      await clearSession();
    }
  }

  static Future<Map<String, String>> _headers() async {
    final headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
    final token = await getToken();
    if (token != null) {
      headers['Authorization'] = 'Bearer $token';
    }
    final prefs = await SharedPreferences.getInstance();
    final orgCode = prefs.getString('org_code');
    if (orgCode != null && orgCode.isNotEmpty) {
      headers['x-org-code'] = orgCode;
    }
    final tenantId = prefs.getString('user_org_id');
    if (tenantId != null && tenantId.isNotEmpty) {
      headers['x-tenant-id'] = tenantId;
    }
    return headers;
  }

  static Future<void> _handleUnauthorized(int statusCode) async {
    if (statusCode == 401) {
      await clearSession();
      WidgetsBinding.instance.addPostFrameCallback((_) {
        navigatorKey.currentState?.pushNamedAndRemoveUntil('/login', (route) => false);
      });
    }
  }

  // Helper HTTP methods that handle 401 Unauthorized globally
  static Future<http.Response> _get(Uri url) async {
    debugPrint('[API GET] Request URL: $url');
    final headers = await _headers();
    final response = await http.get(url, headers: headers);
    debugPrint('[API GET] Response Status: ${response.statusCode}');
    debugPrint('[API GET] Response Body: ${response.body}');
    await _handleUnauthorized(response.statusCode);
    return response;
  }

  static Future<http.Response> _post(Uri url, {Object? body}) async {
    debugPrint('[API POST] Request URL: $url');
    final headers = await _headers();
    final encodedBody = body != null ? jsonEncode(body) : null;
    debugPrint('[API POST] Request Body: $encodedBody');
    final response = await http.post(
      url, 
      headers: headers, 
      body: encodedBody,
    );
    debugPrint('[API POST] Response Status: ${response.statusCode}');
    debugPrint('[API POST] Response Body: ${response.body}');
    await _handleUnauthorized(response.statusCode);
    return response;
  }

  static Future<http.Response> _put(Uri url, {Object? body}) async {
    debugPrint('[API PUT] Request URL: $url');
    final headers = await _headers();
    final encodedBody = body != null ? jsonEncode(body) : null;
    debugPrint('[API PUT] Request Body: $encodedBody');
    final response = await http.put(
      url, 
      headers: headers, 
      body: encodedBody,
    );
    debugPrint('[API PUT] Response Status: ${response.statusCode}');
    debugPrint('[API PUT] Response Body: ${response.body}');
    await _handleUnauthorized(response.statusCode);
    return response;
  }

  static Future<http.Response> _delete(Uri url) async {
    debugPrint('[API DELETE] Request URL: $url');
    final headers = await _headers();
    final response = await http.delete(url, headers: headers);
    debugPrint('[API DELETE] Response Status: ${response.statusCode}');
    debugPrint('[API DELETE] Response Body: ${response.body}');
    await _handleUnauthorized(response.statusCode);
    return response;
  }

  static Future<List<Map<String, dynamic>>> getOrganisations() async {
    final url = Uri.parse('$baseUrl/auth/organisations');
    final response = await http.get(
      url,
      headers: {'Content-Type': 'application/json'},
    );
    if (response.statusCode == 200) {
      final List<dynamic> data = jsonDecode(response.body);
      return data.map((e) => Map<String, dynamic>.from(e as Map)).toList();
    } else {
      final errorDetail = _parseError(response.body);
      throw Exception(errorDetail);
    }
  }

  // ── Authentication ──

  static Future<Map<String, dynamic>> register({
    required String email,
    required String fullName,
    required String password,
    required String role,
    String? organisationId,
    String? organisationInviteCode,
  }) async {
    final url = Uri.parse('$baseUrl/auth/register');
    final response = await http.post(
      url,
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'email': email,
        'full_name': fullName,
        'password': password,
        'role': role,
        'organisation_id': organisationId,
        'organisation_invite_code': organisationInviteCode,
      }),
    );
    if (response.statusCode == 201) {
      return jsonDecode(response.body);
    } else {
      final errorDetail = _parseError(response.body);
      throw Exception(errorDetail);
    }
  }

  static Future<Map<String, dynamic>> login({
    required String orgCode,
    required String email,
    required String password,
  }) async {
    final url = Uri.parse('$baseUrl/auth/login');
    final response = await http.post(
      url,
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'org_code': orgCode,
        'email': email,
        'password': password,
      }),
    );
    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      final errorDetail = _parseError(response.body);
      throw Exception(errorDetail);
    }
  }

  static Future<Map<String, dynamic>> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    final url = Uri.parse('$baseUrl/auth/change-password');
    final response = await _post(
      url,
      body: {
        'current_password': currentPassword,
        'new_password': newPassword,
      },
    );
    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      final errorDetail = _parseError(response.body);
      throw Exception(errorDetail);
    }
  }

  // ── Users ──

  static Future<Map<String, dynamic>> getMe() async {
    // Attempt /auth/me first (Bridge model Phase 2), fallback to /users/me
    final authMeUrl = Uri.parse('$baseUrl/auth/me');
    final authRes = await _get(authMeUrl);
    if (authRes.statusCode == 200) {
      return jsonDecode(authRes.body);
    }

    final url = Uri.parse('$baseUrl/users/me');
    final response = await _get(url);
    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      throw Exception(_parseError(response.body));
    }
  }

  static Future<Map<String, dynamic>> updateMyTrackingActive(bool active) async {
    // Tracking active status is managed locally on-device in Phase 2
    return {'status': 'ok', 'active': active};
  }

  static Future<Map<String, dynamic>> fetchMyCallStats() async {
    // Phase 2 computes call statistics from local SQLite call logs
    return {
      'total_calls': 0,
      'connected_calls': 0,
      'total_duration': 0,
      'incoming_count': 0,
      'outgoing_count': 0,
      'missed_count': 0,
    };
  }

  static Future<Map<String, dynamic>> updateTrackingStatus({
    required String empId,
    required String organisationId,
    required String systemId,
    required bool isTrackingEnabled,
    required String lastActivityTimestamp,
  }) async {
    return {'status': 'ok'};
  }

  static Future<List<dynamic>> getPendingUsers() async {
    final url = Uri.parse('$baseUrl/users/pending');
    final response = await _get(url);
    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      throw Exception(_parseError(response.body));
    }
  }

  static Future<List<dynamic>> getMyTeam() async {
    final url = Uri.parse('$baseUrl/users/my-team');
    final response = await _get(url);
    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      throw Exception(_parseError(response.body));
    }
  }

  static Future<Map<String, dynamic>> approveUser({
    required String userId,
    String? leaderId,
  }) async {
    final url = Uri.parse('$baseUrl/users/approve');
    final response = await _post(
      url,
      body: {
        'user_id': userId,
        'leader_id': leaderId,
      },
    );
    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      throw Exception(_parseError(response.body));
    }
  }

  // ── Sync Calls ──

  static Map<String, dynamic> _formatCallEvent(Map<String, dynamic> raw) {
    if (raw.containsKey('event_type') && raw.containsKey('data')) {
      return raw;
    }

    final rawType = (raw['call_type'] ?? 'outgoing').toString().toLowerCase();
    final duration = (raw['duration_seconds'] as num? ?? 0).toInt();

    String callType = 'outgoing';
    String callStatus = duration > 0 ? 'Success' : 'UnAnswered';
    String callSubType = 'Dialed';

    if (rawType.contains('in')) {
      callType = 'incoming';
      if (duration > 0) {
        callStatus = 'Success';
        callSubType = 'Answered';
      } else {
        callStatus = 'UnAnswered';
        callSubType = 'Missed';
      }
    } else if (rawType.contains('miss')) {
      callType = 'incoming';
      callStatus = 'UnAnswered';
      callSubType = 'Missed';
    } else if (rawType.contains('reject') || rawType.contains('block')) {
      callType = 'incoming';
      callStatus = 'UnAnswered';
      callSubType = 'Missed';
    } else {
      callType = 'outgoing';
      if (duration > 0) {
        callStatus = 'Success';
        callSubType = 'Dialed';
      } else {
        callStatus = 'UnAnswered';
        callSubType = 'Dialed';
      }
    }

    DateTime callTime = DateTime.now().toUtc();
    final rawTs = raw['timestamp']?.toString();
    if (rawTs != null && rawTs.isNotEmpty && rawTs != 'Unknown') {
      final parsed = DateTime.tryParse(rawTs);
      if (parsed != null) {
        callTime = parsed.toUtc();
      } else {
        try {
          final parts = rawTs.split(' ');
          if (parts.length >= 2) {
            final dateParts = parts[0].split('-');
            final timeParts = parts[1].split(':');
            if (dateParts.length == 3 && timeParts.length >= 2) {
              final day = int.parse(dateParts[0]);
              final monthStr = dateParts[1].toLowerCase();
              const months = {
                'jan': 1, 'feb': 2, 'mar': 3, 'apr': 4, 'may': 5, 'jun': 6,
                'jul': 7, 'aug': 8, 'sep': 9, 'oct': 10, 'nov': 11, 'dec': 12
              };
              final month = months[monthStr] ?? 1;
              final year = int.parse(dateParts[2]);
              final hour = int.parse(timeParts[0]);
              final minute = int.parse(timeParts[1]);
              callTime = DateTime.utc(year, month, day, hour, minute);
            }
          }
        } catch (_) {}
      }
    }

    final systemCallId = (raw['system_call_id'] != null && raw['system_call_id'].toString().isNotEmpty)
        ? raw['system_call_id'].toString()
        : 'call_${DateTime.now().millisecondsSinceEpoch}_${raw['phone_number']}';

    final phoneNumber = (raw['phone_number'] != null && raw['phone_number'].toString().isNotEmpty)
        ? raw['phone_number'].toString()
        : 'Unknown';

    return {
      'event_type': 'call.synced',
      'event_timestamp': DateTime.now().toUtc().toIso8601String(),
      'data': {
        'system_call_id': systemCallId,
        'phone_number': phoneNumber,
        'call_type': callType,
        'call_status': callStatus,
        'call_sub_type': callSubType,
        'duration_seconds': duration,
        'call_timestamp': callTime.toIso8601String(),
      },
    };
  }

  static Future<dynamic> syncCalls(List<Map<String, dynamic>> logs) async {
    if (logs.isEmpty) return {'synced_count': 0};
    final events = logs.map((log) => _formatCallEvent(log)).toList();
    final url = Uri.parse('$baseUrl/mobile/call-logs/sync');
    final response = await _post(url, body: events);
    if (response.statusCode == 200 || response.statusCode == 201) {
      return jsonDecode(response.body);
    } else {
      throw Exception(_parseError(response.body));
    }
  }

  static Future<List<dynamic>> getMyCallLogs({
    int limit = 100,
    int offset = 0,
    String? startDate,
    String? endDate,
  }) async {
    // In Phase 2, call logs are stored locally in SQLite on device
    return [];
  }

  // ── Reports ──

  static Future<Map<String, dynamic>> getReports({
    String? leaderId,
    String? warriorId,
    String? startDate,
    String? endDate,
  }) async {
    final Map<String, String> queryParams = {};
    if (leaderId != null) queryParams['leader_id'] = leaderId;
    if (warriorId != null) queryParams['warrior_id'] = warriorId;
    if (startDate != null) queryParams['start_date'] = startDate;
    if (endDate != null) queryParams['end_date'] = endDate;

    final uri = Uri.parse('$baseUrl/calls/reports').replace(queryParameters: queryParams);
    final response = await _get(uri);
    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      throw Exception(_parseError(response.body));
    }
  }

  static Future<File> downloadReportAsFile({
    required String format,
    String? leaderId,
    String? warriorId,
    String? startDate,
    String? endDate,
  }) async {
    final Map<String, String> queryParams = {};
    if (leaderId != null) queryParams['leader_id'] = leaderId;
    if (warriorId != null) queryParams['warrior_id'] = warriorId;
    if (startDate != null) queryParams['start_date'] = startDate;
    if (endDate != null) queryParams['end_date'] = endDate;

    final uri = Uri.parse('$baseUrl/calls/reports/export/$format').replace(queryParameters: queryParams);
    debugPrint('API download URL: $uri');
    final response = await _get(uri);
    
    if (response.statusCode == 200) {
      final dir = await getTemporaryDirectory();
      final now = DateTime.now();
      final ext = format == 'pdf' ? 'pdf' : 'csv';
      final filename = 'report_${now.year}${now.month.toString().padLeft(2, '0')}${now.day.toString().padLeft(2, '0')}_${now.hour}${now.minute}.$ext';
      final file = File('${dir.path}/$filename');
      await file.writeAsBytes(response.bodyBytes);
      return file;
    } else {
      throw Exception('Failed to download report: ${response.statusCode}');
    }
  }

  // ── Org Employees ──

  static Future<List<dynamic>> getOrgEmployees() async {
    final url = Uri.parse('$baseUrl/org-employees/');
    final response = await _get(url);
    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      throw Exception(_parseError(response.body));
    }
  }

  static Future<Map<String, dynamic>> addOrgEmployee(String employeeId, String? email) async {
    final url = Uri.parse('$baseUrl/org-employees/');
    final response = await _post(
      url,
      body: {
        'employee_id': employeeId,
        'email': email,
      },
    );
    if (response.statusCode == 201) {
      return jsonDecode(response.body);
    } else {
      throw Exception(_parseError(response.body));
    }
  }

  static Future<Map<String, dynamic>> bulkUploadOrgEmployees(List<Map<String, String>> employees) async {
    final url = Uri.parse('$baseUrl/org-employees/bulk-upload');
    final request = http.MultipartRequest('POST', url);
    
    final headers = await _headers();
    request.headers.addAll(headers);
    
    final buffer = StringBuffer();
    buffer.writeln('employee_id,email');
    for (final emp in employees) {
      buffer.writeln('${emp['employee_id']},${emp['email'] ?? ''}');
    }
    
    request.files.add(
      http.MultipartFile.fromString(
        'file',
        buffer.toString(),
        filename: 'employees.csv',
      ),
    );
    
    final streamedResponse = await request.send();
    final response = await http.Response.fromStream(streamedResponse);
    await _handleUnauthorized(response.statusCode);
    
    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      throw Exception(_parseError(response.body));
    }
  }

  static Future<Map<String, dynamic>> uploadEmployeesFile(String filePath, String fileName) async {
    final url = Uri.parse('$baseUrl/org-employees/bulk-upload');
    final request = http.MultipartRequest('POST', url);
    
    final headers = await _headers();
    request.headers.addAll(headers);
    
    request.files.add(
      await http.MultipartFile.fromPath(
        'file',
        filePath,
        filename: fileName,
      ),
    );
    
    final streamedResponse = await request.send();
    final response = await http.Response.fromStream(streamedResponse);
    await _handleUnauthorized(response.statusCode);
    
    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      throw Exception(_parseError(response.body));
    }
  }

  static Future<Map<String, dynamic>> updateOrgEmployeeTrackingNeeded(String employeeId, bool needed) async {
    final url = Uri.parse('$baseUrl/org-employees/$employeeId/tracking-needed?needed=$needed');
    final response = await _put(url);
    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      throw Exception(_parseError(response.body));
    }
  }

  static String _parseError(String body) {
    try {
      final parsed = jsonDecode(body);
      if (parsed is Map && parsed.containsKey('detail')) {
        final detail = parsed['detail'];
        if (detail is List && detail.isNotEmpty) {
          final first = detail.first;
          if (first is Map && first.containsKey('msg')) {
            return first['msg'].toString();
          }
        }
        return detail.toString();
      }
    } catch (_) {}
    return 'An unexpected error occurred ($body)';
  }

  // ── Admin management endpoints ──

  static Future<List<dynamic>> getAllUsers() async {
    final url = Uri.parse('$baseUrl/users/');
    final response = await _get(url);
    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      throw Exception(_parseError(response.body));
    }
  }

  static Future<Map<String, dynamic>> updateAdminUser(
    String userId, {
    String? fullName,
    String? email,
    String? role,
    String? managerId,
    bool? isActive,
    bool? isApproved,
    String? systemId,
  }) async {
    final url = Uri.parse('$baseUrl/users/$userId');
    final Map<String, dynamic> payload = {};
    if (fullName != null) payload['full_name'] = fullName;
    if (email != null) payload['email'] = email;
    if (role != null) payload['role'] = role;
    if (managerId != null) payload['manager_id'] = managerId == 'none' ? null : managerId;
    if (isActive != null) payload['is_active'] = isActive;
    if (isApproved != null) payload['is_approved'] = isApproved;
    if (systemId != null) payload['system_id'] = systemId.isEmpty ? null : systemId;

    final response = await _put(url, body: payload);
    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      throw Exception(_parseError(response.body));
    }
  }

  static Future<Map<String, dynamic>> deleteUser(String userId) async {
    final url = Uri.parse('$baseUrl/users/$userId');
    final response = await _delete(url);
    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      throw Exception(_parseError(response.body));
    }
  }

  /// Fetches leads assigned to a specific user by email or user ID from CRM API
  /// Uses Bearer token with embedded org_code / tenant_id and x-org-code header for strict tenant isolation
  static Future<List<Map<String, dynamic>>> fetchAssignedLeads(
    String userIdentifier, {
    int? campaignId,
    String? status,
    String? search,
    int page = 1,
    int pageSize = 100,
  }) async {
    try {
      final trimmed = userIdentifier.trim();
      final targetUser = trimmed.isEmpty ? 'me' : trimmed;
      final encoded = Uri.encodeComponent(targetUser);

      final Map<String, String> queryParams = {
        'page': page.toString(),
        'page_size': pageSize.toString(),
      };
      if (campaignId != null) {
        queryParams['campaign_id'] = campaignId.toString();
      }
      if (status != null && status.isNotEmpty && status.toLowerCase() != 'all') {
        queryParams['status'] = status.toLowerCase();
      }
      if (search != null && search.trim().isNotEmpty) {
        queryParams['search'] = search.trim();
      }

      final uri = Uri.parse('$crmBaseUrl/crm/users/$encoded/leads').replace(queryParameters: queryParams);
      debugPrint('[CRM API] Fetching assigned leads: $uri');

      final headers = await _headers();
      final response = await http.get(uri, headers: headers).timeout(
        const Duration(seconds: 15),
        onTimeout: () => throw Exception('Connection to CRM backend at $crmBaseUrl timed out.'),
      );

      debugPrint('[CRM API] Response Status: ${response.statusCode}');
      debugPrint('[CRM API] Response Body: ${response.body}');
      await _handleUnauthorized(response.statusCode);

      if (response.statusCode == 200) {
        final decoded = jsonDecode(response.body);
        if (decoded is Map && decoded.containsKey('items')) {
          return List<Map<String, dynamic>>.from(decoded['items']);
        }
        if (decoded is List) {
          return List<Map<String, dynamic>>.from(decoded);
        }
        return [];
      } else {
        final err = _parseError(response.body);
        debugPrint('[CRM API] fetchAssignedLeads failed: ${response.statusCode} - $err');
        throw Exception(err);
      }
    } catch (e) {
      debugPrint('[CRM API] fetchAssignedLeads exception: $e');
      rethrow;
    }
  }

  // ── Auto-Dialer Session & Pause/Stop Control ──

  static Future<Map<String, dynamic>> updateDialerSession({
    required String action, // 'start', 'pause', 'resume', 'end'
    String? reason,
    String? notes,
    int? campaignId,
    Map<String, dynamic>? metadata,
  }) async {
    final url = Uri.parse('$baseUrl/agent/dialer/session');
    final Map<String, dynamic> body = {'action': action};
    if (reason != null && reason.trim().isNotEmpty) body['reason'] = reason.trim();
    if (notes != null && notes.trim().isNotEmpty) body['notes'] = notes.trim();
    if (campaignId != null) body['campaign_id'] = campaignId;
    if (metadata != null) body['metadata'] = metadata;

    final response = await _post(url, body: body);
    if (response.statusCode == 200 || response.statusCode == 201) {
      return jsonDecode(response.body);
    } else {
      throw Exception(_parseError(response.body));
    }
  }

  static Future<Map<String, dynamic>> getDialerSessionStatus() async {
    final url = Uri.parse('$baseUrl/agent/dialer/session/status');
    final response = await _get(url);
    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      throw Exception(_parseError(response.body));
    }
  }
}

