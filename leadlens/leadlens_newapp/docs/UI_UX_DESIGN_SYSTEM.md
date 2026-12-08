# LeadLens Enterprise — UI/UX Design System & Development Rules

You are developing LeadLens Enterprise, a professional enterprise application for call tracking, employee management, lead management, workforce management, call analytics, and business intelligence.

The existing Flutter project is: `leadlens_enterprise_app`

The provided LeadLens Figma designs and reference screenshots are the source of truth for visual design.

---

## 1. Core Design Philosophy

1. Consistency over creativity.
2. Clarity over decoration.
3. Information hierarchy over visual complexity.
4. Reusability over duplicated UI implementations.
5. Professional enterprise aesthetics over unnecessary animations.
6. Data readability over decorative charts and colors.
7. Accessibility over visual compromises.
8. Responsive layouts over fixed-size assumptions.

Every screen must follow the established LeadLens design system. Do not invent a new visual style for individual screens. Do not introduce arbitrary colors, font families, spacing values, border radii, shadows, or component styles.

---

## 2. Brand Identity

- **Product Name:** LeadLens Enterprise
- **Visual Identity:** Professional, Modern, Data-driven, Minimal, Enterprise-grade, Trustworthy
- **Primary Brand Color:** `#2F80ED`
- **Primary Hover/Pressed Color:** `#1E6EDB`
- **Primary Soft Background:** `#EAF3FF`
- **Primary Subtle Background:** `#F5F9FF`

The primary blue must be used consistently for:
- Primary actions
- Active navigation
- Selected controls
- Focus indicators
- Links
- Information states
- Important interactive elements

Reserve green, amber, and red for semantic states and data visualization.

---

## 3. Color System

Use centralized semantic color tokens. Never scatter raw hexadecimal color values throughout widgets.

### Dark Theme
- **Application background:** `#0B0F16`
- **Surface:** `#121826`
- **Elevated surface:** `#182233`
- **Sidebar:** `#0E1522`
- **Input background:** `#0F1725`
- **Border:** `#242D3D`
- **Strong border:** `#2F2937`
- **Focus border:** `#2F80ED`
- **Brand primary:** `#2F80ED`
- **Brand hover:** `#1E6EDB`
- **Brand soft:** `#EAF3FF`
- **Success:** `#22C55E`
- **Success soft:** `#DCFCE7`
- **Warning:** `#F59E0B`
- **Warning soft:** `#FEF3C7`
- **Error:** `#EF4444`
- **Error soft:** `#FEE2E2`
- **Information:** `#2F80ED`
- **Information soft:** `#EAF3FF`
- **Primary text:** `#F8FAFC`
- **Secondary text:** `#94A3B8`
- **Tertiary text:** `#64748B`
- **Disabled text:** `#475569`

*Note: If an exact token differs in the official Figma file, the Figma value takes precedence.*

### Light Theme
- **Application background:** `#F8FAFC`
- **Card/surface:** `#FFFFFF`
- **Elevated surface:** `#F1F5F9`
- **Input background:** `#F8FAFC`
- **Primary text:** `#0F172A`
- **Secondary text:** `#475569`
- **Tertiary text:** `#64748B`
- **Disabled text:** `#94A3B8`
- **Border:** `#E2E8F0`
- **Subtle border:** `#F1F5F9`
- **Brand primary:** `#2F80ED`
- **Brand hover:** `#1E6EDB`
- **Brand soft:** `#EAF3FF`

Semantic colors remain consistent across both themes.

---

## 4. Color Usage Rules

- **Primary blue:** Primary actions, active states, links, focus.
- **Green:** Connected, answered, successful, completed, healthy.
- **Amber:** Pending, in progress, caution, warning.
- **Red:** Missed, failed, rejected, destructive, error states.
- **Purple:** Secondary chart series or explicitly defined categories.
- **Neutral:** Structural UI, supporting information, text.

**Never communicate status through color alone.** Combine status colors with text labels, icons, or visual cues.

---

## 5. Typography

- **Primary Typeface:** `Plus Jakarta Sans`

### Typography Scale
- **Display:** 36px, weight 700, line height 44px
- **H1:** 28px, weight 700, line height 36px
- **H2:** 20px, weight 600, line height 28px
- **H3:** 16px, weight 600, line height 24px
- **Body Large:** 16px, weight 400, line height 24px
- **Body Medium:** 14px, weight 400, line height 20px
- **Body Medium Emphasis:** 14px, weight 500, line height 20px
- **Caption:** 12px, weight 500, line height 16px
- **Small:** 11px, weight 500, line height 16px

