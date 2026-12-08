import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../autodialer/domain/models/missed_calls_registry.dart';
import '../../../profile/domain/services/employee_directory_service.dart';
import 'tracking_providers.dart';

class MissedCallItem {
  final String id;
  final String phoneNumber;
  final String callerName;
  final DateTime callTimestamp;
  final bool isCalledBack;
  final String? disposition;
  final String? notes;
  final bool isFromDeviceTelephony;
  final String? notConnectedReason;

  const MissedCallItem({
    required this.id,
    required this.phoneNumber,
    required this.callerName,
    required this.callTimestamp,
    this.isCalledBack = false,
    this.disposition,
    this.notes,
    this.isFromDeviceTelephony = false,
    this.notConnectedReason,
  });

  MissedCallItem copyWith({
    String? id,
    String? phoneNumber,
    String? callerName,
    DateTime? callTimestamp,
    bool? isCalledBack,
    String? disposition,
    String? notes,
    bool? isFromDeviceTelephony,
    String? notConnectedReason,
  }) {
    return MissedCallItem(
      id: id ?? this.id,
      phoneNumber: phoneNumber ?? this.phoneNumber,
      callerName: callerName ?? this.callerName,
      callTimestamp: callTimestamp ?? this.callTimestamp,
      isCalledBack: isCalledBack ?? this.isCalledBack,
      disposition: disposition ?? this.disposition,
      notes: notes ?? this.notes,
      isFromDeviceTelephony: isFromDeviceTelephony ?? this.isFromDeviceTelephony,
      notConnectedReason: notConnectedReason ?? this.notConnectedReason,
    );
  }
}

enum MissedFilterTab {
  unresponded,
  all,
  calledBack,
}

class MissedCallsState {
  final bool isLoading;
  final String? errorMessage;
  final List<MissedCallItem> items;
  final MissedFilterTab activeTab;
  final String searchQuery;

  const MissedCallsState({
    this.isLoading = false,
    this.errorMessage,
    this.items = const [],
    this.activeTab = MissedFilterTab.unresponded,
    this.searchQuery = '',
  });

  MissedCallsState copyWith({
    bool? isLoading,
    String? errorMessage,
    List<MissedCallItem>? items,
    MissedFilterTab? activeTab,
    String? searchQuery,
  }) {
    return MissedCallsState(
      isLoading: isLoading ?? this.isLoading,
      errorMessage: errorMessage,
      items: items ?? this.items,
      activeTab: activeTab ?? this.activeTab,
      searchQuery: searchQuery ?? this.searchQuery,
    );
  }

  int get unrespondedCount => items.where((i) => !i.isCalledBack).length;
  int get calledBackCount => items.where((i) => i.isCalledBack).length;

  List<MissedCallItem> get filteredItems {
    var result = items;

    // 1. Tab filter
    switch (activeTab) {
      case MissedFilterTab.unresponded:
        result = result.where((i) => !i.isCalledBack).toList();
        break;
      case MissedFilterTab.calledBack:
        result = result.where((i) => i.isCalledBack).toList();
        break;
      case MissedFilterTab.all:
        break;
    }

    // 2. Search query filter
    if (searchQuery.trim().isNotEmpty) {
      final q = searchQuery.trim().toLowerCase();
      result = result.where((i) {
        final matchPhone = i.phoneNumber.toLowerCase().contains(q);
        final matchName = i.callerName.toLowerCase().contains(q);
        return matchPhone || matchName;
      }).toList();
    }

    return result;
  }
}

class MissedCallsNotifier extends StateNotifier<MissedCallsState> {
  final Ref _ref;
  VoidCallback? _registryListener;

  MissedCallsNotifier(this._ref) : super(const MissedCallsState(isLoading: true)) {
    _init();
  }

  void _init() {
    _registryListener = () {
      _mergeDeviceTelephonyCalls();
    };
    MissedCallsRegistry.instance.addListener(_registryListener!);
    fetchMissedCalls();
  }

  @override
  void dispose() {
    if (_registryListener != null) {
      MissedCallsRegistry.instance.removeListener(_registryListener!);
    }
    super.dispose();
  }

  void setTab(MissedFilterTab tab) {
    state = state.copyWith(activeTab: tab);
  }

  void setSearchQuery(String query) {
    state = state.copyWith(searchQuery: query);
  }

