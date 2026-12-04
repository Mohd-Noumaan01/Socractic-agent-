# System Architecture - Reusable Template

Status: TEMPLATE - describe decisions; do not treat this as an implemented system.

## Overview

- System: [SYSTEM_NAME]
- Primary workflow: [USER_ACTION_TO_RESULT]
- Owner: [OWNER_OR_TEAM]
- Architecture status: [PROPOSED_OR_IMPLEMENTED]
- Constraints: [BUDGET_PLATFORM_DATA_LATENCY_AND_TEAM_CONSTRAINTS]

Use the simplest architecture that meets the requirements. Every component below
is optional until the project requires it. Remove unused components and record
the selected technologies with their rationale.

## Logical components

| Component | Responsibility | Decision to record |
| --- | --- | --- |
| Client or interface | Collect input and show results | [WEB_MOBILE_CLI_OR_OTHER] |
| Application service | Validate requests and coordinate workflows | [RUNTIME_AND_FRAMEWORK] |
| Domain logic | Apply product rules independently of the interface | [MODULE_BOUNDARIES] |
| Model or agent adapter, if needed | Call an approved provider or deterministic implementation | [PROVIDER_MODES_AND_LIMITS] |
| Storage, if needed | Persist required data | [DATABASE_SCHEMA_AND_RETENTION] |
| External integrations, if needed | Access approved external services | [APIS_AND_PERMISSION_SCOPES] |
| Operations | Observe health, errors, and deployments | [MONITORING_AND_HOSTING] |

## Typical data flow

```text
User -> Interface -> Application validation -> Domain workflow
                                             |
                               Optional adapters or storage
                                             |
User <- Interface <- Validated result or actionable error
```

Record trust boundaries where data crosses a client, service, model provider,
storage system, or external integration. Identify who may read or modify data at
each boundary.

## Interface contracts

For every public interface, specify:

- Method or operation and route or channel.
- Request fields, types, required values, and size limits.
- Authentication and authorization requirements, if applicable.
- Success response and error formats with examples.
- Timeouts, retry behavior, and duplicate-action handling.
- Compatibility policy and owner for contract changes.

Use shared examples or schemas so components can be developed independently.

## State and data

- Source of truth: [WHERE_AUTHORITATIVE_STATE_LIVES]
- Session ownership and isolation: [CLIENT_SERVER_OR_OTHER]
- Persistent data: [FIELDS_PURPOSE_AND_STORAGE]
- Sensitive data: [CLASSIFICATION_AND_HANDLING]
- Retention, deletion, backup, and recovery: [POLICY_AND_VERIFICATION]

Avoid storing data that the product does not need. Describe reset, refresh,
concurrent-request, and partial-failure behavior explicitly.

## Reliability and security

- Validate inputs and provider results at trust boundaries.
- Define limits, cancellation behavior, and user-visible errors.
- Retry only appropriate failures; prevent repeated external side effects.
- Keep credentials on an approved trusted service, never in client bundles.
- Enforce access controls in code rather than relying on prompts or the interface.
- Collect useful operational signals without recording secrets or unnecessary content.

Adapt the accompanying security template to the actual deployment and data.

## Deployment and verification

Document local, test, and production environments; configuration variables;
dependency management; migrations if any; health checks; release steps; and a
rollback procedure. Define unit, contract, integration, and user workflow checks
appropriate to the system.

## Decision log

| Date | Decision | Reason and tradeoffs | Owner | Status |
| --- | --- | --- | --- | --- |
| [DATE] | [DECISION] | [RATIONALE_AND_ALTERNATIVES] | [OWNER] | [PROPOSED_OR_ACCEPTED] |
