import 'package:flutter_test/flutter_test.dart';
import 'package:leadlens_enterprise_app/features/autodialer/domain/services/autodialer_error_handler.dart';

void main() {
  group('AutodialerErrorHandler Tests', () {
    test('TOKEN_EXPIRED and INVALID_TOKEN return RedirectToLoginAction', () {
      final a1 = AutodialerErrorHandler.handle('TOKEN_EXPIRED');
      expect(a1, isA<RedirectToLoginAction>());

      final a2 = AutodialerErrorHandler.handle('invalid_token');
      expect(a2, isA<RedirectToLoginAction>());
    });

    test('PASSWORD_CHANGE_REQUIRED returns RedirectToPasswordChangeAction', () {
      final action = AutodialerErrorHandler.handle('PASSWORD_CHANGE_REQUIRED');
      expect(action, isA<RedirectToPasswordChangeAction>());
    });

    test('SUBSCRIPTION_INACTIVE, FEATURE_NOT_IN_PLAN, AUTODIALING_DISABLED return BlockedStateAction', () {
      final a1 = AutodialerErrorHandler.handle('SUBSCRIPTION_INACTIVE');
      expect(a1, isA<BlockedStateAction>());
      expect((a1 as BlockedStateAction).message, contains("subscription is inactive"));

      final a2 = AutodialerErrorHandler.handle('FEATURE_NOT_IN_PLAN');
      expect(a2, isA<BlockedStateAction>());
      expect((a2 as BlockedStateAction).message, contains("not included in your current subscription plan"));

      final a3 = AutodialerErrorHandler.handle('AUTODIALING_DISABLED');
      expect(a3, isA<BlockedStateAction>());
      expect((a3 as BlockedStateAction).message, contains("currently disabled"));
    });

    test('SESSION_ALREADY_ACTIVE returns RestoreActiveSessionAction', () {
      final action = AutodialerErrorHandler.handle('SESSION_ALREADY_ACTIVE');
      expect(action, isA<RestoreActiveSessionAction>());
    });

    test('REASON_REQUIRED and REASON_INVALID return ShowInlineMessageAction', () {
      final a1 = AutodialerErrorHandler.handle('REASON_REQUIRED');
      expect(a1, isA<ShowInlineMessageAction>());
      expect((a1 as ShowInlineMessageAction).message, contains('reason is required'));

      final a2 = AutodialerErrorHandler.handle('REASON_INVALID');
      expect(a2, isA<ShowInlineMessageAction>());
      expect((a2 as ShowInlineMessageAction).message, contains('reason is invalid'));
    });

    test('PAUSE_LIMIT_REACHED returns BlockedStateAction with clear message', () {
      final action = AutodialerErrorHandler.handle('PAUSE_LIMIT_REACHED');
      expect(action, isA<BlockedStateAction>());
      expect((action as BlockedStateAction).message, contains('maximum pause limit'));
    });

    test('unknown or null code returns GenericErrorAction', () {
      final a1 = AutodialerErrorHandler.handle(null);
      expect(a1, isA<GenericErrorAction>());

      final a2 = AutodialerErrorHandler.handle('SOME_STRANGE_ERROR', defaultMessage: 'Custom error');
      expect(a2, isA<GenericErrorAction>());
      expect((a2 as GenericErrorAction).message, 'Custom error');
    });
  });
}
