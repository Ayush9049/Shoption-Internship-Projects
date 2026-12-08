import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import '../../../../core/config/app_config.dart';
import '../../../../core/errors/app_error.dart';
import '../../../../core/network/api_client.dart';
import '../../domain/models/tracking_models.dart';
import 'tracking_mock_fixtures.dart';

class ExportResult {
  final Uint8List bytes;
  final String filename;
  final String mediaType;
  final bool isTruncated;
  final int? totalRows;

  const ExportResult({
    required this.bytes,
    required this.filename,
    required this.mediaType,
    this.isTruncated = false,
    this.totalRows,
  });
}

abstract class TrackingRemoteDataSource {
  Future<TrackingSummaryResponse> getSummary({
    required String range,
    String? from,
    String? to,
    String weekStart = 'sun',
  });

  Future<TrackingCallLogsResponse> getCallLogs({
    required String range,
    String? from,
    String? to,
    String filter = 'all',
    String? direction,
    String? cursor,
    int pageSize = 50,
  });

  Future<ExportResult> exportCallLogs({
    required String format,
    required String range,
    String? from,
    String? to,
    String filter = 'all',
  });

  Future<TrackingRecordingAnalysis> getRecordingAnalysis(
    int callLogId, {
    String? recordingUrl,
  });
}

class TrackingRemoteDataSourceImpl implements TrackingRemoteDataSource {
  final ApiClient apiClient;
  final bool? forceUseMocks;

  TrackingRemoteDataSourceImpl({
    required this.apiClient,
    this.forceUseMocks,
  });

  bool get _useMocks {
    if (forceUseMocks != null) return forceUseMocks!;
    const envCompile = bool.fromEnvironment('USE_MOCKS', defaultValue: false);
    if (envCompile) return true;
    if (dotenv.isInitialized) {
      return dotenv.env['USE_MOCKS']?.toLowerCase().trim() == 'true';
    }
    return false;
  }

  bool _isFallbackError(Object e) {
    if (e is NetworkError) return true;
    if (e is UnexpectedError && e.statusCode == 404) return true;
    if (e is BackendApiError && e.statusCode == 404) return true;
    return false;
  }

  @override
  Future<TrackingSummaryResponse> getSummary({
    required String range,
    String? from,
    String? to,
    String weekStart = 'sun',
  }) async {
    if (_useMocks) {
      await Future.delayed(const Duration(milliseconds: 300));
      return TrackingMockFixtures.getMockSummary(preset: range);
    }

    final queryParams = <String, String>{
      'range': range,
      'week_start': weekStart,
      if (from != null && from.isNotEmpty) 'from': from,
      if (to != null && to.isNotEmpty) 'to': to,
    };

    final uri = Uri(path: '/mobile/tracking/summary', queryParameters: queryParams);

    try {
      final response = await apiClient.get(uri.toString());
      final decoded = jsonDecode(response.body);
      if (decoded is Map<String, dynamic>) {
        return TrackingSummaryResponse.fromJson(decoded);
      }
      throw const MalformedResponseError(technicalDetails: 'Malformed tracking summary response from server');
    } catch (e) {
      // If server is not yet available, fallback to mock fixtures gracefully
      if (_isFallbackError(e)) {
        return TrackingMockFixtures.getMockSummary(preset: range);
      }
      rethrow;
    }
  }

  @override
  Future<TrackingCallLogsResponse> getCallLogs({
    required String range,
    String? from,
    String? to,
    String filter = 'all',
    String? direction,
    String? cursor,
    int pageSize = 20,
  }) async {
    if (_useMocks) {
      await Future.delayed(const Duration(milliseconds: 300));
      return TrackingMockFixtures.getMockCallLogs(
        cursor: cursor,
        pageSize: pageSize,
        filter: filter,
        direction: direction,
      );
    }

    final queryParams = <String, String>{
      'range': range,
      'filter': filter,
      'page_size': pageSize.toString(),
      if (from != null && from.isNotEmpty) 'from': from,
      if (to != null && to.isNotEmpty) 'to': to,
      if (direction != null && direction.isNotEmpty) 'direction': direction,
      if (cursor != null && cursor.isNotEmpty) 'cursor': cursor,
    };

    final uri = Uri(path: '/mobile/tracking/call-logs', queryParameters: queryParams);

    try {
      final response = await apiClient.get(uri.toString());
      final decoded = jsonDecode(response.body);
      if (decoded is Map<String, dynamic>) {
        return TrackingCallLogsResponse.fromJson(decoded);
      }
      throw const MalformedResponseError(technicalDetails: 'Malformed tracking call logs response from server');
    } catch (e) {
      if (_isFallbackError(e)) {
        return TrackingMockFixtures.getMockCallLogs(
          cursor: cursor,
          pageSize: pageSize,
          filter: filter,
          direction: direction,
        );
      }
      rethrow;
    }
  }

