import 'package:flutter/material.dart';

import 'package:flutter/services.dart';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:flutter_dotenv/flutter_dotenv.dart';

import 'core/config/firebase_config.dart';

import 'core/theme/app_theme.dart';

import 'features/auth/domain/models/auth_state.dart';

import 'features/auth/presentation/providers/auth_providers.dart';

import 'features/auth/presentation/screens/account_deactivated_screen.dart';

import 'features/auth/presentation/screens/login_screen.dart';

import 'features/autodialer/domain/models/campaign.dart';

import 'features/autodialer/domain/models/lead_item.dart';
import 'features/autodialer/domain/models/missed_calls_registry.dart';

import 'features/autodialer/presentation/screens/autodialer_report_screen.dart';

import 'features/autodialer/presentation/screens/autodialer_screen.dart';

import 'features/autodialer/presentation/screens/campaign_leads_screen.dart';

import 'features/autodialer/presentation/screens/dialer_screen.dart';

import 'features/autodialer/presentation/screens/pending_dispositions_screen.dart';

import 'features/autodialer/presentation/screens/readiness_checklist_screen.dart';

import 'features/autodialer/presentation/widgets/lead_preview_dialog.dart';

import 'features/autodialer/domain/state_machine/dialer_state.dart';

import 'features/autodialer/presentation/providers/autodialer_providers.dart';

import 'features/autodialer/presentation/widgets/outcome_bottom_sheet.dart';

import 'features/dashboard/screens/dashboard_screen.dart';

import 'features/maintenance/presentation/widgets/maintenance_guard.dart';

import 'features/profile/presentation/screens/my_profile_screen.dart';

import 'features/splash/screens/splash_screen.dart';

import 'features/tracking/presentation/screens/tracking_screen.dart';
import 'features/tracking/domain/services/call_categorisation_service.dart';
import 'features/profile/domain/services/employee_directory_service.dart';



void main() async {

  WidgetsFlutterBinding.ensureInitialized();



  // Load environment variables from .env

  try {

    await dotenv.load(fileName: '.env');

  } catch (e) {

    debugPrint('No .env file found or failed to load: $e');

  }



  // Initialize Firebase Firestore client safely from environment variables

  await FirebaseConfig.initialize();

  // Initialize Call Categorisation in-memory & persistent cache
  await CallCategorisationService.instance.init();
  await EmployeeDirectoryService.init();



  // Lock orientation to portrait for phone layouts (adjust when tablet support is added)

  await SystemChrome.setPreferredOrientations([

    DeviceOrientation.portraitUp,

    DeviceOrientation.portraitDown,

  ]);



  runApp(

    // ProviderScope is the root Riverpod container.

    // All providers are scoped here.

    const ProviderScope(

      child: LeadLensApp(),

    ),

  );

}



/// Root application widget.

///

/// Configures theme, routing, and app-level settings.

/// Business logic must NOT live here — delegate to features and providers.

class LeadLensApp extends ConsumerStatefulWidget {

  const LeadLensApp({super.key});



  @override

  ConsumerState<LeadLensApp> createState() => _LeadLensAppState();

}



class _LeadLensAppState extends ConsumerState<LeadLensApp> with WidgetsBindingObserver {

  static final GlobalKey<NavigatorState> navigatorKey = GlobalKey<NavigatorState>();

  static const MethodChannel _dialerChannel = MethodChannel('com.example.leadlens_enterprise_app/dialer');

  Route<void>? _activePreviewRoute;



  @override

  void initState() {

    super.initState();

    WidgetsBinding.instance.addObserver(this);

    _setupDialerChannelListener();



    // Global listener: redirect to /deactivated whenever auth state becomes

    // AuthDeactivated, regardless of which screen the user is currently on.

    WidgetsBinding.instance.addPostFrameCallback((_) async {

      _checkPendingDialerEvents();



      ref.listenManual(authControllerProvider, (previous, next) {

        if (next is AuthDeactivated && previous is! AuthDeactivated) {

          navigatorKey.currentState?.pushNamedAndRemoveUntil(

            '/deactivated',

            (_) => false,

            arguments: next.message,

          );

        }

      });

    });

  }



  @override

  void dispose() {

    WidgetsBinding.instance.removeObserver(this);

    super.dispose();

  }



  @override

  void didChangeAppLifecycleState(AppLifecycleState state) {

    if (state == AppLifecycleState.resumed) {

      _checkPendingDialerEvents();

    }

  }



