# Security - Reusable Template

Status: TEMPLATE - adapt to actual assets, data, threats, and deployment.

This document is a baseline for planning and review. It does not establish that a
system is secure, compliant, or audited. Record implementation evidence before
marking a control complete.

## Scope and ownership

- System and environments: [SYSTEM_AND_ENVIRONMENTS]
- Security owner: [ROLE_OR_TEAM]
- Private reporting channel: [APPROVED_SECURITY_CONTACT]
- Data processed: [DATA_TYPES_AND_SENSITIVITY]
- External services and model providers: [PROVIDERS_AND_DATA_SHARED]
- Review date and next review: [DATES]

## Threat assessment

Identify assets, entry points, trust boundaries, permitted users, and plausible
misuse. Consider unauthorized access, secret disclosure, malicious input,
cross-user data exposure, dependency compromise, resource exhaustion, and
unintended external actions. For AI features, include prompt injection, unsafe
tool use, and leakage through model inputs or outputs.

| Threat | Affected asset | Mitigation | Verification | Owner and status |
| --- | --- | --- | --- | --- |
| [THREAT] | [ASSET] | [CONTROL] | [TEST_OR_EVIDENCE] | [OWNER_STATUS] |

## Credentials and configuration

- Keep secrets out of source control, browser bundles, shared prompts, and logs.
- Use approved environment configuration or a secrets manager with restricted access.
- Commit example configuration with placeholders, never real credentials.
- Use separate credentials for separate environments and grant minimum privileges.
- Revoke and rotate exposed credentials; removing a file from the latest commit
  does not invalidate a leaked credential or remove repository history.

## Access and data protection

- Define which operations need authentication and enforce authorization for each
  protected operation and resource on the trusted service.
- Isolate users and sessions where the system serves multiple users.
- Collect only necessary data and define retention and deletion behavior.
- Use protected transport for deployed services and appropriate storage protection.
- Limit access to backups, logs, and exports as well as the primary data store.
- Treat browser origin policies such as CORS as browser controls, not authentication.

## Input, output, and integrations

- Validate types, lengths, formats, and permitted values at service boundaries.
- Render untrusted output safely; avoid raw HTML or executable output handling.
- Avoid passing untrusted content directly to shell commands or dynamic queries.
- Constrain file paths, uploads, outbound destinations, and resource sizes when used.
- Set appropriate timeouts and usage limits for public or expensive operations.
- Validate third-party responses before using them in privileged workflows.

## AI and agent controls, when applicable

- Treat user input, retrieved content, attachments, and tool results as untrusted.
- Keep trusted instructions separate from external content, but do not assume
  separation or a prompt makes injection impossible.
- Enforce tool permissions and data access outside the model using minimum privileges.
- Validate tool arguments, resource targets, and outputs before taking action.
- Require confirmation where the product's action policy calls for it.
- Send providers only the data they need and review their data-handling configuration.
- Test attempts to override instructions, extract secrets, or trigger unauthorized tools.

## Dependencies and operations

- Track dependencies and use reproducible versions where supported.
- Review relevant security updates and dependency changes.
- Restrict production administration and disable development-only exposure.
- Record operational events without logging credentials or unnecessary personal content.
- Define alert ownership, recovery steps, and rollback procedures.

## Reporting and response

Report suspected issues through [PRIVATE_REPORTING_CHANNEL]. Include affected
versions, impact, and safe reproduction details without exposing credentials or
unnecessary personal data. The owner assesses impact, contains exposure, revokes
compromised access, fixes the issue, verifies recovery, and records follow-up work.

## Release review

- [ ] Scope, data flows, and owners are documented.
- [ ] Applicable access and input controls have verification evidence.
- [ ] Secrets and sensitive content are excluded from shared artifacts.
- [ ] Failure, misuse, and cross-user isolation cases are checked where applicable.
- [ ] Dependency, deployment, incident, and recovery procedures are reviewed.
- [ ] Outstanding risks have an explicit owner and disposition.

Mark nonapplicable controls with a reason. Do not claim completion without evidence.

## Reference guidance

- [OWASP Secrets Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html)
- [OWASP LLM Prompt Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html)

These references inform the baseline; select controls for the actual system.
