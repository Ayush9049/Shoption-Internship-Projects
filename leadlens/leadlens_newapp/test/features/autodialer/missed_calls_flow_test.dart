import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/crm_stage_models.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/lead_item.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/missed_calls_registry.dart';
import 'package:leadlens_enterprise_app/features/autodialer/data/datasources/mock_lead_remote_data_source.dart';

void main() {
  group('Missed Calls & Called Back Flow Tests', () {
    setUp(() {
      // Clear registry before each test
      for (final phone in MissedCallsRegistry.instance.missedPhoneNumbers.toList()) {
        MissedCallsRegistry.instance.markCalledBack(phone);
      }
    });

    test('Lead with missed status or tag is identified as isMissed', () {
      final lead = LeadItem(
        id: 104,
        firstName: 'Vikramaditya',
        phone: '9849012345',
        status: 'missed',
        tags: const [LeadTag(id: 10, name: 'Missed Call', colorHex: '#EF4444')],
      );

      expect(lead.isMissed, isTrue);
      expect(lead.isCalledBack, isFalse);
    });

    test('Incoming missed call detected by registry dynamically marks lead as isMissed', () {
      final lead = LeadItem(
        id: 201,
        firstName: 'Rahul',
        phone: '9876543210',
        status: 'assigned',
      );

      expect(lead.isMissed, isFalse);

      // Device registers incoming missed call
      MissedCallsRegistry.instance.recordMissedCall('+91 9876543210');

      expect(lead.isMissed, isTrue);
    });

    test('Calling back a lead transitions it to isCalledBack and isMissed becomes false', () {
      final lead = LeadItem(
        id: 104,
        firstName: 'Vikramaditya',
        phone: '9849012345',
        status: 'missed',
        tags: const [LeadTag(id: 10, name: 'Missed Call', colorHex: '#EF4444')],
      );

      expect(lead.isMissed, isTrue);

      // Call back action
      MissedCallsRegistry.instance.markCalledBack(lead.phone);
      final calledLead = lead.copyWith(
        status: 'call_done',
        tags: const [LeadTag(id: 999991, name: 'Called Back', colorHex: '#10B981')],
      );

      expect(calledLead.isMissed, isFalse);
      expect(calledLead.isCalledBack, isTrue);
      expect(calledLead.status, equals('call_done'));
    });

    test('Mock data source correctly filters missed leads and excludes called back leads', () async {
      final dataSource = MockLeadRemoteDataSource();

      final missedList = await dataSource.getListLeads(
        campaignId: 1,
        status: 'missed',
      );

      expect(missedList.items, isNotEmpty);
      for (final item in missedList.items) {
        expect(item.isMissed, isTrue);
        expect(item.isCalledBack, isFalse);
      }

      final calledList = await dataSource.getListLeads(
        campaignId: 1,
        status: 'call_done',
      );

      for (final item in calledList.items) {
        expect(item.status == 'call_done' || item.isCalledBack, isTrue);
      }
    });
  });
}
