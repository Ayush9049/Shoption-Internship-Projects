import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import '../config/app_config.dart';
import '../errors/app_error.dart';
import '../errors/error_handler.dart';
import '../errors/error_mapper.dart';
import '../../features/auth/data/datasources/auth_secure_storage.dart';
import '../../features/auth/domain/models/auth_session.dart';

/// Centralized authenticated networking client for LeadLens Enterprise.
///
/// Automatically attaches Authorization header: `<token_type> <access_token>`.
/// Exposes organization context without screens needing to query secure storage directly.
/// Handles 401 (session expired) and 403 (forbidden) safely without infinite loops.
class ApiClient {
  final http.Client _client;
  final AuthStorageDataSource storage;
  final String _baseUrl;
  void Function()? onSessionExpired;
  void Function(String message)? onAccountDeactivated;

  // Cached in-memory active session for high performance
  AuthSession? _cachedSession;

  ApiClient({
    http.Client? client,
    required this.storage,
    String? baseUrl,
    this.onSessionExpired,
    this.onAccountDeactivated,
  })  : _client = client ?? http.Client(),
        _baseUrl = baseUrl ?? AppConfig.apiBaseUrl;

  /// Exposes active Base URL
  String get baseUrl => _baseUrl;

  /// Exposes active session if available
  AuthSession? get currentSession => _cachedSession;

  /// Direct getters for active organization context
  String? get currentOrgCode => _cachedSession?.orgCode;
  int? get currentOrgId => _cachedSession?.orgId;
  String? get currentAccessToken => _cachedSession?.accessToken;

  /// Updates the in-memory cached session
  void updateSession(AuthSession? session) {
    _cachedSession = session;
  }

  /// Clears in-memory session
  void clearSession() {
    _cachedSession = null;
  }

  /// Synchronizes memory cache with secure storage
  Future<AuthSession?> syncSession() async {
    _cachedSession = await storage.readSession();
    return _cachedSession;
  }

  /// Sends a GET request
  Future<http.Response> get(
    String path, {
    Map<String, String>? headers,
    bool requiresAuth = true,
    Duration? timeout,
  }) async {
    return _sendRequest(
      () async {
        final uri = _resolveUri(path);
        final resolvedHeaders = await _buildHeaders(headers, requiresAuth);
        return _client
            .get(uri, headers: resolvedHeaders)
            .timeout(timeout ?? AppConfig.requestTimeout);
      },
      contextMessage: 'GET $path',
      requiresAuth: requiresAuth,
    );
  }

  /// Sends a POST request
  Future<http.Response> post(
    String path, {
    Map<String, String>? headers,
    Object? body,
    bool requiresAuth = true,
    Duration? timeout,
  }) async {
    return _sendRequest(
      () async {
        final uri = _resolveUri(path);
        final resolvedHeaders = await _buildHeaders(headers, requiresAuth);
        final encodedBody = body is Map || body is List ? jsonEncode(body) : body;
        return _client
            .post(uri, headers: resolvedHeaders, body: encodedBody)
            .timeout(timeout ?? AppConfig.requestTimeout);
      },
      contextMessage: 'POST $path',
      requiresAuth: requiresAuth,
      logBody: body,
    );
  }

  /// Sends a PUT request
  Future<http.Response> put(
    String path, {
    Map<String, String>? headers,
    Object? body,
    bool requiresAuth = true,
    Duration? timeout,
  }) async {
    return _sendRequest(
      () async {
        final uri = _resolveUri(path);
        final resolvedHeaders = await _buildHeaders(headers, requiresAuth);
        final encodedBody = body is Map || body is List ? jsonEncode(body) : body;
        return _client
            .put(uri, headers: resolvedHeaders, body: encodedBody)
            .timeout(timeout ?? AppConfig.requestTimeout);
      },
      contextMessage: 'PUT $path',
      requiresAuth: requiresAuth,
      logBody: body,
    );
  }