  void _checkPendingDialerEvents() async {

    try {

      final pending = await _dialerChannel.invokeMethod('getPendingLeadPreview');

      if (pending is Map && pending.isNotEmpty) {

        _showIncomingLeadPreview(Map<String, dynamic>.from(pending));

      }

    } catch (e) {

      debugPrint('Error getting pending lead preview: $e');

    }



    try {

      final pendingOutcome = await _dialerChannel.invokeMethod('getPendingCallOutcome');

      if (pendingOutcome is Map && pendingOutcome.isNotEmpty) {

        _showIncomingCallOutcome(Map<String, dynamic>.from(pendingOutcome));

      }

    } catch (e) {

      debugPrint('Error getting pending call outcome: $e');

    }

  }



  void _setupDialerChannelListener() {

    _dialerChannel.setMethodCallHandler((call) async {

      debugPrint('[LeadLensApp] MethodChannel received: ${call.method}');

      switch (call.method) {

        case 'onIncomingLeadPreview':

          final data = call.arguments;

          if (data is Map) {

            _showIncomingLeadPreview(Map<String, dynamic>.from(data));

          }

          break;

        case 'onDismissLeadPreview':

          _dismissIncomingLeadPreview();

          break;

        case 'onIncomingCallOutcome':

          final outcomeData = call.arguments;

          if (outcomeData is Map) {

            _showIncomingCallOutcome(Map<String, dynamic>.from(outcomeData));

          }

          break;

        case 'onIncomingCallMissed':
          final missedData = call.arguments;
          debugPrint('[LeadLensApp] Incoming missed call received on device: $missedData');
          if (missedData is Map) {
            final phone = missedData['phone_number']?.toString();
            if (phone != null && phone.trim().isNotEmpty) {
              MissedCallsRegistry.instance.recordMissedCall(phone.trim());
            }
          }
          break;

      }

    });

  }



  void _showIncomingLeadPreview(Map<String, dynamic> data) {

    debugPrint('[_showIncomingLeadPreview] showing preview: $data');

    final navState = navigatorKey.currentState;

    if (navState == null) {

      debugPrint('[_showIncomingLeadPreview] navState is null, posting frame callback');

      WidgetsBinding.instance.addPostFrameCallback((_) {

        _showIncomingLeadPreview(data);

      });

      return;

    }



    if (_activePreviewRoute != null && _activePreviewRoute!.isActive) {

      _dismissIncomingLeadPreview();

    }



    var rawName = data['lead_name']?.toString().trim() ?? '';

    rawName = rawName.replaceAll('_', ' ').trim();

    final leadName = (rawName.isEmpty || rawName.toLowerCase() == 'null') ? 'Upcoming Lead' : rawName;

    final leadPhone = data['lead_phone']?.toString() ?? '';

    final leadCity = data['lead_city']?.toString();

    final leadNotes = data['lead_notes']?.toString();

    final leadAttempt = data['lead_attempt'] is int

        ? data['lead_attempt'] as int

        : (int.tryParse(data['lead_attempt']?.toString() ?? '0') ?? 0);

    final countdownSeconds = data['countdown_seconds'] is int

        ? data['countdown_seconds'] as int

        : (int.tryParse(data['countdown_seconds']?.toString() ?? '30') ?? 30);

    final campaignId = data['campaign_id']?.toString();



    final lead = LeadItem(

      id: 0,

      firstName: leadName,

      phone: leadPhone,

      city: (leadCity != null && leadCity.isNotEmpty) ? leadCity : null,

      notes: (leadNotes != null && leadNotes.isNotEmpty) ? leadNotes : null,

      attemptCount: leadAttempt,

      status: 'assigned',

      campaignName: (campaignId != null && campaignId.isNotEmpty) ? 'Campaign #$campaignId' : null,

    );



    final route = DialogRoute<void>(

      context: navState.context,

      barrierDismissible: false,

      builder: (ctx) => LeadPreviewDialog(

        initialLead: lead,

        initialCountdownSeconds: countdownSeconds,

        isStateManaged: false,

        onCallNow: () {

          _dismissIncomingLeadPreview();

          _dialerChannel.invokeMethod('triggerExtensionManualCall');

        },

        onPause: () {

          _dismissIncomingLeadPreview();

          _dialerChannel.invokeMethod('pauseExtensionSession');

        },

        onDismiss: () {

          _dismissIncomingLeadPreview();

        },

      ),

    );

    _activePreviewRoute = route;

    navState.push(route).then((_) {

      if (_activePreviewRoute == route) {

        _activePreviewRoute = null;

      }

    });

  }



