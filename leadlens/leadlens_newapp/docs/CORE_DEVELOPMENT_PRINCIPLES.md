# LeadLens Enterprise App — Core Development Principles

We are developing `leadlens_enterprise_app`, an enterprise-grade Flutter application.
All development must take place within this project.

## 1. Core Engineering Objective

Our goal is to build an application that is highly secure, reliable, performant, scalable, and maintainable.

Every implementation decision must prioritize:

1. **Security:** Protect user data, credentials, API communication, and sensitive business information.
2. **Reliability:** Ensure predictable behavior, robust error handling, and graceful recovery from failures.
3. **Performance:** Minimize application startup time, UI rendering delays, memory consumption, and unnecessary network requests.
4. **Maintainability:** Write clean, modular, readable, and reusable code.
5. **Scalability:** Design the application to support future features, increased usage, and additional enterprise integrations.
6. **User Experience:** Provide a responsive, intuitive, and consistent experience across supported devices.

Security, reliability, and performance must be considered throughout development rather than added as an afterthought.

## 2. Mandatory Security Rules

- Never hardcode API keys, passwords, access tokens, private keys, or other secrets in the source code.
- Never commit secrets, signing credentials, or sensitive configuration files to version control.
- Store sensitive data using appropriate platform-backed secure storage.
- Use HTTPS for all production API communication.
- Validate inputs on both the client and server. Never rely on client-side validation as the sole security control.
- Implement secure authentication, authorization, and session management according to the backend's supported mechanisms.
- Handle access tokens, refresh tokens, and logout flows securely.
- Follow the principle of least privilege when requesting Android or iOS permissions.
- Request sensitive permissions only when required for a clearly defined feature.
- Do not expose sensitive information through application logs, crash reports, analytics, or error messages.
- Protect sensitive local data and prevent accidental leakage through backups, temporary files, or cached responses.
- Treat all API responses and externally supplied data as untrusted input.
- Use secure defaults and avoid disabling certificate validation or other platform security protections.
- Keep dependencies updated and evaluate their security, maintenance status, and necessity before adding them.
- Never implement security-sensitive behavior solely through client-side restrictions.

For every security-sensitive feature, identify relevant threats and implement appropriate mitigations.

## 3. Reliability and Error Handling

- Avoid application crashes, unhandled exceptions, and unexpected state transitions.
- Handle network failures, request timeouts, invalid responses, expired sessions, and server errors gracefully.
- Provide clear loading, success, empty, and failure states wherever appropriate.
- Prevent duplicate submissions and unintended repeated operations.
- Implement retry mechanisms only where appropriate, using timeouts, bounded retries, and exponential backoff where beneficial.
- Ensure retries do not duplicate non-idempotent operations.
- Handle application lifecycle changes, interrupted requests, and temporary network disconnections correctly.
- Dispose of controllers, streams, timers, subscriptions, and other resources when they are no longer needed.
- Avoid memory leaks and uncontrolled background processing.
- Preserve user-entered information when recovering from recoverable failures, where appropriate.
- Make critical operations observable through appropriate, privacy-conscious logging.

Never silently ignore exceptions or return fabricated success responses when an operation fails.

## 4. Performance Requirements

- Keep the user interface responsive during network requests and computationally intensive operations.
- Avoid blocking the main UI isolate with expensive computations.
- Use isolates or background processing when justified by profiling and workload requirements.
- Minimize unnecessary widget rebuilds and expensive rendering operations.
- Use lazy loading, pagination, caching, and request deduplication where appropriate.
- Optimize image loading, asset sizes, and network payloads.
- Avoid unnecessary API calls, polling, and repeated database operations.
- Manage memory, application lifecycle behavior, and background tasks carefully.
- Choose dependencies and architectural patterns based on measurable benefits rather than complexity.
- Profile performance on representative physical devices before optimizing.
- Establish performance budgets for critical user journeys and investigate regressions.

Do not sacrifice security or correctness for small performance improvements.

## 5. Flutter Architecture and Code Quality

- Follow a consistent, modular application architecture.
- Separate UI, presentation state, business logic, data access, and API communication.
- Keep widgets focused on rendering and user interaction rather than embedding complex business logic.
- Use clear naming conventions and maintain a consistent folder structure.
- Create reusable components when doing so improves consistency and maintainability.
- Centralize API configuration, error handling, authentication handling, and other shared infrastructure.
- Use dependency injection or an equivalent explicit dependency-management approach where appropriate.
- Define clear models and validate data received from external systems.
- Avoid unnecessary global state, duplicated logic, tightly coupled components, and oversized classes.
- Follow Dart and Flutter best practices.
- Add comments for non-obvious logic, security-sensitive decisions, and important architectural constraints.
- Avoid unnecessary abstractions and premature optimization.

Before introducing a networking package, database, or other dependency, inspect the existing project and determine whether an existing solution already meets the requirement.

### State Management Decision