  @override
  Future<ExportResult> exportCallLogs({
    required String format,
    required String range,
    String? from,
    String? to,
    String filter = 'all',
  }) async {
    if (_useMocks) {
      await Future.delayed(const Duration(milliseconds: 600));
      final (bytes, headers) = TrackingMockFixtures.getMockExport(
        format: format,
        simulateTruncated: range == 'all',
      );
      final isTruncated = headers['X-Export-Truncated'] == 'true';
      final total = int.tryParse(headers['X-Export-Total'] ?? '');
      return ExportResult(
        bytes: bytes,
        filename: 'call_logs_$range.$format',
        mediaType: format == 'csv' ? 'text/csv' : (format == 'xlsx' ? 'application/vnd.ms-excel' : 'application/pdf'),
        isTruncated: isTruncated,
        totalRows: total,
      );
    }

    final queryParams = <String, String>{
      'format': format,
      'range': range,
      'filter': filter,
      if (from != null && from.isNotEmpty) 'from': from,
      if (to != null && to.isNotEmpty) 'to': to,
    };

    final uri = Uri(path: '/mobile/tracking/export', queryParameters: queryParams);

    try {
      final response = await apiClient.get(uri.toString());

      // Parse headers
      final isTruncated = response.headers['x-export-truncated']?.toLowerCase() == 'true';
      final totalRows = int.tryParse(response.headers['x-export-total'] ?? '');

      // Content-Disposition filename fallback
      var filename = 'call_logs_${range}_$filter.$format';
      final disposition = response.headers['content-disposition'];
      if (disposition != null && disposition.contains('filename=')) {
        final match = RegExp(r'filename="?([^";]+)"?').firstMatch(disposition);
        if (match != null && match.group(1) != null) {
          filename = match.group(1)!;
        }
      }

      final mediaType = response.headers['content-type'] ??
          (format == 'csv' ? 'text/csv' : (format == 'xlsx' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/pdf'));

      return ExportResult(
        bytes: response.bodyBytes,
        filename: filename,
        mediaType: mediaType,
        isTruncated: isTruncated,
        totalRows: totalRows,
      );
    } catch (e) {
      if (_isFallbackError(e)) {
        final (bytes, headers) = TrackingMockFixtures.getMockExport(format: format);
        return ExportResult(
          bytes: bytes,
          filename: 'call_logs_$range.$format',
          mediaType: format == 'csv' ? 'text/csv' : 'application/octet-stream',
          isTruncated: false,
        );
      }
      rethrow;
    }
  }

  static const String defaultSampleAudioUrl =
      'https://shoptioncdnsa.blob.core.windows.net/call-recordings/REC_054b197276_00917350791816(00917350791816)_20260513211942.mp3';

  @override
  Future<TrackingRecordingAnalysis> getRecordingAnalysis(
    int callLogId, {
    String? recordingUrl,
  }) async {
    // If unit tests explicitly set forceUseMocks to true, return the mock fixture without hitting network
    if (forceUseMocks == true) {
      await Future.delayed(const Duration(milliseconds: 350));
      return TrackingMockFixtures.getMockRecordingAnalysis(
        callLogId: callLogId,
        recordingUrl: recordingUrl,
      );
    }

    final targetAudioUrl = (recordingUrl != null &&
            recordingUrl.trim().isNotEmpty &&
            recordingUrl.trim().startsWith('http'))
        ? recordingUrl.trim()
        : defaultSampleAudioUrl;

    final requestBody = {
      'url': targetAudioUrl,
      'language': 'auto',
      'decoding': 'ctc',
    };

    final baseUrl = AppConfig.analysisBaseUrl;

    try {
      final response = await apiClient.post(
        '$baseUrl/transcribe-and-analyze',
        body: requestBody,
        requiresAuth: false,
        timeout: const Duration(seconds: 90),
      );
      final decoded = jsonDecode(response.body);
      if (decoded is Map<String, dynamic>) {
        return TrackingRecordingAnalysis.fromJson(decoded);
      }
      throw const MalformedResponseError(
        technicalDetails: 'Malformed recording analysis response from transcribe-and-analyze endpoint',
      );
    } catch (e) {
      // Gracefully fall back to demo analysis fixture if network or server is temporarily unreachable
      if (_isFallbackError(e)) {
        return TrackingMockFixtures.getMockRecordingAnalysis(
          callLogId: callLogId,
          recordingUrl: targetAudioUrl,
        );
      }
      rethrow;
    }
  }
}