  void _showIncomingCallOutcome(Map<String, dynamic> data) {

    debugPrint('[_showIncomingCallOutcome] showing call outcome: $data');

    _dismissIncomingLeadPreview();

    final navState = navigatorKey.currentState;

    if (navState == null) {

      WidgetsBinding.instance.addPostFrameCallback((_) {

        _showIncomingCallOutcome(data);

      });

      return;

    }



    final leadId = data['lead_id'] is int

        ? data['lead_id'] as int

        : (int.tryParse(data['lead_id']?.toString() ?? '0') ?? 0);

    var rawName = data['lead_name']?.toString().trim() ?? '';

    rawName = rawName.replaceAll('_', ' ').trim();

    final leadName = (rawName.isEmpty || rawName.toLowerCase() == 'null') ? 'Lead #$leadId' : rawName;

    final leadPhone = data['lead_phone']?.toString() ?? '';

    final leadCity = data['lead_city']?.toString();

    final durationSeconds = data['duration_seconds'] is int

        ? data['duration_seconds'] as int

        : (int.tryParse(data['duration_seconds']?.toString() ?? '0') ?? 0);



    final lead = LeadItem(

      id: leadId,

      firstName: leadName,

      phone: leadPhone,

      city: leadCity,

      status: 'called',

      campaignId: int.tryParse(data['campaign_id']?.toString() ?? ''),

    );



    showModalBottomSheet(

      context: navState.context,

      isScrollControlled: true,

      backgroundColor: Colors.transparent,

      isDismissible: true,

      enableDrag: true,

      builder: (ctx) => OutcomeBottomSheet(

        lead: lead,

        callResult: CallAttemptResult(

          durationSeconds: durationSeconds,

        ),

        gapSecondsRemaining: 0,

        onSubmit: ({

          required category,

          disposition,

          notes,

          callbackRequestedAt,

          subReason,

        }) async {

          if (leadId > 0 && disposition != null) {

            try {

              final ds = ref.read(autodialerRemoteDataSourceProvider);

              await ds.submitCallDisposition(

                callLogId: leadId,

                disposition: disposition,

                notes: notes,

                callbackRequestedAt: callbackRequestedAt,

              );

            } catch (e) {

              debugPrint('Error saving disposition: $e');

            }

          }

        },

      ),

    );

  }



  void _dismissIncomingLeadPreview() {

    if (_activePreviewRoute != null && _activePreviewRoute!.isActive) {

      final routeToRemove = _activePreviewRoute;

      _activePreviewRoute = null;

      final nav = navigatorKey.currentState;

      if (nav != null) {

        nav.removeRoute(routeToRemove!);

      }

    }

  }

  @override

  Widget build(BuildContext context) {

    return MaterialApp(

      navigatorKey: navigatorKey,

      title: 'LeadLens Enterprise',

      debugShowCheckedModeBanner: false,



      // Themes — start with dark; light will be toggled via a ThemeMode provider later

      theme: AppTheme.light,

      darkTheme: AppTheme.dark,

      themeMode: ThemeMode.dark,



      // Global application wrapper enforcing maintenance mode across all routes

      builder: (context, child) =>

          MaintenanceGuard(child: child ?? const SizedBox.shrink()),



      // Initial route

      initialRoute: '/',



      // Named routes

      routes: {

        '/': (_) => const SplashScreen(),

        '/login': (_) => const LoginScreen(),

        '/dashboard': (_) => const DashboardScreen(),

        '/tracking': (_) => const TrackingScreen(),

        '/autodialer': (_) => const AutodialerScreen(),

        '/autodialer/pending': (_) => const PendingDispositionsScreen(),

        '/autodialer/report': (_) => const AutodialerReportScreen(),

        '/profile': (_) => const MyProfileScreen(),

        '/deactivated': (ctx) {

          final message = ModalRoute.of(ctx)?.settings.arguments as String?;

          return AccountDeactivatedScreen(

            message: message ?? 'Your account has been deactivated. Please contact your organization Super Admin for assistance.',

          );

        },

      },

      onGenerateRoute: (settings) {

        if (settings.name == '/autodialer/leads' && settings.arguments is Campaign) {

          final campaign = settings.arguments as Campaign;

          return MaterialPageRoute(

            builder: (_) => CampaignLeadsScreen(campaign: campaign),

            settings: settings,

          );

        }

        if (settings.name == '/autodialer/readiness' && settings.arguments is Campaign) {

          final campaign = settings.arguments as Campaign;

          return MaterialPageRoute(

            builder: (_) => ReadinessChecklistScreen(campaign: campaign),

            settings: settings,

          );

        }

        if (settings.name == '/autodialer/dialer' && settings.arguments is Campaign) {

          final campaign = settings.arguments as Campaign;

          return MaterialPageRoute(

            builder: (_) => DialerScreen(campaign: campaign),

            settings: settings,

          );

        }

        return null;

      },

    );

  }

}
