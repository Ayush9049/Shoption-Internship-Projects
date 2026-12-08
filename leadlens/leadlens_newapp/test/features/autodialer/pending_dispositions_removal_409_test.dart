import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/core/errors/app_error.dart';
import 'package:leadlens_enterprise_app/features/autodialer/data/repositories/autodialer_repository.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/autodialer_api_models.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/providers/autodialer_providers.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/providers/pending_dispositions_provider.dart';

class Fake409AutodialerRepository implements AutodialerRepository {
  @override
  Future<Map<String, dynamic>> submitCallDisposition({
    required int callLogId,
    required String disposition,
    String? notes,
    DateTime? callbackRequestedAt,
  }) async {
    // Return 409 DISPOSITION_ALREADY_SET
    throw const BackendApiError(
      message: 'Disposition has already been submitted for this call log',
      code: 'DISPOSITION_ALREADY_SET',
      statusCode: 409,
    );
  }

  @override
  Future<PendingDispositionsResponse> getPendingDispositions({
    int? campaignId,
    int page = 1,
    int pageSize = 50,
  }) async {
    return PendingDispositionsResponse(
      totalCount: 2,
      items: [
        PendingDispositionItem(
          callLogId: 101,
          leadId: 1,
          firstName: 'Aarav',
          lastName: 'Patel',
          phone: '+91 98765 00001',
          city: 'Ahmedabad',
          campaignName: 'Test Campaign',
          calledAt: DateTime.now(),
          durationSeconds: 90,
        ),
        PendingDispositionItem(
          callLogId: 102,
          leadId: 2,
          firstName: 'Diya',
          lastName: 'Shah',
          phone: '+91 98765 00002',
          city: 'Surat',
          campaignName: 'Test Campaign',
          calledAt: DateTime.now(),
          durationSeconds: 120,
        ),
      ],
    );
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  test('PendingDispositionsNotifier removes item on 409 DISPOSITION_ALREADY_SET', () async {
    final container = ProviderContainer(
      overrides: [
        autodialerRepositoryProvider.overrideWithValue(Fake409AutodialerRepository()),
      ],
    );
    addTearDown(container.dispose);

    // Initial load
    final notifier = container.read(pendingDispositionsProvider.notifier);
    await notifier.loadDispositions();

    final stateBefore = container.read(pendingDispositionsProvider);
    expect(stateBefore.totalCount, 2);
    expect(stateBefore.items.length, 2);
    expect(stateBefore.items.any((i) => i.callLogId == 101), isTrue);

    // Submit disposition for callLogId 101 which returns 409
    final result = await notifier.submitDisposition(
      callLogId: 101,
      disposition: 'interested',
    );

    expect(result, isTrue);

    final stateAfter = container.read(pendingDispositionsProvider);
    expect(stateAfter.totalCount, 1);
    expect(stateAfter.items.length, 1);
    expect(stateAfter.items.any((i) => i.callLogId == 101), isFalse);
    expect(stateAfter.items.first.callLogId, 102);
  });
}
