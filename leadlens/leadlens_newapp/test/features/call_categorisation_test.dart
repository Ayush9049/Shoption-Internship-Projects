import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/features/profile/data/employee_directory_data.dart';
import 'package:leadlens_enterprise_app/features/profile/domain/services/employee_directory_service.dart';
import 'package:leadlens_enterprise_app/features/tracking/domain/models/call_categorisation.dart';
import 'package:leadlens_enterprise_app/features/tracking/domain/services/call_categorisation_service.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    EmployeeDirectoryService.setDynamicEmployees([
      const EmployeeRecord(
        sNo: 1,
        fullName: 'Aachal Muneshwar Patil',
        userId: 'aachal.patil@shoption.in',
        companyPhone: '8956268539',
        personalPhone: '9022356214',
        designation: 'Sales Executive',
        officialGmail: 'aachal.patil@shoption.in',
      ),
      const EmployeeRecord(
        sNo: 2,
        fullName: 'Piyush Prakash Jadhav',
        userId: 'piyush.jadhav@shoption.in',
        companyPhone: '7972246942',
        personalPhone: '9822001122',
        designation: 'Tech Lead',
        officialGmail: 'piyush.jadhav@shoption.in',
      ),
    ]);
  });

  group('EmployeeDirectoryService Tests', () {
    test('Normalizes various phone formats correctly', () {
      expect(EmployeeDirectoryService.normalizePhone('+91 79722 46942'), equals('7972246942'));
      expect(EmployeeDirectoryService.normalizePhone('917972246942'), equals('7972246942'));
      expect(EmployeeDirectoryService.normalizePhone('07972246942'), equals('7972246942'));
      expect(EmployeeDirectoryService.normalizePhone('79722-46942'), equals('7972246942'));
      expect(EmployeeDirectoryService.normalizePhone('7972246942'), equals('7972246942'));
    });

    test('Finds admin user by company phone number and identifies phone type', () {
      final match = EmployeeDirectoryService.findAdminUserMatch('7972246942');
      expect(match, isNotNull);
      expect(match!.phoneType, equals(AdminPhoneType.company));
      expect(match.employee.fullName, equals('Piyush Prakash Jadhav'));
      expect(EmployeeDirectoryService.isColleague('7972246942'), isTrue);
    });

    test('Finds admin user by personal phone number and identifies phone type', () {
      final match = EmployeeDirectoryService.findAdminUserMatch('9022356214');
      expect(match, isNotNull);
      expect(match!.phoneType, equals(AdminPhoneType.personal));
      expect(match.employee.fullName, equals('Aachal Muneshwar Patil'));
      expect(EmployeeDirectoryService.isColleague('+91-9022356214'), isTrue);
    });

    test('Returns null for unknown phone not registered via admin', () {
      expect(EmployeeDirectoryService.findAdminUserMatch('9999999999'), isNull);
      expect(EmployeeDirectoryService.isColleague('9999999999'), isFalse);
    });
  });

  group('CallCategorisation Model Tests', () {
    test('Company Number contact type formatting', () {
      const cat = CallCategorisation(
        connectedTo: CallContactType.companyNumber,
        colleagueName: 'Piyush Prakash Jadhav',
      );
      expect(cat.contactDisplayLabel, equals('Company Number • Piyush Prakash Jadhav'));
      expect(cat.connectedTo.isCompanyNumber, isTrue);
      expect(cat.connectedTo.isColleague, isTrue);
    });

    test('Personal Number contact type formatting', () {
      const cat = CallCategorisation(
        connectedTo: CallContactType.personalNumber,
        colleagueName: 'Aachal Muneshwar Patil',
      );
      expect(cat.contactDisplayLabel, equals('Personal Number • Aachal Muneshwar Patil'));
      expect(cat.connectedTo.isPersonalNumber, isTrue);
      expect(cat.connectedTo.isColleague, isTrue);
    });
  });

  group('CallCategorisationService Resolution Tests', () {
    test('Resolves company number when contact is an admin user company phone', () {
      final service = CallCategorisationService.instance;
      final result = service.resolveCategorisation(
        contactPhone: '7972246942',
      );

      expect(result.connectedTo, equals(CallContactType.companyNumber));
      expect(result.colleagueName, equals('Piyush Prakash Jadhav'));
      expect(result.contactDisplayLabel, equals('Company Number • Piyush Prakash Jadhav'));
    });

    test('Resolves personal number when contact is an admin user personal phone', () {
      final service = CallCategorisationService.instance;
      final result = service.resolveCategorisation(
        contactPhone: '9022356214',
      );

      expect(result.connectedTo, equals(CallContactType.personalNumber));
      expect(result.colleagueName, equals('Aachal Muneshwar Patil'));
      expect(result.contactDisplayLabel, equals('Personal Number • Aachal Muneshwar Patil'));
    });

    test('Resolves CRM lead without assigning company or personal tag', () {
      final service = CallCategorisationService.instance;
      final result = service.resolveCategorisation(
        contactPhone: '9999999999', // not an admin user
        leadId: 1042,
        leadName: 'Rajesh Kumar',
      );

      expect(result.connectedTo, equals(CallContactType.lead));
      expect(result.leadName, equals('Rajesh Kumar'));
      expect(result.contactDisplayLabel, equals('Lead: Rajesh Kumar'));
      expect(result.connectedTo.isCompanyNumber, isFalse);
      expect(result.connectedTo.isPersonalNumber, isFalse);
    });

    test('Resolves unknown contact without assigning company or personal tag', () {
      final service = CallCategorisationService.instance;
      final result = service.resolveCategorisation(
        contactPhone: '9888877777', // not an admin user, no lead
      );

      expect(result.connectedTo, equals(CallContactType.unknown));
      expect(result.contactDisplayLabel, equals('Unknown Contact'));
      expect(result.connectedTo.isCompanyNumber, isFalse);
      expect(result.connectedTo.isPersonalNumber, isFalse);
    });
  });
}
