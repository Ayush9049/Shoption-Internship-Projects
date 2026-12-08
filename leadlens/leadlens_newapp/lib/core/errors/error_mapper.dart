import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'app_error.dart';
import 'app_error_messages.dart';

/// Centralized mapper that converts raw exceptions, network failures,
/// and HTTP status codes into strongly-typed [AppError] instances.
abstract final class ErrorMapper {
  /// Maps any caught dynamic error or exception into a safe [AppError].
  static AppError mapException(
    Object error, {
    StackTrace? stackTrace,
    bool isLoginRequest = false,
  }) {
    if (error is AppError) {
      return error;
    }

    if (error is SocketException) {
      return NetworkError(
        technicalDetails: error.message,
      );
    }

    if (error is http.ClientException) {
      return NetworkError(
        technicalDetails: error.message,
      );
    }

    if (error is TimeoutException) {
      return TimeoutError(
        technicalDetails: error.message,
      );
    }

    if (error is FormatException) {
      return MalformedResponseError(
        technicalDetails: error.message,
      );
    }

    if (error is TypeError) {
      return MalformedResponseError(
        technicalDetails: error.toString(),
      );
    }

    return UnexpectedError(
      technicalDetails: error.toString(),
    );
  }

  /// Maps an HTTP response to an appropriate [AppError] when status is not 2xx.
  static AppError mapHttpResponse(
    http.Response response, {
    bool isLoginRequest = false,
  }) {
    final status = response.statusCode;
    String? backendDetail;
    String? backendCode;

    try {
      if (response.body.isNotEmpty) {
        final decoded = jsonDecode(response.body);
        if (decoded is Map<String, dynamic>) {
          backendDetail = decoded['detail']?.toString() ??
              decoded['message']?.toString() ??
              decoded['error']?.toString();
          backendCode = decoded['code']?.toString();
        }
      }
    } catch (_) {
      // Body was not JSON; ignore parsing failure
    }

    final detailLower = backendDetail?.toLowerCase() ?? '';

    if (isLoginRequest) {
      if (status == 401 || (status == 400 && (detailLower.contains('credential') || detailLower.contains('password')))) {
        return InvalidCredentialsError(
          technicalDetails: backendDetail,
          statusCode: status,
        );
      }

      if (status == 404 || (status == 400 && detailLower.contains('org'))) {
        return InvalidOrganizationError(
          technicalDetails: backendDetail,
          statusCode: status,
        );
      }
    }

    if (backendCode != null && backendCode.isNotEmpty) {
      // CRITICAL: USER_DEACTIVATED must be caught before the generic BackendApiError
      // so the ApiClient can pattern-match and trigger the deactivation flow.
      if (backendCode == 'USER_DEACTIVATED') {
        return AccountDeactivatedError(
          message: backendDetail ?? AppErrorMessages.accountDeactivated,
          technicalDetails: backendDetail,
          statusCode: status,
        );
      }
      return BackendApiError(
        message: backendDetail ?? 'Error code: $backendCode',
        code: backendCode,
        technicalDetails: backendDetail,
        statusCode: status,
      );
    }

    switch (status) {
      case 401:
        return isLoginRequest
            ? InvalidCredentialsError(
                technicalDetails: backendDetail,
                statusCode: status,
              )
            : SessionExpiredError(
                technicalDetails: backendDetail,
                statusCode: status,
              );

      case 403:
        return ForbiddenError(
          technicalDetails: backendDetail,
          statusCode: status,
        );

      case 404:
        return isLoginRequest
            ? InvalidOrganizationError(
                technicalDetails: backendDetail,
                statusCode: status,
              )
            : UnexpectedError(
                message: AppErrorMessages.failedToLoadData,
                technicalDetails: backendDetail,
                statusCode: status,
              );

      case 422:
        return ValidationError(
          message: backendDetail ?? AppErrorMessages.invalidInput,
          technicalDetails: backendDetail,
        );

      case 429:
        return const UnexpectedError(
          message: 'Too many requests. Please wait a moment and try again.',
          statusCode: 429,
        );

      case >= 500 && <= 504:
        return ServerUnavailableError(
          statusCode: status,
          technicalDetails: 'Server error $status',
        );

      default:
        return UnexpectedError(
          statusCode: status,
          technicalDetails: backendDetail ?? 'HTTP status $status',
        );
    }
  }
}
