/// LeadLens Enterprise — Centralized Spacing Tokens (8-pt grid)
///
/// All spacing values must be sourced from here.
/// Never use arbitrary pixel values directly in layouts.
abstract final class AppSpacing {
  static const double xs = 4;
  static const double sm = 8;
  static const double md = 12;
  static const double base = 16;
  static const double lg = 24;
  static const double xl = 32;
  static const double xl2 = 40;
  static const double xl3 = 48;
  static const double xl4 = 64;
}

/// LeadLens Enterprise — Centralized Border Radius Tokens
///
/// Use the smallest radius that matches the component's design role.
abstract final class AppRadius {
  /// 4px — Compact controls, small indicators
  static const double compact = 4;

  /// 8px — Inputs, small buttons
  static const double sm = 8;

  /// 12px — Cards, standard buttons, common surfaces
  static const double md = 12;

  /// 16px — Large cards, dialogs, bottom sheets
  static const double lg = 16;

  /// 24px — Pill badges, fully rounded tags
  static const double pill = 24;
}
