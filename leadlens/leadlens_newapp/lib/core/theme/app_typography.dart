import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// LeadLens Enterprise — Centralized Typography Tokens
///
/// Typeface: Plus Jakarta Sans (via google_fonts).
/// All TextStyle constants are defined here.
/// Reference `AppTypography.token` instead of inline TextStyle calls.
abstract final class AppTypography {
  // Internal helper — single font-family call
  static TextStyle _base({
    required double fontSize,
    required FontWeight fontWeight,
    required double height,
    Color? color,
  }) =>
      GoogleFonts.plusJakartaSans(
        fontSize: fontSize,
        fontWeight: fontWeight,
        height: height / fontSize, // Flutter uses line-height-ratio
        color: color,
      );

  // ─── Scale ────────────────────────────────────────────────────────────────

  /// 36 / 44  — Bold 700
  static TextStyle display({Color? color}) => _base(
        fontSize: 36,
        fontWeight: FontWeight.w700,
        height: 44,
        color: color,
      );

  /// 28 / 36  — Bold 700
  static TextStyle h1({Color? color}) => _base(
        fontSize: 28,
        fontWeight: FontWeight.w700,
        height: 36,
        color: color,
      );

  /// 20 / 28  — SemiBold 600
  static TextStyle h2({Color? color}) => _base(
        fontSize: 20,
        fontWeight: FontWeight.w600,
        height: 28,
        color: color,
      );

  /// 16 / 24  — SemiBold 600
  static TextStyle h3({Color? color}) => _base(
        fontSize: 16,
        fontWeight: FontWeight.w600,
        height: 24,
        color: color,
      );

  /// 16 / 24  — Regular 400
  static TextStyle bodyLarge({Color? color}) => _base(
        fontSize: 16,
        fontWeight: FontWeight.w400,
        height: 24,
        color: color,
      );

  /// 14 / 20  — Regular 400
  static TextStyle bodyMedium({Color? color}) => _base(
        fontSize: 14,
        fontWeight: FontWeight.w400,
        height: 20,
        color: color,
      );

  /// 14 / 20  — Medium 500
  static TextStyle bodyMediumEmphasis({Color? color}) => _base(
        fontSize: 14,
        fontWeight: FontWeight.w500,
        height: 20,
        color: color,
      );

  /// 12 / 16  — Regular 400
  static TextStyle bodySmall({Color? color}) => _base(
        fontSize: 12,
        fontWeight: FontWeight.w400,
        height: 16,
        color: color,
      );

  /// 12 / 16  — Medium 500
  static TextStyle caption({Color? color}) => _base(
        fontSize: 12,
        fontWeight: FontWeight.w500,
        height: 16,
        color: color,
      );

  /// 11 / 16  — Medium 500
  static TextStyle small({Color? color}) => _base(
        fontSize: 11,
        fontWeight: FontWeight.w500,
        height: 16,
        color: color,
      );
}
