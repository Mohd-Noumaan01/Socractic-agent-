# Testing - Reusable Template

Status: TEMPLATE - adapt to the product, its risks, and its supported environments.

## Purpose and ownership

- Product or system: [PROJECT_NAME]
- Test owner and reviewers: [ROLES]
- Requirements source: [REQUIREMENTS_DOCUMENT]
- Supported environments: [PLATFORMS_AND_VERSIONS]
- Test setup: [SETUP_COMMAND_OR_STEPS]
- Test execution: [TEST_COMMAND_OR_STEPS]
- Results location: [REPORT_LOCATION]

Replace placeholders with verified information. This template does not imply
that tests exist or have passed. Choose checks appropriate to the system.

## Strategy

Map important requirements and risks to observable checks. Prefer tests of user
behavior and public interfaces over tests that duplicate internal implementation.
Use the smallest set of checks that provides meaningful confidence.

| Test type | Purpose | Applicability and method |
| --- | --- | --- |
| Unit | Verify isolated domain behavior and edge cases | [COMPONENTS_AND_METHOD] |
| Contract | Verify shared inputs, outputs, and error formats | [INTERFACES_AND_EXAMPLES] |
| Integration | Verify collaboration between components | [DEPENDENCIES_AND_ENVIRONMENT] |
| End-to-end | Verify complete user journeys | [CRITICAL_JOURNEYS] |
| Accessibility and usability | Verify supported interaction and readable feedback | [REVIEW_METHOD] |
| Security and privacy | Verify relevant access and data-handling boundaries | [APPROVED_CHECKS] |
| Performance | Verify agreed load, latency, and resource targets | [TARGETS_AND_METHOD] |
| AI evaluation, if applicable | Evaluate expected behavior and failure boundaries | [EVALUATION_SET_AND_RUBRIC] |

Mark inapplicable categories with a reason. Do not assume a particular language,
framework, database, model, browser, or deployment platform.

## Environments and test data

- Document prerequisites, configuration, dependency versions, and reset steps.
- Use synthetic or appropriately anonymized data without credentials or private content.
- Keep automated tests isolated and repeatable; clean up resources they create.
- Label mock, sandbox, and live integrations so results are interpreted correctly.
- Run tests with external side effects only in an approved environment and scope.
- Record relevant environment differences and limitations in test reports.

## Test-case format

| Field | Value |
| --- | --- |
| ID | [TEST_ID] |
| Requirement or risk | [REQUIREMENT_ID_OR_RISK] |
| Scenario | [BEHAVIOR_BEING_CHECKED] |
| Preconditions | [INITIAL_STATE_AND_DEPENDENCIES] |
| Inputs and steps | [REPRODUCIBLE_ACTIONS] |
| Expected result | [OBSERVABLE_OUTCOME] |
| Actual result | [OBSERVED_OUTCOME] |
| Status | [NOT_RUN_PASS_FAIL_OR_BLOCKED] |
| Evidence | [REPORT_OR_SAFE_SCREENSHOT] |

## Scenario checklist

Select applicable scenarios and define concrete expectations:

- Typical valid input and successful completion.
- Empty, missing, malformed, unsupported, and boundary inputs.
- Permission failures and isolation between users or sessions.
- Dependency errors, timeouts, cancellation, and partial failures.
- Repeated requests, retries, concurrent actions, and duplicate side effects.
- Reset, refresh, restart, and recovery behavior.
- Loading, empty, success, and error feedback where an interface exists.
- Compatibility with supported devices, platforms, or versions.
- For AI features: ambiguous requests, unsupported questions, grounded answers,
  malicious external instructions, and tool failures. Use a documented rubric
  and repeat evaluations where model variability matters.

## Defect reporting

Record [DEFECT_ID], affected version and environment, reproduction steps, expected
and actual behavior, impact, evidence, owner, and resolution status. Keep secrets
and unnecessary personal data out of reports. Verify fixes against the original
failure and check related behavior when the change warrants it.

## Acceptance and reporting

- Agreed critical requirements have passing checks with reproducible evidence.
- Outstanding defects and risks have an owner and an agreed disposition.
- Skipped, blocked, mocked, and untested behavior is clearly identified.
- Test commands and manual checks are documented for another contributor.
- Report results using [REPORT_FORMAT], including tested version, environment,
  scope, pass/fail totals, limitations, and reviewer.

Set project-specific acceptance thresholds before making a release decision.
Do not claim a successful test or readiness without supporting evidence.
