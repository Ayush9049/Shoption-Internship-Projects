import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:leadlens_enterprise_app/core/errors/app_error.dart';
import 'package:leadlens_enterprise_app/core/theme/app_theme.dart';
import 'package:leadlens_enterprise_app/core/widgets/app_error_view.dart';
import 'package:leadlens_enterprise_app/features/auth/domain/models/auth_credentials.dart';
import 'package:leadlens_enterprise_app/features/auth/domain/models/auth_session.dart';
import 'package:leadlens_enterprise_app/features/auth/domain/models/auth_state.dart';
import 'package:leadlens_enterprise_app/features/auth/presentation/controllers/auth_controller.dart';
import 'package:leadlens_enterprise_app/features/auth/presentation/providers/auth_providers.dart';
import 'package:leadlens_enterprise_app/features/autodialer/data/repositories/lead_repository.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/campaign.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/crm_stage_models.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/models/lead_item.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/providers/lead_providers.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/screens/campaign_leads_screen.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/widgets/kanban_board_view.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/widgets/lead_card.dart';
import 'package:leadlens_enterprise_app/features/autodialer/presentation/widgets/leads_list_view.dart';

class MockAuthController extends StateNotifier<AuthState> implements AuthController {
  MockAuthController(super.initialState);

  @override
  Future<void> logout() async {
    state = const AuthUnauthenticated();
  }

  @override
  void clearNotice() {}

  @override
  Future<void> login(LoginCredentials credentials) async {}

  @override
  Future<void> restoreSession({bool validateWithServer = false}) async {}

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class MockLeadRepo implements LeadRepository {
  LeadKanbanData? stubKanban;
  LeadsListData? stubList;
  Exception? stubError;
  int kanbanFetchCount = 0;
  int listFetchCount = 0;

  MockLeadRepo({this.stubKanban, this.stubList, this.stubError});

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);

  @override
  Future<LeadKanbanData> getKanbanLeads({required int campaignId}) async {
    kanbanFetchCount++;
    if (stubError != null) throw stubError!;
    return stubKanban ??
        LeadKanbanData(
          campaignId: campaignId,
          campaignName: 'Test Campaign',
          columns: {},
        );
  }

  @override
  Future<LeadsListData> getListLeads({
    required int campaignId,
    String? stageId,
    int? tagId,
    String? search,
    String? status,
    int page = 1,
    int pageSize = 20,
  }) async {
    listFetchCount++;
    if (stubError != null) throw stubError!;
    return stubList ??
        LeadsListData(
          agentId: 1,
          agentName: 'Agent',
          totalCount: 0,
          summary: {},
          items: [],
        );
  }

  @override
  Future<LeadStagesResponse> getLeadStages() async {
    if (stubError != null) throw stubError!;
    return const LeadStagesResponse(
      items: [],
      settings: LeadStageSettings(),
    );
  }

  @override
  Future<LeadStageCountsResponse> getLeadStageCounts({int? campaignId}) async {
    if (stubError != null) throw stubError!;
    return const LeadStageCountsResponse(total: 0, items: []);
  }

  @override
  Future<List<LeadTag>> getTags({String? search, int limit = 50}) async {
    return const [];
  }
}

