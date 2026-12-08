# LEADLENS ENTERPRISE APP — AGENT GUIDELINES & SPECIFICATIONS

All work on `leadlens_enterprise_app` MUST strictly adhere to the project standards documented in:
1. [Core Development Principles](file:///Users/suyash3/Desktop/Suyash/shoption_Suyash_IC/LeadLens%20Phase%202/leadlens_enterprise_app/docs/CORE_DEVELOPMENT_PRINCIPLES.md)
2. [UI/UX Design System & Rules](file:///Users/suyash3/Desktop/Suyash/shoption_Suyash_IC/LeadLens%20Phase%202/leadlens_enterprise_app/docs/UI_UX_DESIGN_SYSTEM.md)

---

## 1. Quick Reference: Core Principles
- **Target Project:** Flutter application at `/Users/suyash3/Desktop/Suyash/shoption_Suyash_IC/LeadLens Phase 2/leadlens_enterprise_app`.
- **Security:** Zero hardcoded secrets, platform-backed secure storage, strict token/session management, least privilege permissions, no sensitive logging.
- **Reliability:** Comprehensive error handling, bounded retries with exponential backoff, resource disposal (controllers/streams), explicit loading/empty/error/success states.
- **Performance:** Non-blocking UI isolates, lazy loading, pagination, no unnecessary rebuilds or polling.
- **Architecture:** Clean modular architecture separating UI, presentation state, business logic, and centralized API client.
- **State Management:** **Riverpod** (`flutter_riverpod` + `riverpod_annotation` + `riverpod_generator`) with code generation.
  - `@riverpod` annotation on all new providers.
  - `AsyncNotifierProvider` for server-backed async data.
  - `NotifierProvider` for synchronous UI state.
  - `Provider` for stateless dependencies (API client, repositories).
  - Always handle all three `AsyncValue` states: `.loading`, `.error`, `.data` — never only data.
  - `ref.watch` in `build`, `ref.read` in callbacks/event handlers.
  - Override providers in tests via `ProviderScope`/`ProviderContainer`; never mutate shared state.
- **Verification Workflow:** Inspect -> Plan -> Implement -> Validate (`flutter analyze` + tests) -> Review -> Report.

---

## 2. Quick Reference: UI & Design System Tokens
- **Brand Colors:**
  - Primary Brand: `#2F80ED`
  - Hover/Pressed: `#1E6EDB`
  - Brand Soft: `#EAF3FF`
  - Brand Subtle: `#F5F9FF`
- **Dark Theme:**
  - Background: `#0B0F16` | Surface: `#121826` | Elevated: `#182233` | Sidebar: `#0E1522` | Input: `#0F1725`
  - Borders: `#242D3D` (Normal), `#2F2937` (Strong), `#2F80ED` (Focus)
  - Text: `#F8FAFC` (Primary), `#94A3B8` (Secondary), `#64748B` (Tertiary), `#475569` (Disabled)
- **Light Theme:**
  - Background: `#F8FAFC` | Surface: `#FFFFFF` | Elevated: `#F1F5F9` | Input: `#F8FAFC`
  - Borders: `#E2E8F0` (Normal), `#F1F5F9` (Subtle)
  - Text: `#0F172A` (Primary), `#475569` (Secondary), `#64748B` (Tertiary), `#94A3B8` (Disabled)
- **Semantic Colors:**
  - Success: `#22C55E` / `#DCFCE7` (Connected, Answered, Completed)
  - Warning: `#F59E0B` / `#FEF3C7` (Pending, In Progress, Caution)
  - Error: `#EF4444` / `#FEE2E2` (Missed, Failed, Rejected)
  - Info: `#2F80ED` / `#EAF3FF`
  - Chart series: `#2F80ED`, `#10B981`, `#F59E0B`, `#8B5CF6`, `#EC4899`
- **Typography:** `Plus Jakarta Sans`
  - Display (36/44 700), H1 (28/36 700), H2 (20/28 600), H3 (16/24 600), Body Large (16/24 400), Body Medium (14/20 400), Body Medium Emphasis (14/20 500), Caption (12/16 500), Small (11/16 500).
- **8-pt Spacing Grid:** 4, 8, 12, 16, 24, 32, 40, 48, 64 px.
- **Border Radii:** 4px (compact), 8px (inputs/small buttons), 12px (cards/standard buttons), 16px (dialogs/large cards).
- **Icons:** Outline family, stroke consistent, sizes: 16, 20, 24, 32 px.
- **Components:** Never hardcode colors/styles in screens. Centralize in `lib/core/theme/` and `lib/core/widgets/`.

Refer to the full documents linked above for in-depth guidelines.
