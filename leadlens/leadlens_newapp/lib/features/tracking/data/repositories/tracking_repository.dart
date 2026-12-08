import 'dart:io';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import '../../domain/models/tracking_models.dart';
import '../datasources/tracking_remote_datasource.dart';

abstract class TrackingRepository {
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

  Future<ExportResult> exportAndShare({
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

class TrackingRepositoryImpl implements TrackingRepository {
  final TrackingRemoteDataSource remoteDataSource;

  TrackingRepositoryImpl({required this.remoteDataSource});

  @override
  Future<TrackingRecordingAnalysis> getRecordingAnalysis(
    int callLogId, {
    String? recordingUrl,
  }) {
    return remoteDataSource.getRecordingAnalysis(
      callLogId,
      recordingUrl: recordingUrl,
    );
  }

  @override
  Future<TrackingSummaryResponse> getSummary({
    required String range,
    String? from,
    String? to,
    String weekStart = 'sun',
  }) {
    return remoteDataSource.getSummary(
      range: range,
      from: from,
      to: to,
      weekStart: weekStart,
    );
  }

  @override
  Future<TrackingCallLogsResponse> getCallLogs({
    required String range,
    String? from,
    String? to,
    String filter = 'all',
    String? direction,
    String? cursor,
    int pageSize = 50,
  }) {
    return remoteDataSource.getCallLogs(
      range: range,
      from: from,
      to: to,
      filter: filter,
      direction: direction,
      cursor: cursor,
      pageSize: pageSize,
    );
  }

  @override
  Future<ExportResult> exportAndShare({
    required String format,
    required String range,
    String? from,
    String? to,
    String filter = 'all',
  }) async {
    // 1. Download export from server
    final result = await remoteDataSource.exportCallLogs(
      format: format,
      range: range,
      from: from,
      to: to,
      filter: filter,
    );

    // 2. Write to application's temporary directory
    final tempDir = await getTemporaryDirectory();
    final sanitizeName = result.filename.replaceAll(RegExp(r'[^\w\.-]'), '_');
    final filePath = '${tempDir.path}/$sanitizeName';
    final file = File(filePath);
    await file.writeAsBytes(result.bytes, flush: true);

    // 3. Open native Android share sheet
    await SharePlus.instance.share(
      ShareParams(
        files: [XFile(file.path, mimeType: result.mediaType, name: sanitizeName)],
        text: 'LeadLens Call Tracking Export ($format)',
      ),
    );

    return result;
  }
}
