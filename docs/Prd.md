# Product Requirements Document - Reusable Template

Status: TEMPLATE - replace placeholders and agree on requirements before delivery.

## Document information

- Product: [PRODUCT_NAME]
- Product owner: [OWNER]
- Contributors and reviewers: [ROLES_OR_NAMES]
- Version and date: [VERSION_AND_DATE]
- Decision status: [DRAFT_REVIEWED_OR_APPROVED]
- Target release: [RELEASE_OR_DATE_IF_AGREED]

## Problem and users

Describe [USER_PROBLEM], how users handle it today, and the evidence that it
matters. Identify [PRIMARY_USERS], their context, constraints, and accessibility
needs. Distinguish validated findings from assumptions needing research.

## Desired outcome

Explain the user benefit and the smallest useful outcome. Define measurable
success without inventing targets or assuming existing capabilities.

| Metric | Definition | Baseline | Target | Measurement and owner |
| --- | --- | --- | --- | --- |
| [METRIC] | [WHAT_COUNTS] | [KNOWN_VALUE_OR_UNKNOWN] | [AGREED_TARGET] | [METHOD_OWNER] |

## Scope

- In scope for this release: [FEATURES_AND_SUPPORTED_USERS]
- Out of scope: [EXPLICIT_EXCLUSIONS]
- Assumptions: [ASSUMPTIONS_TO_VALIDATE]
- Constraints: [TIME_COST_PLATFORM_DATA_OR_POLICY_CONSTRAINTS]

## User journeys

For each primary journey, document:

1. User goal and preconditions.
2. Entry point and user action.
3. Expected system behavior and visible feedback.
4. Success outcome.
5. Empty, loading, validation, failure, retry, cancellation, and recovery states
   where applicable.

Journey template: As [USER], I want [ACTION], so that [BENEFIT].

## Functional requirements

Replace the rows below with concrete, testable requirements. Priorities and owners
must be agreed by the team rather than assumed.

| ID | Requirement | Priority | Acceptance evidence | Owner |
| --- | --- | --- | --- | --- |
| FR-01 | [CORE_USER_ACTION_AND_EXPECTED_RESULT] | [PRIORITY] | [OBSERVABLE_CHECK] | [OWNER] |
| FR-02 | [INPUT_VALIDATION_AND_USER_FEEDBACK] | [PRIORITY] | [INVALID_INPUT_CHECK] | [OWNER] |
| FR-03 | [FAILURE_AND_RECOVERY_BEHAVIOR] | [PRIORITY] | [FAILURE_RETRY_CHECK] | [OWNER] |

## Nonfunctional requirements

Set justified targets and verification methods for applicable areas:

- Performance: [LATENCY_LOAD_AND_MEASUREMENT]
- Reliability: [AVAILABILITY_RECOVERY_AND_FAILURE_EXPECTATIONS]
- Accessibility and usability: [SUPPORTED_INTERACTIONS_AND_REVIEW_METHOD]
- Compatibility: [BROWSERS_DEVICES_AND_ENVIRONMENTS]
- Security and privacy: [DATA_ACCESS_RETENTION_AND_REQUIRED_CONTROLS]
- Maintainability and operations: [DOCUMENTATION_OBSERVABILITY_AND_SUPPORT]
- AI quality, if applicable: [BEHAVIOR_CRITERIA_EVALUATION_SET_AND_LIMITATIONS]

Do not include an AI model, database, account system, or hosting requirement unless
the product needs it and the team has accepted that scope.

## Interfaces and dependencies

Record external services, shared API contracts, configuration, data sources,
dependency owners, and availability assumptions. Provide examples or schemas
needed for independent development. Specify how teams test when a dependency is
unavailable and how mock behavior is distinguished from live behavior.

## Delivery and acceptance

| Milestone | Deliverable | Exit criteria | Owner | Target |
| --- | --- | --- | --- | --- |
| [MILESTONE] | [REVIEWABLE_RESULT] | [TESTABLE_CRITERIA] | [OWNER] | [AGREED_DATE] |

Release readiness includes verified acceptance criteria, appropriate integration
checks, documented setup, known limitations, and agreed operational ownership.
Define rollout and rollback steps where deployment is part of the release.

## Risks and open questions

| Item | Impact | Decision or mitigation needed | Owner | Status |
| --- | --- | --- | --- | --- |
| [RISK_OR_QUESTION] | [IMPACT] | [NEXT_ACTION] | [OWNER] | [STATUS] |

## Change history

Record material changes to scope, acceptance criteria, and decisions with a date,
reason, and reviewer. Keep this document aligned with the architecture and actual
release behavior; planned features must remain distinguishable from delivered ones.
