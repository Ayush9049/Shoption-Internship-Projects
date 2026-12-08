import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../auth/presentation/providers/auth_providers.dart';
import '../../data/datasources/lead_remote_data_source.dart';
import '../../data/datasources/mock_lead_remote_data_source.dart';
import '../../data/repositories/lead_repository.dart';
import '../../domain/models/crm_stage_models.dart';
import '../../domain/models/lead_item.dart';
import '../../domain/models/missed_calls_registry.dart';
import 'autodialer_providers.dart';

/// Provider for LeadRemoteDataSource (uses MockLeadRemoteDataSource if USE_MOCKS is active)
final leadRemoteDataSourceProvider = Provider<LeadRemoteDataSource>((ref) {
  final useMocks = ref.watch(useMocksProvider);
  if (useMocks) {
    return MockLeadRemoteDataSource();
  }
  final apiClient = ref.watch(apiClientProvider);
  return HttpLeadRemoteDataSource(apiClient: apiClient);
});

/// Provider for LeadRepository
final leadRepositoryProvider = Provider<LeadRepository>((ref) {
  final remoteDataSource = ref.watch(leadRemoteDataSourceProvider);
  return EnterpriseLeadRepository(remoteDataSource: remoteDataSource);
});

/// Global tags query provider
final leadTagsProvider = FutureProvider.autoDispose<List<LeadTag>>((ref) async {
  final repo = ref.watch(leadRepositoryProvider);
  return repo.getTags();
});

/// Comprehensive state for the Campaign Leads screen
class CampaignLeadsState {
  final LeadViewMode viewMode;
  final LeadStatusFilter statusFilter;
  final String? selectedStageId; // null or 'all' for All, or specific stage id string, or 'none'
  final int? selectedTagId;
  final String searchQuery;
  final int page;
  final int pageSize;
  final bool isFetchingNextPage;
  final AsyncValue<LeadStagesResponse> stages;
  final AsyncValue<LeadStageCountsResponse> stageCounts;
  final AsyncValue<LeadKanbanData> kanbanData;
  final AsyncValue<LeadsListData> listData;

  const CampaignLeadsState({
    this.viewMode = LeadViewMode.list,
    this.statusFilter = LeadStatusFilter.all,
    this.selectedStageId = '1',
    this.selectedTagId,
    this.searchQuery = '',
    this.page = 1,
    this.pageSize = 20,
    this.isFetchingNextPage = false,
    this.stages = const AsyncValue.loading(),
    this.stageCounts = const AsyncValue.loading(),
    this.kanbanData = const AsyncValue.loading(),
    this.listData = const AsyncValue.loading(),
  });

  CampaignLeadsState copyWith({
    LeadViewMode? viewMode,
    LeadStatusFilter? statusFilter,
    String? selectedStageId,
    bool clearSelectedStageId = false,
    int? selectedTagId,
    bool clearSelectedTagId = false,
    String? searchQuery,
    int? page,
    int? pageSize,
    bool? isFetchingNextPage,
    AsyncValue<LeadStagesResponse>? stages,
    AsyncValue<LeadStageCountsResponse>? stageCounts,
    AsyncValue<LeadKanbanData>? kanbanData,
    AsyncValue<LeadsListData>? listData,
  }) {
    return CampaignLeadsState(
      viewMode: viewMode ?? this.viewMode,
      statusFilter: statusFilter ?? this.statusFilter,
      selectedStageId: clearSelectedStageId ? null : (selectedStageId ?? this.selectedStageId),
      selectedTagId: clearSelectedTagId ? null : (selectedTagId ?? this.selectedTagId),
      searchQuery: searchQuery ?? this.searchQuery,
      page: page ?? this.page,
      pageSize: pageSize ?? this.pageSize,
      isFetchingNextPage: isFetchingNextPage ?? this.isFetchingNextPage,
      stages: stages ?? this.stages,
      stageCounts: stageCounts ?? this.stageCounts,
      kanbanData: kanbanData ?? this.kanbanData,
      listData: listData ?? this.listData,
    );
  }
}

