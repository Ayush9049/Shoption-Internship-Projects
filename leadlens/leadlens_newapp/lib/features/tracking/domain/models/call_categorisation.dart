import 'package:flutter/material.dart';

import '../../../../core/theme/app_colors.dart';



/// Indicates which mobile line / SIM initiated or received the call.

enum CallInitiatorType {

  company(label: 'Company SIM', icon: Icons.business_center_rounded),

  personal(label: 'Personal SIM', icon: Icons.phone_android_rounded);



  final String label;

  final IconData icon;



  const CallInitiatorType({required this.label, required this.icon});



  bool get isCompany => this == CallInitiatorType.company;

  bool get isPersonal => this == CallInitiatorType.personal;

}



/// Indicates who the call was connected to.

/// "Company Number" and "Personal Number" apply exclusively to colleagues added by admin.

enum CallContactType {

  companyNumber(label: 'Company Number', icon: Icons.business_rounded),

  personalNumber(label: 'Personal Number', icon: Icons.person_rounded),

  colleague(label: 'Colleague', icon: Icons.people_alt_rounded),

  lead(label: 'Lead', icon: Icons.gps_fixed_rounded),

  unknown(label: 'Unknown Contact', icon: Icons.help_outline_rounded);



  final String label;

  final IconData icon;



  const CallContactType({required this.label, required this.icon});



  bool get isCompanyNumber => this == CallContactType.companyNumber;

  bool get isPersonalNumber => this == CallContactType.personalNumber;

  bool get isColleague =>

      this == CallContactType.companyNumber ||

      this == CallContactType.personalNumber ||

      this == CallContactType.colleague;

  bool get isLead => this == CallContactType.lead;

  bool get isUnknown => this == CallContactType.unknown;

}



/// Comprehensive categorisation model attached to every enterprise call.

class CallCategorisation {

  final CallInitiatorType? initiatedFrom;

  final CallContactType connectedTo;

  final String? colleagueName;

  final String? colleagueDesignation;

  final String? initiatorNumber;

  final String? contactNumber;

  final int? leadId;

  final String? leadName;

  final String? campaignName;

  final DateTime? recordedAt;



  const CallCategorisation({

    this.initiatedFrom,

    required this.connectedTo,

    this.colleagueName,

    this.colleagueDesignation,

    this.initiatorNumber,

    this.contactNumber,

    this.leadId,

    this.leadName,

    this.campaignName,

    this.recordedAt,

  });



  /// Primary color token for contact type chip

  Color get contactBadgeColor {

    switch (connectedTo) {

      case CallContactType.companyNumber:

        return const Color(0xFF0284C7); // Sky Blue for official Company Number

      case CallContactType.personalNumber:

        return const Color(0xFFA855F7); // Purple for Personal Number (matching Admin)

      case CallContactType.colleague:

        return const Color(0xFFA855F7); // Purple for general colleague

      case CallContactType.lead:

        return const Color(0xFF10B981); // Emerald Green for CRM leads (matching Admin)

      case CallContactType.unknown:

        return const Color(0xFF64748B); // Slate Grey for unknown contacts

    }

  }



  /// Primary color token for initiator badge

  Color get initiatorBadgeColor {

    if (initiatedFrom == null) return const Color(0xFF64748B);

    switch (initiatedFrom!) {

      case CallInitiatorType.company:

        return const Color(0xFF0284C7);

      case CallInitiatorType.personal:

        return const Color(0xFFD97706);

    }

  }



  /// User-friendly label for contact badge

  String get contactDisplayLabel {

    if (connectedTo == CallContactType.companyNumber) {

      if (colleagueName != null && colleagueName!.trim().isNotEmpty) {

        final desig = (colleagueDesignation != null && colleagueDesignation!.isNotEmpty)

            ? ' ($colleagueDesignation)'

            : '';

        return 'Company Number • $colleagueName$desig';

      }

      return 'Company Number';

    }

    if (connectedTo == CallContactType.personalNumber) {

      if (colleagueName != null && colleagueName!.trim().isNotEmpty) {

        final desig = (colleagueDesignation != null && colleagueDesignation!.isNotEmpty)

            ? ' ($colleagueDesignation)'

            : '';

        return 'Personal Number • $colleagueName$desig';

      }

      return 'Personal Number';

    }

    if (connectedTo == CallContactType.colleague) {

      if (colleagueName != null && colleagueName!.trim().isNotEmpty) {

        return 'Colleague: $colleagueName';

      }

      return 'Colleague';

    }

    if (connectedTo == CallContactType.lead) {

      final name = (leadName != null && leadName!.isNotEmpty && !leadName!.startsWith('Lead #'))

          ? leadName!

          : '';

      final camp = (campaignName != null && campaignName!.isNotEmpty)

          ? ' • $campaignName'

          : '';

      if (name.isNotEmpty) {

        return 'Lead: $name$camp';

      } else if (camp.isNotEmpty) {

        return 'Lead$camp';

      }

      return 'Lead';

    }

    return connectedTo.label;

  }