  /// Sends a PATCH request
  Future<http.Response> patch(
    String path, {
    Map<String, String>? headers,
    Object? body,
    bool requiresAuth = true,
    Duration? timeout,
  }) async {
    return _sendRequest(
      () async {
        final uri = _resolveUri(path);
        final resolvedHeaders = await _buildHeaders(headers, requiresAuth);
        final encodedBody = body is Map || body is List ? jsonEncode(body) : body;
        return _client
            .patch(uri, headers: resolvedHeaders, body: encodedBody)
            .timeout(timeout ?? AppConfig.requestTimeout);
      },
      contextMessage: 'PATCH $path',
      requiresAuth: requiresAuth,
      logBody: body,
    );
  }

  /// Sends a DELETE request
  Future<http.Response> delete(
    String path, {
    Map<String, String>? headers,
    Object? body,
    bool requiresAuth = true,
    Duration? timeout,
  }) async {
    return _sendRequest(
      () async {
        final uri = _resolveUri(path);
        final resolvedHeaders = await _buildHeaders(headers, requiresAuth);
        final encodedBody = body is Map || body is List ? jsonEncode(body) : body;
        return _client
            .delete(uri, headers: resolvedHeaders, body: encodedBody)
            .timeout(timeout ?? AppConfig.requestTimeout);
      },
      contextMessage: 'DELETE $path',
      requiresAuth: requiresAuth,
      logBody: body,
    );
  }

  Uri _resolveUri(String path) {
    if (path.startsWith('http://') || path.startsWith('https://')) {
      return Uri.parse(path);
    }
    final formattedPath = path.startsWith('/') ? path : '/$path';
    return Uri.parse('$_baseUrl$formattedPath');
  }

  Future<Map<String, String>> _buildHeaders(
    Map<String, String>? additionalHeaders,
    bool requiresAuth,
  ) async {
    final headers = <String, String>{
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };

    if (requiresAuth) {
      final session = _cachedSession ?? await syncSession();
      if (session == null) {
        throw const UnauthorizedError(
          technicalDetails: 'No active session found for authenticated request',
        );
      }
      headers['Authorization'] = session.authorizationHeader;
    }

    if (additionalHeaders != null) {
      headers.addAll(additionalHeaders);
    }

    return headers;
  }

  Future<http.Response> _sendRequest(
    Future<http.Response> Function() requestFn, {
    required String contextMessage,
    required bool requiresAuth,
    Object? logBody,
  }) async {
    if (kDebugMode) {
      debugPrint('┌─ API REQUEST ─────────────────────────');
      debugPrint('│ → $contextMessage');
      if (logBody != null) {
        final bodyStr = jsonEncode(logBody);
        debugPrint('│ Body: ${bodyStr.length > 500 ? '${bodyStr.substring(0, 500)}...' : bodyStr}');
      }
      debugPrint('└───────────────────────────────────────');
    }
    try {
      final response = await requestFn();
      if (kDebugMode) {
        final responseStr = response.body;
        debugPrint('┌─ API RESPONSE ────────────────────────');
        debugPrint('│ ← $contextMessage [${response.statusCode}]');
        debugPrint('│ ${responseStr.length > 500 ? '${responseStr.substring(0, 500)}...' : responseStr}');
        debugPrint('└───────────────────────────────────────');
      }

      // Check HTTP status code
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return response;
      }

      // Handle 401 (Session expired on authenticated endpoint)
      if (response.statusCode == 401 && requiresAuth) {
        clearSession();
        await storage.clearSession();
        onSessionExpired?.call();
        throw const SessionExpiredError(
          technicalDetails: '401 received from server on authenticated endpoint',
        );
      }

      // Handle 403 (Forbidden — check for deactivation first, then generic)
      if (response.statusCode == 403) {
        // Parse body to detect USER_DEACTIVATED code
        final mapped = ErrorMapper.mapHttpResponse(response);
        if (mapped is AccountDeactivatedError) {
          // Clear session — tokens are already revoked server-side
          clearSession();
          await storage.clearSession();
          onAccountDeactivated?.call(mapped.message);
          throw mapped;
        }
        throw const ForbiddenError(
          technicalDetails: '403 received from server',
        );
      }

      throw ErrorMapper.mapHttpResponse(response);
    } catch (e, st) {
      ErrorHandler.logError(e, stackTrace: st, contextMessage: contextMessage);
      if (e is AppError) rethrow;
      throw ErrorMapper.mapException(e, stackTrace: st);
    }
  }
}