  Future<void> fetchMissedCalls() async {
    state = state.copyWith(isLoading: true, errorMessage: null);

    try {
      final repo = _ref.read(trackingRepositoryProvider);
      final response = await repo.getCallLogs(
        range: 'all',
        filter: 'missed',
        pageSize: 100,
      );

      final Map<String, MissedCallItem> mapByPhone = {};

      // 1. Process server-synced call logs
      for (final log in response.items) {
        final clean = _normalizePhone(log.phoneNumber);
        if (clean.isEmpty) continue;

        final isAnswered = log.status.toLowerCase() == 'completed' || log.durationSeconds > 0;
        final isCalledBack = log.responded == true ||
            isAnswered ||
            MissedCallsRegistry.instance.isCalledBack(log.phoneNumber);

        final caller = _resolveCallerName(log.phoneNumber);
        final dt = DateTime.tryParse(log.callTimestamp) ?? DateTime.now();

        mapByPhone[clean] = MissedCallItem(
          id: log.id.toString(),
          phoneNumber: log.phoneNumber,
          callerName: caller,
          callTimestamp: dt,
          isCalledBack: isCalledBack,
          notConnectedReason: log.notConnectedReason,
        );
      }

      // 2. Process real-time in-memory device telephony missed calls
      for (final rawPhone in MissedCallsRegistry.instance.missedPhoneNumbers) {
        final clean = _normalizePhone(rawPhone);
        if (clean.isEmpty) continue;

        final isCalledBack = MissedCallsRegistry.instance.isCalledBack(rawPhone);
        if (!mapByPhone.containsKey(clean)) {
          final caller = _resolveCallerName(rawPhone);
          mapByPhone[clean] = MissedCallItem(
            id: 'dev_$clean',
            phoneNumber: rawPhone,
            callerName: caller,
            callTimestamp: DateTime.now(),
            isCalledBack: isCalledBack,
            isFromDeviceTelephony: true,
          );
        } else if (isCalledBack && !mapByPhone[clean]!.isCalledBack) {
          mapByPhone[clean] = mapByPhone[clean]!.copyWith(isCalledBack: true);
        }
      }

      final list = mapByPhone.values.toList()
        ..sort((a, b) => b.callTimestamp.compareTo(a.callTimestamp));

      state = state.copyWith(
        isLoading: false,
        items: list,
      );
    } catch (e) {
      // In offline / error conditions, still present device telephony missed calls
      final List<MissedCallItem> fallback = [];
      for (final rawPhone in MissedCallsRegistry.instance.missedPhoneNumbers) {
        final clean = _normalizePhone(rawPhone);
        if (clean.isEmpty) continue;
        fallback.add(MissedCallItem(
          id: 'dev_$clean',
          phoneNumber: rawPhone,
          callerName: _resolveCallerName(rawPhone),
          callTimestamp: DateTime.now(),
          isCalledBack: MissedCallsRegistry.instance.isCalledBack(rawPhone),
          isFromDeviceTelephony: true,
        ));
      }

      state = state.copyWith(
        isLoading: false,
        items: fallback,
        errorMessage: fallback.isNotEmpty ? null : 'Failed to sync missed calls from server.',
      );
    }
  }

  void _mergeDeviceTelephonyCalls() {
    final currentMap = {for (final item in state.items) _normalizePhone(item.phoneNumber): item};
    bool changed = false;

    for (final rawPhone in MissedCallsRegistry.instance.missedPhoneNumbers) {
      final clean = _normalizePhone(rawPhone);
      if (clean.isEmpty) continue;

      final isCalledBack = MissedCallsRegistry.instance.isCalledBack(rawPhone);
      if (!currentMap.containsKey(clean)) {
        currentMap[clean] = MissedCallItem(
          id: 'dev_$clean',
          phoneNumber: rawPhone,
          callerName: _resolveCallerName(rawPhone),
          callTimestamp: DateTime.now(),
          isCalledBack: isCalledBack,
          isFromDeviceTelephony: true,
        );
        changed = true;
      } else if (currentMap[clean]!.isCalledBack != isCalledBack) {
        currentMap[clean] = currentMap[clean]!.copyWith(isCalledBack: isCalledBack);
        changed = true;
      }
    }

    if (changed) {
      final list = currentMap.values.toList()
        ..sort((a, b) => b.callTimestamp.compareTo(a.callTimestamp));
      state = state.copyWith(items: list);
    }
  }

  void markAsCalledBack(String phoneNumber, {String? disposition, String? notes}) {
    MissedCallsRegistry.instance.markCalledBack(phoneNumber);
    final clean = _normalizePhone(phoneNumber);

    final updated = state.items.map((item) {
      if (_normalizePhone(item.phoneNumber) == clean) {
        return item.copyWith(
          isCalledBack: true,
          disposition: disposition ?? item.disposition,
          notes: notes ?? item.notes,
        );
      }
      return item;
    }).toList();

    state = state.copyWith(items: updated);
  }

  String _normalizePhone(String phone) {
    final digits = phone.replaceAll(RegExp(r'[^\d]'), '');
    return digits.length >= 10 ? digits.substring(digits.length - 10) : digits;
  }

  String _resolveCallerName(String phone) {
    try {
      final colleague = EmployeeDirectoryService.findByPhone(phone);
      if (colleague != null && colleague.fullName.trim().isNotEmpty) {
        return colleague.fullName.trim();
      }
    } catch (_) {}
    return 'Incoming Caller';
  }
}

final missedCallsProvider =
    StateNotifierProvider<MissedCallsNotifier, MissedCallsState>((ref) {
  return MissedCallsNotifier(ref);
});