  /// User-friendly label for initiator badge

  String get initiatorDisplayLabel {

    if (initiatedFrom == null) return 'Line: Unspecified';

    if (initiatorNumber != null && initiatorNumber!.isNotEmpty) {

      return '${initiatedFrom!.label} ($initiatorNumber)';

    }

    return initiatedFrom!.label;

  }



  Map<String, dynamic> toJson() => {

        if (initiatedFrom != null) 'initiated_from': initiatedFrom!.name,

        'connected_to': connectedTo.name,

        if (colleagueName != null) 'colleague_name': colleagueName,

        if (colleagueDesignation != null) 'colleague_designation': colleagueDesignation,

        if (initiatorNumber != null) 'initiator_number': initiatorNumber,

        if (contactNumber != null) 'contact_number': contactNumber,

        if (leadId != null) 'lead_id': leadId,

        if (leadName != null) 'lead_name': leadName,

        if (campaignName != null) 'campaign_name': campaignName,

        if (recordedAt != null) 'recorded_at': recordedAt!.toIso8601String(),

      };



  factory CallCategorisation.fromJson(Map<String, dynamic> json) {

    CallInitiatorType? initType;

    final rawInit = json['initiated_from']?.toString().toLowerCase().trim();

    if (rawInit == 'company') {

      initType = CallInitiatorType.company;

    } else if (rawInit == 'personal') {

      initType = CallInitiatorType.personal;

    }



    final rawConn = json['connected_to']?.toString().toLowerCase().trim();

    CallContactType connType = CallContactType.unknown;

    if (rawConn == 'companynumber' || rawConn == 'company_number' || rawConn == 'company') {

      connType = CallContactType.companyNumber;

    } else if (rawConn == 'personalnumber' || rawConn == 'personal_number' || rawConn == 'personal') {

      connType = CallContactType.personalNumber;

    } else if (rawConn == 'colleague') {

      connType = CallContactType.colleague;

    } else if (rawConn == 'lead') {

      connType = CallContactType.lead;

    }



    return CallCategorisation(

      initiatedFrom: initType,

      connectedTo: connType,

      colleagueName: json['colleague_name']?.toString(),

      colleagueDesignation: json['colleague_designation']?.toString(),

      initiatorNumber: json['initiator_number']?.toString(),

      contactNumber: json['contact_number']?.toString(),

      leadId: json['lead_id'] is int ? json['lead_id'] as int : int.tryParse(json['lead_id']?.toString() ?? ''),

      leadName: json['lead_name']?.toString(),

      campaignName: json['campaign_name']?.toString(),

      recordedAt: json['recorded_at'] != null ? DateTime.tryParse(json['recorded_at'].toString()) : null,

    );

  }



  CallCategorisation copyWith({

    CallInitiatorType? initiatedFrom,

    CallContactType? connectedTo,

    String? colleagueName,

    String? colleagueDesignation,

    String? initiatorNumber,

    String? contactNumber,

    int? leadId,

    String? leadName,

    String? campaignName,

    DateTime? recordedAt,

  }) {

    return CallCategorisation(

      initiatedFrom: initiatedFrom ?? this.initiatedFrom,

      connectedTo: connectedTo ?? this.connectedTo,

      colleagueName: colleagueName ?? this.colleagueName,

      colleagueDesignation: colleagueDesignation ?? this.colleagueDesignation,

      initiatorNumber: initiatorNumber ?? this.initiatorNumber,

      contactNumber: contactNumber ?? this.contactNumber,

      leadId: leadId ?? this.leadId,

      leadName: leadName ?? this.leadName,

      campaignName: campaignName ?? this.campaignName,

      recordedAt: recordedAt ?? this.recordedAt,

    );

  }

}

