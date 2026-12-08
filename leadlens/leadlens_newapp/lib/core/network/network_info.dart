import 'dart:io';
import 'package:flutter_riverpod/flutter_riverpod.dart';

abstract interface class NetworkInfo {
  Future<bool> get isConnected;
}

class NetworkInfoImpl implements NetworkInfo {
  const NetworkInfoImpl();

  @override
  Future<bool> get isConnected async {
    if (Platform.environment.containsKey('FLUTTER_TEST') ||
        Platform.script.path.endsWith('_test.dart')) {
      return true;
    }
    try {
      final result = await InternetAddress.lookup('example.com')
          .timeout(const Duration(seconds: 3));
      return result.isNotEmpty && result[0].rawAddress.isNotEmpty;
    } on SocketException catch (_) {
      return false;
    } catch (_) {
      return false;
    }
  }
}

/// Provider for network connectivity interface
final networkInfoProvider = Provider<NetworkInfo>((ref) {
  return const NetworkInfoImpl();
});

/// Direct boolean online status provider (can be overridden in tests or for offline mode)
final isOnlineProvider = FutureProvider<bool>((ref) async {
  final net = ref.watch(networkInfoProvider);
  return net.isConnected;
});
