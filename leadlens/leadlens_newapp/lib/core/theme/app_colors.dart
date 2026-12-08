import 'package:flutter/material.dart';

/// LeadLens Enterprise — Centralized Color Tokens
///
/// All colors are defined here as constants.
/// Never use raw hex values in widgets or screens.
/// Always reference `AppColors.token`.
abstract final class AppColors {
  // ─── Brand ────────────────────────────────────────────────────────────────
  static const Color brandPrimary = Color(0xFF2F80ED);
  static const Color brandHover = Color(0xFF1E6EDB);
  static const Color brandSoft = Color(0xFFEAF3FF);
  static const Color brandSubtle = Color(0xFFF5F9FF);

  // ─── Semantic — Success ───────────────────────────────────────────────────
  static const Color success = Color(0xFF22C55E);
  static const Color successSoft = Color(0xFFDCFCE7);

  // ─── Semantic — Warning ───────────────────────────────────────────────────
  static const Color warning = Color(0xFFF59E0B);
  static const Color warningSoft = Color(0xFFFEF3C7);

  // ─── Semantic — Error ─────────────────────────────────────────────────────
  static const Color error = Color(0xFFEF4444);
  static const Color errorSoft = Color(0xFFFEE2E2);

  // ─── Semantic — Info ──────────────────────────────────────────────────────
  static const Color info = Color(0xFF2F80ED);
  static const Color infoSoft = Color(0xFFEAF3FF);

  // ─── Chart Series ─────────────────────────────────────────────────────────
  static const Color chartPrimary = Color(0xFF2F80ED);
  static const Color chartSecondary = Color(0xFF10B981);
  static const Color chartWarning = Color(0xFFF59E0B);
  static const Color chartPurple = Color(0xFF8B5CF6);
  static const Color chartPink = Color(0xFFEC4899);

  // ─── Dark Theme ───────────────────────────────────────────────────────────
  static const Color darkBackground = Color(0xFF0B0F16);
  static const Color darkSurface = Color(0xFF121826);
  static const Color darkElevatedSurface = Color(0xFF182233);
  static const Color darkSidebar = Color(0xFF0E1522);
  static const Color darkInputBackground = Color(0xFF0F1725);
  static const Color darkBorder = Color(0xFF242D3D);
  static const Color darkStrongBorder = Color(0xFF2F2937);
  static const Color darkFocusBorder = Color(0xFF2F80ED);

  // Dark text
  static const Color darkTextPrimary = Color(0xFFF8FAFC);
  static const Color darkTextSecondary = Color(0xFF94A3B8);
  static const Color darkTextTertiary = Color(0xFF64748B);
  static const Color darkTextDisabled = Color(0xFF475569);

  // ─── Light Theme ──────────────────────────────────────────────────────────
  static const Color lightBackground = Color(0xFFF8FAFC);
  static const Color lightSurface = Color(0xFFFFFFFF);
  static const Color lightElevatedSurface = Color(0xFFF1F5F9);
  static const Color lightInputBackground = Color(0xFFF8FAFC);
  static const Color lightBorder = Color(0xFFE2E8F0);
  static const Color lightSubtleBorder = Color(0xFFF1F5F9);

  // Light text
  static const Color lightTextPrimary = Color(0xFF0F172A);
  static const Color lightTextSecondary = Color(0xFF475569);
  static const Color lightTextTertiary = Color(0xFF64748B);
  static const Color lightTextDisabled = Color(0xFF94A3B8);

  // ─── Logo / Brand identity colors ────────────────────────────────────────
  /// LeadLens logo aperture green
  static const Color logoGreen = Color(0xFF22C55E);

  /// LeadLens logo bracket blue
  static const Color logoBlue = Color(0xFF2F80ED);
}