Use tabular figures for metrics. Prevent clipping at large accessibility text sizes.

---

## 6. Spacing System (8-Point Grid)

Allowed base spacing values:
- `4px`: Tiny icon-to-label spacing or fine adjustments.
- `8px`: Related inline elements.
- `12px`: Compact component spacing.
- `16px`: Standard component padding and related elements.
- `24px`: Section spacing and card padding.
- `32px`: Major content group separation.
- `40px` / `48px`: Large layout separation.
- `64px`: Major page-level spacing.

---

## 7. Border Radius and Elevation

- `4px`: Compact controls and small indicators.
- `8px`: Inputs, small buttons, compact elements.
- `12px`: Cards, standard buttons, common surfaces.
- `16px`: Large cards, dialogs, prominent containers.

In dark mode, prefer subtle borders and surface differentiation over heavy drop shadows.

---

## 8. Application Layout & Shell

- **Page Header:** Prominent page title, optional description, relevant actions, filters.
- **Global Filters:** Date ranges, employee filters, lead filters, calling-team filters, status filters, search. Group related filters.
- **Navigation:** Clear active vs inactive states with brand blue / active backgrounds. Mobile layouts must use appropriate drawers or bottom navigation instead of directly squeezing a desktop sidebar.

---

## 9. Cards and KPI Components

- **Standard Cards:** Theme-aware surface, consistent border, standard padding, standardized header typography.
- **KPI Cards:** Metric label, primary value (most prominent), supporting label, optional icon/trend. No arbitrary gradients or decorative illustrations.

---

## 10. Buttons and Interactive Controls

- **Variants:** Primary, Secondary, Text, Destructive, Disabled.
- Consistent height, padding, typography, touch targets, focus states, and loading states during async actions. Prevent duplicate submissions.

---

## 11. Input Fields and Forms

- Theme-aware background and borders.
- Focused state: Brand border indicator (`#2F80ED`).
- Error state: Semantic error color with helper message.
- Labels distinct from placeholders. Proper keyboard types, autofill hints, and keyboard-avoidance.

---

## 12. Tables and Data-Dense Screens

- Scannability, subtle row separators, consistent column headers, numeric alignment, status pills.
- Responsive mobile adaptation (structured list cards, prioritized columns) rather than squeezing a desktop table.

---

## 13. Charts and Analytics

- **Series Palette:**
  - Primary: `#2F80ED`
  - Secondary: `#10B981`
  - Warning: `#F59E0B`
  - Purple: `#8B5CF6`
  - Pink: `#EC4899`
- Provide legends, axes, tooltips; maintain contrast; never fabricate data without explicit mock designation.

---

## 14. Iconography

- Simple outline icon family with consistent stroke weight.
- Sizes: `16px`, `20px`, `24px`, `32px`. No emojis as UI icons.

---

## 15. Status Pills and Tags

- Standardized badges for:
  - Operational: Connected, Answered, Pending, In Progress, Missed, Failed.
  - Roles: Admin, Leader, Warrior, Viewer.
- Stable, consistent semantic and category colors.

---

## 16. Responsiveness & Accessibility

- Responsive across phones, tablets, landscape, safe areas.
- Support WCAG contrast, screen readers, semantic labels, touch target sizes, text scaling, and reduced motion.

---

## 17. Component Architecture (lib/core)

- `lib/core/theme/`:
  - `app_colors.dart`
  - `app_typography.dart`
  - `app_spacing.dart`
  - `app_radius.dart`
  - `app_theme.dart`
- `lib/core/widgets/`:
  - `app_button.dart`
  - `app_card.dart`
  - `app_kpi_card.dart`
  - `app_input.dart`
  - `app_badge.dart`
  - `app_loading.dart`
  - `app_empty_state.dart`
  - `app_error_state.dart`

---

## 18. Mandatory Implementation Workflow

1. **Inspect:** Examine existing tokens, components, and Figma source.
2. **Plan:** Smallest coherent implementation, states, responsive behavior.
3. **Implement:** Central tokens, reusable components, loading/empty/error states.
4. **Validate:** `flutter analyze`, tests, responsive check, accessibility review.