void main() {
  setUpAll(() {
    GoogleFonts.config.allowRuntimeFetching = false;
  });

  const activeSession = AuthSession(
    accessToken: 'valid_leads_token',
    tokenType: 'bearer',
    orgCode: 'ORG1001',
    orgId: 1,
  );

  const sampleCampaign = Campaign(
    id: 1,
    name: 'Outbound Sales Q4',
    status: 'ongoing',
  );

  final sampleLeadAssigned = const LeadItem(
    id: 101,
    firstName: 'Rajesh',
    lastName: 'Kumar',
    phone: '+91 98765 43210',
    city: 'Mumbai',
    status: 'assigned',
    attemptCount: 0,
    notes: 'Urgent prospect',
  );

  final sampleLeadRetry = LeadItem(
    id: 102,
    firstName: 'Anita',
    lastName: 'Sharma',
    phone: '+91 98112 23344',
    city: 'Delhi',
    status: 'retry_pending',
    attemptCount: 2,
    lastCallSubReason: 'busy',
    retryAfter: DateTime.parse('2026-10-13T15:30:00Z'),
  );

  final sampleLeadDone = const LeadItem(
    id: 103,
    firstName: 'Vikram',
    lastName: 'Malhotra',
    phone: '+91 98203 45678',
    status: 'call_done',
    attemptCount: 1,
  );

  final sampleLeadFailed = const LeadItem(
    id: 104,
    firstName: 'Pooja',
    lastName: 'Reddy',
    phone: '+91 98305 67890',
    status: 'failed',
    attemptCount: 3,
    lastCallSubReason: 'unreachable',
  );

  final sampleKanbanData = LeadKanbanData(
    campaignId: 1,
    campaignName: 'Outbound Sales Q4',
    columns: {
      'assigned': LeadKanbanColumn(count: 1, leads: [sampleLeadAssigned]),
      'retry_pending': LeadKanbanColumn(count: 1, leads: [sampleLeadRetry]),
      'call_done': LeadKanbanColumn(count: 1, leads: [sampleLeadDone]),
      'failed': LeadKanbanColumn(count: 1, leads: [sampleLeadFailed]),
    },
  );

  final sampleListData = LeadsListData(
    agentId: 1,
    agentName: 'Agent',
    campaignId: 1,
    campaignName: 'Outbound Sales Q4',
    totalCount: 4,
    page: 1,
    pageSize: 2,
    summary: {
      'assigned': 1,
      'retry_pending': 1,
      'call_done': 1,
      'failed': 1,
    },
    items: [sampleLeadAssigned, sampleLeadRetry],
  );

  Widget createLeadsWidget({
    MockAuthController? controller,
    MockLeadRepo? repo,
  }) {
    final authCtrl = controller ?? MockAuthController(const AuthAuthenticated(activeSession));
    final leadRepo = repo ?? MockLeadRepo(stubKanban: sampleKanbanData, stubList: sampleListData);

    return ProviderScope(
      overrides: [
        authControllerProvider.overrideWith((ref) => authCtrl),
        leadRepositoryProvider.overrideWithValue(leadRepo),
      ],
      child: MaterialApp(
        theme: AppTheme.dark,
        home: const CampaignLeadsScreen(campaign: sampleCampaign),
      ),
    );
  }

  group('CampaignLeadsScreen Widget Tests', () {
    testWidgets('renders campaign title, segmented controls, and Kanban board by default', (tester) async {
      await tester.pumpWidget(createLeadsWidget());
      await tester.pumpAndSettle();

      // Header title and subtitle
      expect(find.text('Outbound Sales Q4'), findsOneWidget);
      expect(find.text('Assigned Leads'), findsOneWidget);

      // Top segmented control
      expect(find.text('Kanban Board'), findsOneWidget);
      expect(find.text('List View'), findsOneWidget);

      // Kanban board widget should be active
      expect(find.byType(KanbanBoardView), findsOneWidget);

      // Verify the 4 column tabs with count badges
      expect(find.text('Assigned'), findsWidgets);
      expect(find.text('Retry Pending'), findsWidgets);
      expect(find.text('Call Done'), findsWidgets);
      expect(find.text('Failed'), findsWidgets);

      // Check lead card inside the first tab (Assigned)
      expect(find.byType(LeadCard), findsOneWidget);
      expect(find.text('Rajesh Kumar'), findsOneWidget);
      expect(find.text('+91 98765 43210'), findsOneWidget);
      expect(find.text('Mumbai'), findsOneWidget);
      expect(find.text('Attempt 0'), findsOneWidget);
      expect(find.text('Note: Urgent prospect'), findsOneWidget);
    });

    testWidgets('switching tabs in Kanban board views other columns', (tester) async {
      await tester.pumpWidget(createLeadsWidget());
      await tester.pumpAndSettle();

      // Switch to 'Retry Pending' tab
      await tester.tap(find.text('Retry Pending'));
      await tester.pumpAndSettle();

      expect(find.text('Anita Sharma'), findsOneWidget);
      expect(find.text('+91 98112 23344'), findsOneWidget);
      expect(find.text('Attempt 2'), findsOneWidget);
      expect(find.text('Busy'), findsOneWidget);
      expect(find.textContaining('Retry at'), findsOneWidget);
    });

    testWidgets('toggling segmented control switches to List View with status filter chips and pagination', (tester) async {
      final repo = MockLeadRepo(stubKanban: sampleKanbanData, stubList: sampleListData);
      await tester.pumpWidget(createLeadsWidget(repo: repo));
      await tester.pumpAndSettle();

      // Tap 'List View'
      await tester.tap(find.text('List View'));
      await tester.pumpAndSettle();

      expect(find.byType(LeadsListView), findsOneWidget);
      expect(find.byType(KanbanBoardView), findsNothing);

      // Filter chips exist
      expect(find.text('All'), findsOneWidget);
      expect(find.text('4'), findsWidgets); // Total count in All chip

      // Two lead cards in page 1
      expect(find.byType(LeadCard), findsNWidgets(2));
      expect(find.text('Rajesh Kumar'), findsOneWidget);
      expect(find.text('Anita Sharma'), findsOneWidget);

      // Pagination footer
      expect(find.text('Page 1 of 2 (4 leads)'), findsOneWidget);

      // Tapping Next page requests page 2
      await tester.tap(find.byTooltip('Next Page'));
      await tester.pumpAndSettle();

      expect(repo.listFetchCount, greaterThanOrEqualTo(2));
    });

    testWidgets('displays AppErrorView on failure and allows retry', (tester) async {
      final repo = MockLeadRepo(
        stubError: const NetworkError(technicalDetails: 'Network unreachable'),
      );

      await tester.pumpWidget(createLeadsWidget(repo: repo));
      await tester.pumpAndSettle();

      expect(find.byType(AppErrorView), findsOneWidget);
      expect(find.text('Leads Unavailable'), findsOneWidget);

      // Fix error and retry
      repo.stubError = null;
      repo.stubKanban = sampleKanbanData;

      await tester.tap(find.widgetWithText(ElevatedButton, 'Try Again'));
      await tester.pumpAndSettle();

      expect(find.byType(KanbanBoardView), findsOneWidget);
      expect(find.text('Rajesh Kumar'), findsOneWidget);
    });
  });
}
