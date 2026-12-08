import 'dart:convert';

import 'package:flutter/foundation.dart';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../../../profile/domain/services/employee_directory_service.dart';

import '../models/call_categorisation.dart';



/// Central singleton service responsible for evaluating, persisting, and retrieving

/// enterprise call categorisation across the application.

class CallCategorisationService {

  CallCategorisationService._();

  static final CallCategorisationService instance = CallCategorisationService._();



  final FlutterSecureStorage _storage = const FlutterSecureStorage(

    aOptions: AndroidOptions(),

    iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock),

  );



  // Synchronous in-memory lookup cache: key -> CallCategorisation

  final Map<String, CallCategorisation> _cache = {};

  bool _isLoaded = false;



  static const String _storageKey = 'leadlens_call_categorisations_v2';



  /// Initializes cache from persistent storage

  Future<void> init() async {

    if (_isLoaded) return;

    try {

      final raw = await _storage.read(key: _storageKey);

      if (raw != null && raw.isNotEmpty) {

        final decoded = jsonDecode(raw) as Map<String, dynamic>;

        for (final entry in decoded.entries) {

          if (entry.value is Map<String, dynamic>) {

            _cache[entry.key] = CallCategorisation.fromJson(entry.value as Map<String, dynamic>);

          }

        }

      }

      _isLoaded = true;

    } catch (e) {

      debugPrint('[CallCategorisationService] Error loading cache: $e');

      _isLoaded = true;

    }

  }



  /// Normalizes a cache key from phone number and optional call ID or timestamp

  String makeKey({required String phoneNumber, String? callId, String? timestamp}) {

    final cleanPhone = EmployeeDirectoryService.normalizePhone(phoneNumber);

    if (callId != null && callId.isNotEmpty && callId != '0') {

      return '${cleanPhone}_id_$callId';

    }

    if (timestamp != null && timestamp.isNotEmpty) {

      return '${cleanPhone}_ts_$timestamp';

    }

    return cleanPhone;

  }



  /// Categorises a call either from saved cache or by evaluating contact & user phone rules.

  CallCategorisation resolveCategorisation({

    required String contactPhone,

    String? userCompanyPhone,

    String? userPersonalPhone,

    String? callId,

    String? timestamp,

    String? callSource,

    int? leadId,

    String? leadName,

    String? campaignName,

    String? backendContactType,

    String? backendPhoneType,

    String? backendColleagueName,

    String? backendColleagueDesignation,

    CallInitiatorType? manualInitiator,

    CallContactType? manualContactType,

  }) {

    final cleanContact = EmployeeDirectoryService.normalizePhone(contactPhone);

    final keyWithId = makeKey(phoneNumber: cleanContact, callId: callId);

    final keyWithTs = makeKey(phoneNumber: cleanContact, timestamp: timestamp);

    final keyPlain = cleanContact;



    // 1. Check in-memory cache for an existing saved categorisation

    // If contact type was companyNumber or personalNumber or lead, we check admin match for fresh data

    final adminMatch = EmployeeDirectoryService.findAdminUserMatch(cleanContact);



    // 2. Evaluate Contact Type (Who was called)

    // ONLY numbers added via the Admin website's Add User function qualify for

    // Company Number or Personal Number tags.

    CallContactType contactType;

    String? colleagueName;

    String? colleagueDesignation;



    if (manualContactType != null) {

      contactType = manualContactType;

    } else if (backendContactType == 'colleague') {

      if (backendPhoneType == 'personal') {

        contactType = CallContactType.personalNumber;

      } else {

        contactType = CallContactType.companyNumber;

      }

      colleagueName = backendColleagueName ?? adminMatch?.employee.fullName;

      colleagueDesignation = backendColleagueDesignation ?? adminMatch?.employee.designation;

    } else if (backendContactType == 'lead') {

      contactType = CallContactType.lead;

      colleagueName = null;

    } else if (adminMatch != null) {

      if (adminMatch.isCompanyPhone) {

        contactType = CallContactType.companyNumber;

      } else {

        contactType = CallContactType.personalNumber;

      }

      colleagueName = adminMatch.employee.fullName;

      colleagueDesignation = adminMatch.employee.designation;

    } else if ((leadId != null && leadId > 0) ||

        callSource == 'auto_dialer' ||

        (leadName != null && leadName.isNotEmpty && !leadName.toLowerCase().startsWith('upcoming')) ||

        (campaignName != null && campaignName.isNotEmpty)) {

      contactType = CallContactType.lead;

    } else {

      contactType = CallContactType.unknown;

    }



    // 3. Evaluate Initiator Type (Which line was used)

    // Only set if explicitly provided manually. Do NOT default to company to prevent false badges.

    CallInitiatorType? initiatorType = manualInitiator;



    final cleanUserComp = EmployeeDirectoryService.normalizePhone(userCompanyPhone);



    final categorisation = CallCategorisation(

      initiatedFrom: initiatorType,

      connectedTo: contactType,

      colleagueName: colleagueName,

      colleagueDesignation: colleagueDesignation,

      initiatorNumber: cleanUserComp.isNotEmpty ? cleanUserComp : null,

      contactNumber: cleanContact,

      leadId: leadId,

      leadName: leadName,

      campaignName: campaignName,

      recordedAt: DateTime.now(),

    );



    // Cache the resolved categorisation

    _cache[keyWithId] = categorisation;

    if (cleanContact.isNotEmpty) {

      _cache[cleanContact] = categorisation;

    }



    return categorisation;

  }



  /// Persists a user-confirmed or auto-evaluated categorisation

  Future<void> saveCategorisation({

    required String contactPhone,

    required CallCategorisation categorisation,

    String? callId,

    String? timestamp,

  }) async {

    final cleanPhone = EmployeeDirectoryService.normalizePhone(contactPhone);

    final keyWithId = makeKey(phoneNumber: cleanPhone, callId: callId);

    final keyWithTs = makeKey(phoneNumber: cleanPhone, timestamp: timestamp);



    _cache[keyWithId] = categorisation;

    if (timestamp != null) _cache[keyWithTs] = categorisation;

    if (cleanPhone.isNotEmpty) _cache[cleanPhone] = categorisation;



    await _flushToStorage();

  }



  Future<void> _flushToStorage() async {

    try {

      final jsonMap = <String, dynamic>{};

      final entries = _cache.entries.toList();

      final subset = entries.length > 500 ? entries.sublist(entries.length - 500) : entries;

      for (final e in subset) {

        jsonMap[e.key] = e.value.toJson();

      }

      await _storage.write(key: _storageKey, value: jsonEncode(jsonMap));

    } catch (e) {

      debugPrint('[CallCategorisationService] Error saving to storage: $e');

    }

  }

}

