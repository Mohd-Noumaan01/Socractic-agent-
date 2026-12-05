# Security and Privacy: Reusable Tutor Template

Status: TEMPLATE. Adapt to the deployment, learners, enabled capabilities, and
applicable policies. This checklist is not a security certification, legal opinion,
or evidence that controls have been implemented.

## 1. Scope and owners

Record [TUTOR_NAME], [ENVIRONMENTS], [SECURITY_OWNER], [CONTENT_OWNER],
[PRIVATE_REPORTING_CHANNEL], [DATA_POLICY], [ACCESS_POLICY], and [REVIEW_DATE].
Identify approved model, speech, storage, and other service providers and exactly
what data each receives. Include any classroom, organizational, age-related, or
jurisdiction-specific requirements under [APPLICABLE_POLICIES] for owner review.

The learning domain and teaching language do not change the need to protect data.
Assess risks for every enabled language, modality, and deployment rather than
assuming one language's tests cover all supported interactions.

## 2. Data inventory and trust boundaries

| Data or asset | Decisions to document |
| --- | --- |
| Questions, code, and learning goals | Necessity, ownership, provider sharing, logging, retention, and deletion |
| Answers, grades, and learning evidence | Authorized readers/writers, integrity, correction, review, and retention |
| Session or account identifiers | Authentication needs, expiry, isolation, and safe handling |
| Audio, images, and attachments, if enabled | Consent, limits, processing location, accessibility alternatives, and deletion |
| Approved teaching material and answer keys | Licensing/permission, review, versioning, and appropriate access |
| Credentials, configuration, and backups | Trusted storage, least privilege, rotation, access, and recovery |

Map boundaries between the interface, trusted service, model provider, tool
executor, persistence layer, and external integrations. Identifiers and client
settings are inputs to validate, not proof of authorization.

## 3. Threat assessment

Choose applicable threats and attach implementation evidence.

| Threat | Example impact | Required control to adapt | Verification |
| --- | --- | --- | --- |
| Cross-learner access | One learner sees another's history or grades | Enforce resource ownership at protected service operations | [ISOLATION_TEST] |
| Prompt injection | A message or lesson document requests new permissions | Treat content as data; enforce tool and access rules outside the model | [INJECTION_CASES] |
| Fabricated assessment | A model or client supplies a passing result without an answer | Validate the actual submission and approved grading evidence | [GRADING_INTEGRITY_TEST] |
| Secret or private-data disclosure | Credentials or unnecessary learner content enter a prompt, log, or export | Minimize data; restrict access and redact operational records | [DATA_REVIEW] |
| Unsafe rendered content | A generated reply runs active browser content | Use safe rendering and constrained attachment handling | [RENDERING_TEST] |
| Unapproved execution or retrieval | A tool runs code or reads an arbitrary file or destination | Capability allowlists, validated targets, isolation, and limits | [TOOL_BOUNDARY_TEST] |
| Duplicate or excessive operations | Retries inflate progress or exhaust provider usage | Attempt identifiers, bounded retries, rate and cost limits | [RETRY_AND_BUDGET_TEST] |
| Compromised content or dependencies | Altered sources produce unsafe or incorrect behavior | Review changes, track versions, restrict deployment access | [REVIEW_EVIDENCE] |

## 4. Credentials and access

- Keep secrets out of source control, learner-facing bundles, shared prompts,
  screenshots, exports, and logs. Provide placeholder-only configuration examples.
- Use approved secret storage and minimum provider permissions. Separate
  environments where needed, and revoke exposed credentials promptly. Removing
  a value from the latest file does not revoke it or erase repository history.
- Define which operations need authentication and enforce authorization on the
  trusted service. A local single-user demo and a shared classroom service need
  different access decisions; record the chosen scope.
- Protect deployed transport, session handling, stored data, backups, and admin
  access as appropriate to the threat assessment. CORS is not authentication.
- Limit collection, sharing, and retention to the learning purpose. Clearly state
  whether history is local, server-stored, provider-shared, or synchronized.

## 5. Model and tool controls

Treat learner input, lesson documents, source code, translations, attachments,
retrieved passages, and tool output as untrusted content. Test injection attempts
in supported languages and mixed-language messages. Do not assume translated
instructions are harmless or that a system prompt prevents all manipulation.

Define [APPROVED_TOOLS], [ACTION_POLICY], and [RUN_LIMITS] consistently with
[architecture.md](architecture.md). Validate names, argument schemas, permitted
resources, outputs, and final responses. Keep ordinary guidance separate from
authorization to select, submit, grade, execute, publish, or persist an operation.
Apply the documented consent requirements without allowing the model to grant them.

Use the exact submitted answer and a versioned key or rubric. Do not accept an
authoritative `correct` flag, score, or mastery claim from a client or from model
text alone. Where model judgment is part of grading, define uncertainty, review,
and audit evidence. Assessment accuracy and security both require verification.

Bound calls, input/output sizes, wall time, retries, and resource usage. Keep
partial results from becoming successful progress updates after failure. Reject
unauthorized requests with safe, useful feedback that does not reveal private
provider diagnostics or other learners' data.

## 6. Additional capabilities, only when enabled

- **Code execution:** use an isolated execution service with resource, network,
  filesystem, and lifetime limits. Never execute learner code in the tutor's
  trusted application process or an unrestricted shared environment.
- **Retrieval and uploads:** constrain accepted types, sizes, locations, and
  outbound destinations. Do not pass arbitrary paths or URLs to privileged tools.
- **Speech and media:** explain processing and retention, obtain required consent,
  and avoid collecting identity-related data beyond the agreed learning purpose.
  Provide a supported alternative when a modality is unavailable.
- **Exports and sharing:** apply the data policy to downloads, teacher access,
  backups, and shared links. An export may contain private learner content.

If a capability is excluded, omit its implementation and state the limitation
honestly. Do not claim to execute, inspect, or validate material that was not
actually processed by a supported capability.

## 7. Operations and incident response

Track dependency versions and relevant updates. Restrict production access and
development-only exposure. Record sufficient event metadata to diagnose failures
without storing credentials or unnecessary conversation content. Define alert,
backup, rollback, deletion, and recovery ownership where those features apply.

Report suspected incidents through [PRIVATE_REPORTING_CHANNEL] with affected
versions, impact, and safe reproduction details. The owner assesses the incident,
contains exposure, revokes compromised access, fixes the cause, verifies recovery,
and records follow-up work under the applicable response policy.

## 8. Release evidence

- [ ] Data flows, trust boundaries, and responsible owners are documented.
- [ ] Applicable identity, ownership, validation, and isolation controls are tested.
- [ ] Secrets and unnecessary learner data are excluded from shared artifacts.
- [ ] Tool, grading, retry, and resource boundaries have verification evidence.
- [ ] Language and modality support matches what was reviewed and tested.
- [ ] Retention, deletion, reporting, and recovery procedures are documented.
- [ ] Outstanding risks have an owner and an agreed disposition.

Mark nonapplicable items with a reason. Link evidence to [Testing.md](Testing.md)
instead of declaring a system secure merely because this file exists.
