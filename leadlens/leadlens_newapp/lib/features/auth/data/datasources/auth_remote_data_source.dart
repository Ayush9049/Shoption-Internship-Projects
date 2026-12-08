import 'dart:convert';
import 'package:http/http.dart' as http;
import '../../../../core/config/app_config.dart';
import '../../../../core/errors/app_error.dart';
import '../../../../core/errors/error_handler.dart';
import '../../../../core/errors/error_mapper.dart';
import '../../domain/models/auth_credentials.dart';
import '../../domain/models/login_response.dart';

abstract interface class AuthRemoteDataSource {
  Future<LoginResponse> login(LoginCredentials credentials);
}

final class HttpAuthRemoteDataSource implements AuthRemoteDataSource {
  final http.Client _client;
  final String _baseUrl;

  HttpAuthRemoteDataSource({
    http.Client? client,
    String? baseUrl,
  })  : _client = client ?? http.Client(),
        _baseUrl = baseUrl ?? AppConfig.apiBaseUrl;

  @override
  Future<LoginResponse> login(LoginCredentials credentials) async {
    final endpoint = Uri.parse('$_baseUrl/auth/login');

    try {
      final response = await _client
          .post(
            endpoint,
            headers: const {
              'Content-Type': 'application/json',
              'Accept': 'application/json',
            },
            body: jsonEncode(credentials.toJson()),
          )
          .timeout(AppConfig.requestTimeout);

      if (response.statusCode >= 200 && response.statusCode < 300) {
        final dynamic decoded = jsonDecode(response.body);
        if (decoded is! Map<String, dynamic>) {
          throw const MalformedResponseError(
            technicalDetails: 'Expected JSON object in login response',
          );
        }
        return LoginResponse.fromJson(decoded);
      } else {
        throw ErrorMapper.mapHttpResponse(response, isLoginRequest: true);
      }
    } catch (e, st) {
      ErrorHandler.logError(e, stackTrace: st, contextMessage: 'HttpAuthRemoteDataSource.login');
      if (e is AppError) rethrow;
      throw ErrorMapper.mapException(e, stackTrace: st, isLoginRequest: true);
    }
  }
}