/// Auto-disposing notifier for Campaign Leads parameterized by `campaignId`
class CampaignLeadsNotifier
    extends AutoDisposeFamilyNotifier<CampaignLeadsState, int> {
  final Map<int, LeadItem> _calledBackLeads = <int, LeadItem>{};
  final Map<int, LeadItem> _allKnownLeads = <int, LeadItem>{};
  @override
  CampaignLeadsState build(int arg) {
    final link = ref.keepAlive();
    Timer? disposeTimer;

    ref.onCancel(() {
      disposeTimer = Timer(const Duration(minutes: 5), () {
        link.close();
      });
    });

    ref.onResume(() {
      disposeTimer?.cancel();
    });

    ref.onDispose(() {
      disposeTimer?.cancel();
    });

    ref.listen(currentSessionProvider, (prev, next) {
      if (next == null) {
        disposeTimer?.cancel();
        link.close();
      }
    });

    void onMissedChanged() {
      _applyInMemoryFilter();
    }
    MissedCallsRegistry.instance.addListener(onMissedChanged);
    ref.onDispose(() {
      MissedCallsRegistry.instance.removeListener(onMissedChanged);
    });

    // Initial load: stages, stage counts, and list data
    Future.microtask(() => loadInitial(arg));

    return const CampaignLeadsState();
  }

  Future<void> loadInitial(int campaignId) async {
    await Future.wait([
      // fetchKanban(campaignId), // Kanban view disabled — list view only
      fetchStages(campaignId),
      fetchStageCounts(campaignId),
      fetchList(campaignId: campaignId, page: 1),
    ]);
  }

  /// Fetches active CRM stages
  Future<void> fetchStages(int campaignId) async {
    final repository = ref.read(leadRepositoryProvider);
    final result = await AsyncValue.guard(() => repository.getLeadStages());
    state = state.copyWith(stages: result);
  }

  /// Fetches lead counts grouped by stage
  Future<void> fetchStageCounts(int campaignId) async {
    final repository = ref.read(leadRepositoryProvider);
    final result = await AsyncValue.guard(
      () => repository.getLeadStageCounts(campaignId: campaignId),
    );
    state = state.copyWith(stageCounts: result);
  }

  // Kanban view disabled — list view only
  // Future<void> fetchKanban(int campaignId) async {
  //   state = state.copyWith(kanbanData: const AsyncValue.loading());
  //   final repository = ref.read(leadRepositoryProvider);
  //   final result = await AsyncValue.guard(
  //     () => repository.getKanbanLeads(campaignId: campaignId),
  //   );
  //   state = state.copyWith(kanbanData: result);
  // }

  /// Fetches paginated List view with stage, tag, and search filtering
  Future<void> fetchList({
    required int campaignId,
    int? page,
    LeadStatusFilter? filter,
    String? stageId,
    int? tagId,
    String? search,
    bool preserveOldDataOnLoading = true,
  }) async {
    final targetPage = page ?? state.page;
    final targetFilter = filter ?? state.statusFilter;
    final targetStageId = stageId ?? state.selectedStageId;
    final targetTagId = tagId ?? state.selectedTagId;
    final targetSearch = search ?? state.searchQuery;

    // Keep existing list data visible while loading next query/page if desired
    if (!preserveOldDataOnLoading || state.listData.valueOrNull == null) {
      state = state.copyWith(
        page: targetPage,
        statusFilter: targetFilter,
        selectedStageId: targetStageId,
        selectedTagId: targetTagId,
        searchQuery: targetSearch,
        listData: const AsyncValue.loading(),
      );
    } else {
      state = state.copyWith(
        page: targetPage,
        statusFilter: targetFilter,
        selectedStageId: targetStageId,
        selectedTagId: targetTagId,
        searchQuery: targetSearch,
      );
    }

    final repository = ref.read(leadRepositoryProvider);
    final results = await Future.wait([
      AsyncValue.guard(
        () => repository.getListLeads(
          campaignId: campaignId,
          stageId: targetStageId,
          tagId: targetTagId,
          search: targetSearch,
          status: targetFilter.apiValue,
          page: targetPage,
          pageSize: targetFilter == LeadStatusFilter.missed ? 100 : state.pageSize,
        ),
      ),
      AsyncValue.guard(() => repository.getMissedCallLogs()),
    ]);

    var result = results[0] as AsyncValue<LeadsListData>;
    final missedLogsResult = results[1] as AsyncValue<List<Map<String, dynamic>>>;
    final backendMissedLogs = missedLogsResult.valueOrNull ?? [];

    if (result.valueOrNull != null) {
      final data = result.valueOrNull!;
      for (final item in data.items) {
        _allKnownLeads[item.id] = item;
      }

      // Pre-compute digits once for all known leads — avoids O(n²) regex in loops below
      final digitRegex = RegExp(r'[^\d]');
      final leadSuffix10Map = <String, LeadItem>{};
      for (final lead in _allKnownLeads.values) {
        final digits = lead.phone.replaceAll(digitRegex, '');
        if (digits.isNotEmpty) {
          final suffix = digits.length >= 10 ? digits.substring(digits.length - 10) : digits;
          leadSuffix10Map[suffix] = lead;
        }
      }

      // Pre-compute calledBack suffix set for quick lookup
      final calledBackSuffixes = <String>{};
      for (final c in _calledBackLeads.values) {
        final digits = c.phone.replaceAll(digitRegex, '');
        if (digits.isNotEmpty) {
          calledBackSuffixes.add(digits.length >= 10 ? digits.substring(digits.length - 10) : digits);
        }
      }

      for (final log in backendMissedLogs) {
        final rawPhone = (log['phone_number'] ?? '').toString().trim();
        final cleanDigits = rawPhone.replaceAll(digitRegex, '');
        if (cleanDigits.isEmpty) continue;
        final suffix10 = cleanDigits.length >= 10 ? cleanDigits.substring(cleanDigits.length - 10) : cleanDigits;

        final isAlreadyCalledBack = MissedCallsRegistry.instance.isCalledBack(rawPhone) ||
            calledBackSuffixes.any((s) => s.endsWith(suffix10));
        if (isAlreadyCalledBack) continue;

        MissedCallsRegistry.instance.recordMissedCall(rawPhone, notify: false);

        final matchingLead = leadSuffix10Map[suffix10];

        final timestampStr = (log['call_timestamp'] ?? log['created_at'] ?? '').toString();
        final timestamp = DateTime.tryParse(timestampStr) ?? DateTime.now();

        if (matchingLead != null) {
          final updatedTags = List<LeadTag>.from(matchingLead.tags);
          if (!updatedTags.any((t) => t.name.toLowerCase().contains('missed'))) {
            updatedTags.add(const LeadTag(id: 9999, name: 'Missed Call', colorHex: '#EF4444'));
          }
          final updated = matchingLead.copyWith(
            lastCallOutcome: 'missed',
            tags: updatedTags,
            lastCalledAt: timestamp,
          );
          _allKnownLeads[matchingLead.id] = updated;
          leadSuffix10Map[suffix10] = updated;

        }
      }

      // Also process any missed calls captured by device telephony registry
      for (final activeMissedPhone in MissedCallsRegistry.instance.missedPhoneNumbers) {
        final cleanDigits = activeMissedPhone.replaceAll(_digitRegex, '');

        if (cleanDigits.isEmpty) continue;
        final suffix10 = cleanDigits.length >= 10 ? cleanDigits.substring(cleanDigits.length - 10) : cleanDigits;

        final isAlreadyCalledBack = MissedCallsRegistry.instance.isCalledBack(activeMissedPhone) ||
            calledBackSuffixes.any((s) => s.endsWith(suffix10));
        if (isAlreadyCalledBack) continue;

        final matchingLead = leadSuffix10Map[suffix10];


        if (matchingLead != null) {
          final updatedTags = List<LeadTag>.from(matchingLead.tags);
          if (!updatedTags.any((t) => t.name.toLowerCase().contains('missed'))) {
            updatedTags.add(const LeadTag(id: 9999, name: 'Missed Call', colorHex: '#EF4444'));
          }
          final updated = matchingLead.copyWith(
            lastCallOutcome: 'missed',
            tags: updatedTags,
            lastCalledAt: DateTime.now(),
          );
          _allKnownLeads[matchingLead.id] = updated;
          leadSuffix10Map[suffix10] = updated;

        }
      }

      // Apply in-memory called-back overrides
      final allAvailableLeads = _allKnownLeads.values.map((l) => _calledBackLeads[l.id] ?? l).toList();

      final missedLeads = allAvailableLeads.where((i) => i.isMissed && !i.isCalledBack).toList();
      final calledLeads = allAvailableLeads.where((i) => i.status.toLowerCase().trim() == 'call_done' || i.isCalledBack).toList();

      final updatedSummary = Map<String, int>.from(data.summary);
      updatedSummary['missed'] = missedLeads.length;
      updatedSummary['call_done'] = (updatedSummary['call_done'] ?? 0) > calledLeads.length ? updatedSummary['call_done']! : calledLeads.length;

      List<LeadItem> items = data.items.map((item) => _calledBackLeads[item.id] ?? item).toList();
      int totalCount = data.totalCount;

      if (targetFilter == LeadStatusFilter.missed) {
        items = missedLeads;
        totalCount = missedLeads.length;
      } else if (targetFilter == LeadStatusFilter.callDone) {
        final calledMap = <int, LeadItem>{};
        for (final item in items.where((i) => i.status.toLowerCase().trim() == 'call_done' || i.isCalledBack)) {
          calledMap[item.id] = item;
        }
        for (final called in _calledBackLeads.values) {
          if (called.campaignId == campaignId || campaignId == 0) {
            calledMap[called.id] = called;
          }
        }
        items = calledMap.values.toList();
        totalCount = items.length;
      }

      result = AsyncValue.data(
        LeadsListData(
          agentId: data.agentId,
          agentName: data.agentName,
          campaignId: data.campaignId,
          campaignName: data.campaignName,
          campaignStatus: data.campaignStatus,
          totalCount: totalCount,
          page: data.page,
          pageSize: data.pageSize,
          summary: updatedSummary,
          items: items,
        ),
      );
    }

    state = state.copyWith(listData: result);
  }

  /// Loads the next page for infinite scroll without clearing existing leads
  Future<void> loadMore(int campaignId) async {
    final currentList = state.listData.valueOrNull;
    if (currentList == null || !currentList.hasNextPage || state.isFetchingNextPage) {
      return;
    }

    state = state.copyWith(isFetchingNextPage: true);
    final nextPage = currentList.page + 1;

    try {
      final repository = ref.read(leadRepositoryProvider);
      final newPageData = await repository.getListLeads(
        campaignId: campaignId,
        stageId: state.selectedStageId,
        tagId: state.selectedTagId,
        search: state.searchQuery,
        status: state.statusFilter.apiValue,
        page: nextPage,
        pageSize: state.pageSize,
      );

      final combinedItems = List<LeadItem>.from(currentList.items)..addAll(newPageData.items);
      final updatedListData = LeadsListData(
        agentId: currentList.agentId,
        agentName: currentList.agentName,
        campaignId: currentList.campaignId,
        campaignName: currentList.campaignName,
        totalCount: newPageData.totalCount,
        page: newPageData.page,
        pageSize: newPageData.pageSize,
        summary: newPageData.summary,
        items: combinedItems,
      );

      state = state.copyWith(
        listData: AsyncValue.data(updatedListData),
        page: nextPage,
        isFetchingNextPage: false,
      );
    } catch (_) {
      state = state.copyWith(isFetchingNextPage: false);
    }
  }

  /// Sets stage filter (e.g. 'all', '1', '2', 'none')
  void setStageFilter(int campaignId, String? stageId) {
    final clean = (stageId == null || stageId == 'all') ? null : stageId;
    if (state.selectedStageId == clean) return;
    state = state.copyWith(
      selectedStageId: clean,
      clearSelectedStageId: clean == null,
      page: 1,
    );
    fetchList(campaignId: campaignId, page: 1, stageId: clean, preserveOldDataOnLoading: true);
  }

  /// Sets tag filter
  void setTagFilter(int campaignId, int? tagId) {
    if (state.selectedTagId == tagId) return;
    state = state.copyWith(
      selectedTagId: tagId,
      clearSelectedTagId: tagId == null,
      page: 1,
    );
    fetchList(campaignId: campaignId, page: 1, tagId: tagId, preserveOldDataOnLoading: true);
  }

  /// Sets search query (only queries backend when empty or >= 3 chars)
  void setSearchQuery(int campaignId, String query) {
    final clean = query.trim();
    if (state.searchQuery == clean) return;
    state = state.copyWith(searchQuery: clean, page: 1);
    fetchList(campaignId: campaignId, page: 1, search: clean, preserveOldDataOnLoading: false);
  }

  /// Removes a lead immediately from the list and silently refreshes data in background.
  /// Used after an in-list stage change so the lead disappears instantly,
  /// then fresh filtered data replaces it without showing a loading state.
  void removeAndRefreshAfterStageChange(int campaignId, int leadId) {
    final currentList = state.listData.valueOrNull;
    if (currentList != null) {
      final updatedItems = currentList.items.where((l) => l.id != leadId).toList();
      state = state.copyWith(
        listData: AsyncValue.data(LeadsListData(
          agentId: currentList.agentId,
          agentName: currentList.agentName,
          campaignId: currentList.campaignId,
          campaignName: currentList.campaignName,
          totalCount: currentList.totalCount > 0 ? currentList.totalCount - 1 : 0,
          page: currentList.page,
          pageSize: currentList.pageSize,
          summary: currentList.summary,
          items: updatedItems,
        )),
      );
    }
    // Silent background refresh — preserveOldDataOnLoading: true means no loading spinner
    fetchList(campaignId: campaignId, preserveOldDataOnLoading: true);
    fetchStageCounts(campaignId);
  }



  /// Moves a lead from Missed status to Call Done and attaches the 'Called Back' tag.
  /// If the current active view filter is Missed, the lead is immediately removed from the active view.
  Future<LeadItem> markLeadAsCalledBack(int campaignId, LeadItem lead) async {
    final currentList = state.listData.valueOrNull;

    final calledBackTag = const LeadTag(
      id: 999991,
      name: 'Called Back',
      colorHex: '#10B981',
    );

    MissedCallsRegistry.instance.markCalledBack(lead.phone);

    final updatedTags = List<LeadTag>.from(lead.tags);
    if (!updatedTags.any((t) => t.name.toLowerCase().trim() == 'called back')) {
      updatedTags.add(calledBackTag);
    }
    updatedTags.removeWhere((t) => t.name.toLowerCase().contains('missed'));

    final updatedLead = lead.copyWith(
      status: 'call_done',
      lastCallOutcome: 'connected',
      tags: updatedTags,
      lastCalledAt: DateTime.now(),
    );

    _calledBackLeads[lead.id] = updatedLead;
    _allKnownLeads[lead.id] = updatedLead;

    if (currentList != null) {
      List<LeadItem> updatedItems;
      if (state.statusFilter == LeadStatusFilter.missed) {
        updatedItems = currentList.items.where((l) => l.id != lead.id).toList();
      } else {
        updatedItems = currentList.items.map((l) => l.id == lead.id ? updatedLead : l).toList();
      }

      final updatedSummary = Map<String, int>.from(currentList.summary);
      final currentMissed = updatedSummary['missed'] ?? 0;
      if (currentMissed > 0) {
        updatedSummary['missed'] = currentMissed - 1;
      }
      updatedSummary['call_done'] = (updatedSummary['call_done'] ?? 0) + 1;

      final newTotal = state.statusFilter == LeadStatusFilter.missed
          ? (currentList.totalCount > 0 ? currentList.totalCount - 1 : 0)
          : currentList.totalCount;

      state = state.copyWith(
        listData: AsyncValue.data(
          LeadsListData(
            agentId: currentList.agentId,
            agentName: currentList.agentName,
            campaignId: currentList.campaignId,
            campaignName: currentList.campaignName,
            campaignStatus: currentList.campaignStatus,
            totalCount: newTotal,
            page: currentList.page,
            pageSize: currentList.pageSize,
            summary: updatedSummary,
            items: updatedItems,
          ),
        ),
      );
    }

    try {
      if (lead.id > 0) {
        final repo = ref.read(leadRepositoryProvider);
        await repo.logManualCall(
          leadId: lead.id,
          callCategory: 'connected',
          disposition: 'Call Done',
        );
        await repo.attachTag(
          leadId: lead.id,
          name: 'Called Back',
        );
      }
    } catch (_) {
      // optimistic update maintained
    }

    return updatedLead;
  }



  /// Updates a single lead in-place without triggering a full page reload
  void updateLeadInList(LeadItem updatedLead) {
    final currentList = state.listData.valueOrNull;
    if (currentList == null) return;

    final updatedItems = currentList.items.map((lead) {
      return lead.id == updatedLead.id ? updatedLead : lead;
    }).toList();

    state = state.copyWith(
      listData: AsyncValue.data(
        LeadsListData(
          agentId: currentList.agentId,
          agentName: currentList.agentName,
          campaignId: currentList.campaignId,
          campaignName: currentList.campaignName,
          totalCount: currentList.totalCount,
          page: currentList.page,
          pageSize: currentList.pageSize,
          summary: currentList.summary,
          items: updatedItems,
        ),
      ),
    );

    // Refresh stage counts in background to reflect changes
    if (currentList.campaignId != null) {
      fetchStageCounts(currentList.campaignId!);
    }
  }

  /// Switches between Kanban Board and List View
  void setViewMode(int campaignId, LeadViewMode mode) {
    if (state.viewMode == mode) return;
    state = state.copyWith(viewMode: mode);
    // Kanban view disabled — list view only
    // if (mode == LeadViewMode.kanban) {
    //   if (state.kanbanData.hasError || !state.kanbanData.hasValue) {
    //     fetchKanban(campaignId);
    //   }
    // } else {
    if (state.listData.hasError || !state.listData.hasValue) {
      fetchList(campaignId: campaignId);
    }
    // }
  }

  /// Applies active filters in memory instantly for smooth 60fps UI responsiveness
  void _applyInMemoryFilter() {
    final currentList = state.listData.valueOrNull;
    if (currentList == null) return;

    final allAvailableLeads = _allKnownLeads.values.map((l) => _calledBackLeads[l.id] ?? l).toList();
    final missedLeads = allAvailableLeads.where((i) => i.isMissed && !i.isCalledBack).toList();
    final calledLeads = allAvailableLeads.where((i) => i.status.toLowerCase().trim() == 'call_done' || i.isCalledBack).toList();

    final updatedSummary = Map<String, int>.from(currentList.summary);
    updatedSummary['missed'] = missedLeads.length;
    updatedSummary['call_done'] = (updatedSummary['call_done'] ?? 0) > calledLeads.length
        ? updatedSummary['call_done']!
        : calledLeads.length;

    List<LeadItem> items;
    int totalCount;

    switch (state.statusFilter) {
      case LeadStatusFilter.missed:
        items = missedLeads;
        totalCount = missedLeads.length;
        break;
      case LeadStatusFilter.callDone:
        final calledMap = <int, LeadItem>{};
        for (final item in allAvailableLeads.where((i) => i.status.toLowerCase().trim() == 'call_done' || i.isCalledBack)) {
          calledMap[item.id] = item;
        }
        for (final called in _calledBackLeads.values) {
          calledMap[called.id] = called;
        }
        items = calledMap.values.toList();
        totalCount = items.length;
        break;
      case LeadStatusFilter.retryPending:
        items = allAvailableLeads.where((i) => i.status.toLowerCase().trim() == 'retry_pending').toList();
        totalCount = items.length;
        break;
      case LeadStatusFilter.assigned:
        items = allAvailableLeads.where((i) => i.status.toLowerCase().trim() == 'assigned').toList();
        totalCount = items.length;
        break;
      case LeadStatusFilter.failed:
        items = allAvailableLeads.where((i) => i.status.toLowerCase().trim() == 'failed').toList();
        totalCount = items.length;
        break;
      case LeadStatusFilter.all:
        items = allAvailableLeads;
        totalCount = allAvailableLeads.length;
        break;
    }

    state = state.copyWith(
      listData: AsyncValue.data(
        LeadsListData(
          agentId: currentList.agentId,
          agentName: currentList.agentName,
          campaignId: currentList.campaignId,
          campaignName: currentList.campaignName,
          campaignStatus: currentList.campaignStatus,
          totalCount: totalCount,
          page: 1,
          pageSize: currentList.pageSize,
          summary: updatedSummary,
          items: items,
        ),
      ),
    );
  }

  /// Changes status filter with instant in-memory response followed by background sync
  void setStatusFilter(int campaignId, LeadStatusFilter filter) {
    if (state.statusFilter == filter) return;
    state = state.copyWith(statusFilter: filter, page: 1);
    _applyInMemoryFilter();
    fetchList(campaignId: campaignId, page: 1, filter: filter, preserveOldDataOnLoading: true);
  }

  /// Refreshes all leads data
  Future<void> refresh(int campaignId) async {
    await Future.wait([
      fetchStages(campaignId),
      fetchStageCounts(campaignId),
      fetchList(campaignId: campaignId, page: 1, preserveOldDataOnLoading: false),
    ]);
  }
}

/// Provider exposing campaign leads state for a campaign ID
final campaignLeadsProvider = AutoDisposeNotifierProviderFamily<
    CampaignLeadsNotifier, CampaignLeadsState, int>(
  CampaignLeadsNotifier.new,
);