**Chosen Library:** [Riverpod](https://riverpod.dev/) (`flutter_riverpod` + `riverpod_annotation` + `riverpod_generator`)

**Rationale:**
- Compile-safe: providers are statically verified, eliminating runtime ProviderNotFound errors.
- Testable by default: providers can be fully overridden in unit and widget tests without app-level setup.
- No BuildContext dependency for reading providers — business logic remains cleanly decoupled from the widget tree.
- Excellent support for async data (AsyncValue covers loading/error/data states uniformly).
- Code generation (`riverpod_generator`) keeps boilerplate minimal and consistent.

**Rules for Riverpod usage:**
- Use `@riverpod` annotations (code-gen) for all new providers.
- Use `AsyncNotifierProvider` for server-backed data that requires loading/error/refresh states.
- Use `NotifierProvider` for synchronous UI state (filters, selections, form state).
- Use `Provider` for stateless dependencies (e.g., repository instances, API clients).
- Never put business logic or API calls directly in widget `build` methods.
- Always handle `AsyncValue.loading`, `AsyncValue.error`, and `AsyncValue.data` explicitly — never only the data case.
- Scope providers appropriately; prefer `ref.watch` in widgets and `ref.read` in callbacks/event handlers.
- Override providers in tests using `ProviderContainer` or `ProviderScope` overrides — never mock by modifying shared state.
- Keep providers in feature-scoped files (e.g., `features/auth/providers/auth_provider.dart`).

## 6. API and Data Management

- Use a centralized API client rather than creating independent networking logic throughout the application.
- Configure connection and request timeouts appropriately.
- Handle HTTP status codes, malformed responses, and network exceptions consistently.
- Never assume that a successful HTTP response guarantees valid business data.
- Keep environment-specific configuration separate for development, staging, and production.
- Avoid logging request headers, authentication tokens, sensitive payloads, or personal information.
- Ensure that sensitive business operations are authorized and validated by the backend.
- Implement pagination, caching, and synchronization carefully when required.
- Use idempotency mechanisms for critical operations when supported by the backend.
- Ensure that the UI accurately reflects server-confirmed operation results.

The Flutter application must not be treated as a trusted environment for enforcing business-critical security rules.

## 7. Testing and Quality Assurance

Every meaningful feature must include appropriate testing.

- **Unit tests:** Validate business logic, utility functions, and data transformations.
- **Widget tests:** Validate UI behavior, rendering states, and user interactions.
- **Integration tests:** Validate important end-to-end application workflows.
- **Negative tests:** Verify behavior under invalid inputs, network failures, expired sessions, and unexpected API responses.
- **Security testing:** Check sensitive-data handling, authentication flows, authorization assumptions, and permission usage.
- **Regression testing:** Ensure that new changes do not break existing functionality.

Before considering a feature complete:
1. Run the relevant automated tests.
2. Run Dart static analysis (`flutter analyze`).
3. Resolve newly introduced errors and warnings where practical.
4. Verify loading, success, empty, and error states.
5. Test relevant edge cases.
6. Check for unnecessary permissions, exposed secrets, and sensitive logging.
7. Confirm that existing functionality remains intact.

Never claim that a feature or test has passed unless it has actually been verified.

## 8. Development Workflow and Change Management

Follow this workflow for every feature or significant change:

- **Step 1 — Inspect:** Understand the existing implementation, project structure, dependencies, and conventions.
- **Step 2 — Plan:** Identify the required changes, affected components, API dependencies, security implications, and potential risks.
- **Step 3 — Implement:** Make the smallest coherent set of changes that solves the problem.
- **Step 4 — Validate:** Run relevant tests, static analysis, and build checks.
- **Step 5 — Review:** Check for security issues, regressions, duplicated logic, performance problems, and unnecessary dependencies.
- **Step 6 — Report:** Summarize the implementation, files changed, validation performed, outstanding issues, and any required follow-up.

Additional rules:
- Do not rewrite working modules without a clear technical reason.
- Do not remove existing functionality without explicit authorization.
- Do not modify unrelated files.
- Do not introduce breaking changes without identifying their impact.
- Do not upgrade major dependencies or change the project's fundamental architecture without evaluating the consequences.
- Never overwrite local configuration or existing work blindly.
- If requirements are ambiguous and the decision could materially affect security, data integrity, or architecture, clarify the requirement before proceeding.

## 9. Production Readiness

Treat every feature as part of a production-oriented enterprise application.

Before release, evaluate:
- Authentication and authorization.
- Secure storage and network communication.
- Dependency vulnerabilities.
- Crash handling and recovery.
- Memory and performance behavior.
- Permission usage.
- Logging and privacy.
- Application lifecycle management.
- Build configuration and release signing.
- Automated test coverage.
- Compatibility with supported Android and iOS versions.
- Monitoring and diagnostics appropriate to the application's privacy requirements.

Do not describe the application as completely secure or guarantee that it will never fail. Instead, continuously identify, mitigate, and test against realistic risks.

## 10. Rules for AI-Assisted Development

When generating or modifying code:
- Inspect the relevant existing files before proposing changes.
- Follow the project's current conventions unless there is a justified reason to change them.
- Prefer complete, working, maintainable implementations over disconnected code snippets.
- Never invent API endpoints, request fields, database schemas, or backend capabilities.
- If a backend contract is missing, identify the dependency and request clarification or document the assumption.
- Never remove validation, authentication, exception handling, or security checks merely to make code work.
- Explain important architectural decisions briefly.
- Identify any security-sensitive assumptions explicitly.
- Report incomplete implementations and known limitations honestly.
- Do not claim that code was executed, tested, or verified when it was not.

## Final Principle

**Build LeadLens Enterprise as a security-first, reliability-focused, performance-conscious application.**
