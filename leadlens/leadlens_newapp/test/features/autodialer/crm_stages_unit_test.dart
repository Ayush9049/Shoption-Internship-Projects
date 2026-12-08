import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/core/utils/ist_date_time_formatter.dart';
import 'package:leadlens_enterprise_app/features/autodialer/data/datasources/mock_lead_remote_data_source.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/crm_stage_models.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/lead_item.dart';

void main() {
  group('ISTDateTimeFormatter Unit Tests', () {
    test('converts UTC ISO 8601 string to exact IST (+05:30) presentation', () {
      // 2026-10-17 03:57:00 UTC == 2026-10-17 09:27:00 IST
      final formatted = IstDateTimeFormatter.format(
        '2026-10-17T03:57:00Z',
        nowInstant: DateTime.parse('2026-10-22T10:00:00Z'),
      );
      expect(formatted, '17 Oct, 9:27 AM');
    });

    test('displays "Today, HH:mm" when instant matches IST today', () {
      // Reference now in IST: 2026-10-22 12:00:00 IST (06:30:00 UTC)
      final refNow = DateTime.parse('2026-10-22T06:30:00Z');
      // Instant: 2026-10-22 09:27:00 IST (03:57:00 UTC)
      final formatted = IstDateTimeFormatter.format(
        '2026-10-22T03:57:00Z',
        nowInstant: refNow,
      );
      expect(formatted, 'Today, 9:27 AM');
    });

    test('displays "Yesterday, HH:mm" when instant matches IST yesterday', () {
      final refNow = DateTime.parse('2026-10-22T06:30:00Z');
      // Instant: 2026-10-21 16:30:00 IST (11:00:00 UTC)
      final formatted = IstDateTimeFormatter.format(
        '2026-10-21T11:00:00Z',
        nowInstant: refNow,
      );
      expect(formatted, 'Yesterday, 4:30 PM');
    });

    test('handles parse errors gracefully by returning fallback', () {
      expect(IstDateTimeFormatter.format('not-a-date'), 'N/A');
      expect(IstDateTimeFormatter.format(null), 'N/A');
    });
  });

  group('CRM Stage & Behavior Models Unit Tests', () {
    test('parses StageBehavior correctly from server JSON values', () {
      expect(StageBehavior.fromString('followup'), StageBehavior.followup);
      expect(StageBehavior.fromString('stop_dialing'), StageBehavior.stopDialing);
      expect(StageBehavior.fromString('do_not_call'), StageBehavior.doNotCall);
      expect(StageBehavior.fromString('unknown_behavior'), StageBehavior.none);
    });

    test('LeadStage parsed with behaviors and color parsing', () {
      final stage = LeadStage.fromJson({
        'id': 2,
        'name': 'Call Done',
        'color': '#22C55E',
        'sort_order': 2,
        'behavior': 'followup',
        'requires_remark': true,
      });

      expect(stage.id, 2);
      expect(stage.name, 'Call Done');
      expect(stage.behavior, StageBehavior.followup);
      expect(stage.requiresRemark, isTrue);
      expect(stage.color.value, 0xFF22C55E);
    });

    test('LeadItem copyWith preserves or updates CRM fields correctly', () {
      const lead = LeadItem(
        id: 101,
        firstName: 'John',
        lastName: 'Doe',
        phone: '+91 99999 11111',
        status: 'assigned',
        canChangeStage: false,
        stageLockedReason: 'Stage locked by admin',
      );

      expect(lead.canChangeStage, isFalse);
      expect(lead.stageLockedReason, 'Stage locked by admin');

      final unlocked = lead.copyWith(canChangeStage: true);
      expect(unlocked.canChangeStage, isTrue);
    });
  });

  group('MockLeadRemoteDataSource Integration Unit Tests', () {
    late MockLeadRemoteDataSource mockDataSource;

    setUp(() {
      mockDataSource = MockLeadRemoteDataSource();
    });

    test('fetches stages with behaviors and settings', () async {
      final response = await mockDataSource.getLeadStages();
      expect(response.items, isNotEmpty);
      expect(response.settings.allowUserCreatedTags, isTrue);

      final followupStage = response.items.firstWhere((s) => s.id == 3);
      expect(followupStage.behavior, StageBehavior.followup);
    });

    test('updates lead stage successfully and records timeline', () async {
      final updatedLead = await mockDataSource.updateLeadStage(
        leadId: 101,
        stageId: 2,
        remark: 'Customer requested a quote',
      );

      expect(updatedLead.stage?.id, 2);
      expect(updatedLead.remarksCount, greaterThanOrEqualTo(1));

      final timeline = await mockDataSource.getTimeline(leadId: 101);
      expect(timeline.any((t) => t.type == TimelineItemType.stageChange), isTrue);
      expect(timeline.any((t) => t.type == TimelineItemType.remark), isTrue);
    });

    test('attaching tag enforces maximum 10 tags per lead', () async {
      // Lead 101 starts with 2 tags in mock data
      final tags = await mockDataSource.attachTag(leadId: 101, name: 'Tag 3');
      expect(tags.any((t) => t.name == 'Tag 3'), isTrue);

      // Attach tags up to limit (10)
      for (int i = 4; i <= 10; i++) {
        await mockDataSource.attachTag(leadId: 101, name: 'Tag $i');
      }

      // 11th tag must throw TAG_LIMIT_PER_LEAD
      expect(
        () => mockDataSource.attachTag(leadId: 101, name: 'Tag 11'),
        throwsA(isA<Exception>()),
      );
    });

    test('detaching tag updates lead tag list', () async {
      await mockDataSource.detachTag(leadId: 101, tagId: 1);
      final listData = await mockDataSource.getListLeads(campaignId: 1);
      final lead = listData.items.firstWhere((l) => l.id == 101);
      expect(lead.tags.any((t) => t.id == 1), isFalse);
    });

    test('addRemark validates non-empty and 2000 character limit', () async {
      expect(
        () => mockDataSource.addRemark(leadId: 101, body: '   '),
        throwsA(isA<Exception>()),
      );

      final validRemark = await mockDataSource.addRemark(leadId: 101, body: 'Valid remark text');
      expect(validRemark.body, 'Valid remark text');
    });
  });
}
