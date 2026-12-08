import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:leadlens_enterprise_app/core/theme/app_theme.dart';
import 'package:leadlens_enterprise_app/features/autodialer/data/datasources/mock_lead_remote_data_source.dart';
import 'package:leadlens_enterprise_app/features/autodialer/data/repositories/lead_repository.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/crm_stage_models.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/lead_item.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/providers/lead_providers.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/screens/lead_details_screen.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/widgets/add_tag_bottom_sheet.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/widgets/change_stage_bottom_sheet.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/widgets/lead_remarks_bottom_sheet.dart';

void main() {
  setUpAll(() {
    GoogleFonts.config.allowRuntimeFetching = false;
  });

  const sampleLead = LeadItem(
    id: 101,
    firstName: 'Ayyalapu bhasker',
    lastName: 'reddy',
    phone: '9603713723',
    city: 'Hyderabad',
    company: 'Unknown Company',
    campaignId: 1,
    campaignName: 'B2C Auto Order (new)',
    status: 'assigned',
    stage: LeadStageBrief(
      id: 1,
      name: 'Pending',
      colorHex: '#3B82F6',
      behavior: StageBehavior.none,
    ),
    tags: [
      LeadTag(id: 1, name: 'VIP Lead', colorHex: '#F59E0B'),
    ],
    remarksCount: 2,
    customColumns: [
      CustomColumnItem(key: 'lead_type', label: 'Lead Type', value: 'Farmer'),
      CustomColumnItem(key: 'market_place', label: 'Market place', value: 'N/A'),
      CustomColumnItem(key: 'turnover', label: 'Turnover', value: '0.0'),
    ],
  );

  const sampleLockedLead = LeadItem(
    id: 103,
    firstName: 'Suresh Patel (Locked)',
    lastName: '',
    phone: '9123456780',
    city: 'Ahmedabad',
    company: 'Gujarat Agro Services',
    campaignId: 1,
    campaignName: 'B2C Auto Order (new)',
    status: 'call_done',
    canChangeStage: false,
    stageLockedReason: 'Only a manager can change this stage.',
  );

  final sampleStages = [
    const LeadStage(id: 1, name: 'Pending', colorHex: '#3B82F6', sortOrder: 0),
    const LeadStage(
      id: 2,
      name: 'Requires Remark',
      colorHex: '#F59E0B',
      behavior: StageBehavior.none,
      requiresRemark: true,
      sortOrder: 1,
    ),
    const LeadStage(
      id: 3,
      name: 'Call Scheduled',
      colorHex: '#8B5CF6',
      behavior: StageBehavior.followup,
      sortOrder: 2,
    ),
    const LeadStage(
      id: 4,
      name: 'Do Not Call',
      colorHex: '#EF4444',
      behavior: StageBehavior.doNotCall,
      sortOrder: 3,
    ),
  ];

  Widget buildTestableWidget(Widget child, {LeadRepository? repo}) {
    final mockRepo = repo ?? EnterpriseLeadRepository(remoteDataSource: MockLeadRemoteDataSource());
    return ProviderScope(
      overrides: [
        leadRepositoryProvider.overrideWithValue(mockRepo),
      ],
      child: MaterialApp(
        theme: AppTheme.dark,
        home: Material(child: child),
      ),
    );
  }

  group('ChangeStageBottomSheet Widget Tests', () {
    testWidgets('shows warning and remark input when stage requires remark', (tester) async {
      await tester.pumpWidget(
        buildTestableWidget(
          ChangeStageBottomSheet(
            lead: sampleLead,
            stages: sampleStages,
            onStageChanged: (_) {},
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Tap on 'Requires Remark' stage
      await tester.tap(find.text('Requires Remark'));
      await tester.pumpAndSettle();

      // Verify remark input field appears
      expect(find.text('Remark (Required)'), findsOneWidget);
      expect(find.byType(TextField), findsOneWidget);
    });

    testWidgets('shows followup date-time picker prompt when stage has followup behavior', (tester) async {
      await tester.pumpWidget(
        buildTestableWidget(
          ChangeStageBottomSheet(
            lead: sampleLead,
            stages: sampleStages,
            onStageChanged: (_) {},
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Tap on 'Call Scheduled' stage
      await tester.tap(find.text('Call Scheduled'));
      await tester.pumpAndSettle();

      // Verify followup date-time button appears
      expect(find.textContaining('Follow-up Date & Time'), findsOneWidget);
      expect(find.text('Select Future Date & Time'), findsOneWidget);
    });

    testWidgets('shows Do Not Call warning prompt when stage has do_not_call behavior', (tester) async {
      await tester.pumpWidget(
        buildTestableWidget(
          ChangeStageBottomSheet(
            lead: sampleLead,
            stages: sampleStages,
            onStageChanged: (_) {},
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Tap on 'Do Not Call' stage
      await tester.tap(find.text('Do Not Call'));
      await tester.pumpAndSettle();

      expect(find.text('This lead will be marked Do Not Call and removed from auto-dialing.'), findsOneWidget);
    });
  });

  group('LeadRemarksBottomSheet Widget Tests', () {
    testWidgets('renders remarks composer with 2000 character limit counter', (tester) async {
      await tester.pumpWidget(
        buildTestableWidget(
          const LeadRemarksBottomSheet(
            leadId: 101,
            leadName: 'Ayyalapu bhasker reddy',
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Verify character counter
      expect(find.text('0 / 2,000'), findsOneWidget);
      expect(find.byIcon(Icons.send_rounded), findsOneWidget);

      // Typing remark updates counter
      await tester.enterText(find.byType(TextField), 'Discussed price');
      await tester.pumpAndSettle();

      expect(find.text('15 / 2,000'), findsOneWidget);
    });
  });

  group('AddTagBottomSheet Widget Tests', () {
    testWidgets('renders search field and existing tag suggestions without creation options', (tester) async {
      await tester.pumpWidget(
        buildTestableWidget(
          AddTagBottomSheet(
            lead: sampleLead,
            allowUserCreatedTags: false,
            onTagsUpdated: (_) {},
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Assign Tag (1/10)'), findsOneWidget);
      expect(find.text('Search tags...'), findsOneWidget);
      expect(find.text('VIP Lead'), findsWidgets);
      expect(find.byIcon(Icons.add_circle_outline_rounded), findsNothing);
    });
  });

  group('LeadDetailsScreen Widget Tests', () {
    testWidgets('renders lead header, phone, tags, custom columns and timeline', (tester) async {
      await tester.pumpWidget(
        buildTestableWidget(
          const LeadDetailsScreen(initialLead: sampleLead),
        ),
      );
      await tester.pumpAndSettle();

      // Header
      expect(find.text('Ayyalapu bhasker reddy'), findsOneWidget);
      expect(find.text('9603713723'), findsOneWidget);
      expect(find.text('Unknown Company'), findsOneWidget);

      // Custom columns
      expect(find.text('Lead Type'), findsOneWidget);
      expect(find.text('Farmer'), findsOneWidget);

      // Activity & remarks timeline
      expect(find.textContaining('ACTIVITY & REMARKS'), findsOneWidget);
    });

    testWidgets('displays locked stage banner when canChangeStage is false', (tester) async {
      await tester.pumpWidget(
        buildTestableWidget(
          const LeadDetailsScreen(initialLead: sampleLockedLead),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Only a manager can change this stage.'), findsOneWidget);
      expect(find.byIcon(Icons.lock_rounded), findsOneWidget);
    });
  });
}
