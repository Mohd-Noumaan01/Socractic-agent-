# Architecture: Reusable Tutor Template

Status: TEMPLATE. Select components to satisfy [Prd.md](Prd.md), then record which
are proposed, implemented, and verified. No named technology or model provider is
required by this design.

## 1. Configuration and content boundaries

Keep these independently configurable:

- **Domain pack:** [LEARNING_DOMAIN], topics, prerequisites, explanations,
  examples, common misconceptions, checks, marking rubrics, and source references.
- **Language pack:** supported teaching languages, interface text, localized
  terminology, text direction, and any translation or speech capabilities.
- **Teaching policy:** level definitions, guidance style, optional assessment,
  progress rules, and approved tool behavior.
- **Technical adapters:** interface, model provider or deterministic tutor,
  storage, speech services, and other required integrations.

Changing the subject or teaching language should not require rewriting unrelated
interface, grading, or storage code. A domain pack may include language-learning
material or programming-language material. A language pack describes communication
support; it must not silently change executable syntax or the assessed objective.

## 2. Choose the smallest useful components

| Component | Responsibility | Selection to document |
| --- | --- | --- |
| Learner interface | Input, settings, readable replies, optional checks, error and recovery states | [INTERFACE_AND_ACCESSIBILITY_TARGET] |
| Application service | Validate input, own session rules, isolate learners, coordinate work | [RUNTIME_AND_FRAMEWORK] |
| Content catalog | Serve versioned domain material, supported locales, and marking criteria | [CONTENT_FORMAT_AND_REVIEW_PROCESS] |
| Teaching coordinator | Select an appropriate next teaching action | [DETERMINISTIC_MODEL_OR_HYBRID_POLICY] |
| Model adapter, if used | Translate the application's contract to a provider's interface | [PROVIDER_CAPABILITIES_AND_LIMITS] |
| Tool executor, if used | Validate and run approved operations with bounded permissions | [TOOL_REGISTRY_AND_ACTION_POLICY] |
| Grading service, if used | Evaluate actual submissions against approved keys or rubrics | [ASSESSMENT_METHOD_AND_REVIEW_RULES] |
| Persistence, if needed | Store required history, settings, and evidence | [LOCAL_SERVER_OR_OTHER_STORAGE] |
| Operations | Observe health, latency, errors, usage, and releases | [OPERATING_ENVIRONMENT_AND_OWNER] |

These responsibilities may live in one application. Accounts, a database, speech,
retrieval, multiple agents, and code execution are optional requirements, not
mandatory architecture layers.

## 3. Main flow and optional agent loop

```text
Learner -> Interface -> Request validation -> Session and teaching coordinator
                                              |
                          Approved content and optional model adapter
                                              |
                  Optional: propose tool -> validate -> execute -> observe
                                      ^                         |
                                      +---- bounded next step --+
                                              |
                           Validate final reply and learning evidence
                                              |
Learner <- Interface <- Completed result or safe, actionable failure
```

Topic browsing can use reviewed material without invoking a model. An ordinary
tutor may produce one response per turn. A tool-using agent additionally chooses
operations, observes their results, and selects a next step within enforced limits.
State which mode the product implements; do not describe a fixed demo as live
model-directed behavior.

For an enabled agent loop, enforce [MAX_MODEL_CALLS], [MAX_TOOL_CALLS],
[TURN_DEADLINE], [INPUT_LIMITS], [OUTPUT_LIMITS], and [USAGE_BUDGET]. Reject unknown
operations, invalid arguments, unauthorized targets, repeated side effects, and
invalid final results. Preserve provider-required call identifiers and protocol
metadata. Return explicit failure when a limit is reached instead of pretending
the teaching step completed.

## 4. Contracts

Define schema versions and shared fixtures before separate teams build the
interface and service. Names below are illustrative and can be adapted together.

| Request information | Purpose |
| --- | --- |
| request_id and session_id, when applicable | Correlation, ownership, and duplicate handling; identifiers alone do not grant access |
| learner_message and relevant history | The current question or attempt, with documented size limits |
| subject_id and topic_id | Domain context; define how open-ended questions are handled when no topic is selected |
| teaching_language and learner_level | Validated session preferences, independent of domain syntax |
| learning_goal and current_concept | Continuity without forcing unnecessary onboarding |
| practice_intent and submitted_answer, when applicable | Explicit check selection or submission; never a client-supplied authoritative grade |

The completed response should carry a learner-facing reply, applicable teaching
metadata, and only validated learning updates. Distinguish a teaching action from
an assessment verdict. The service, not the model, determines permitted updates
and whether persistence succeeded. Model text alone is not evidence of a saved
result.

Specify safe error codes, retry guidance, cancellation, version compatibility,
and whether a response is live, simulated, or deterministic. Define what happens
if the subject, language, capability, or response schema is unsupported.

## 5. State and learning evidence

| State | Required decisions |
| --- | --- |
| Session settings | Owner, defaults, validation, and how changes affect current requests |
| Conversation and draft | Storage location, privacy, restore, export, and deletion behavior |
| Teaching state | Goal, concept, recent action, useful context; no hidden-reasoning transcript is needed |
| Assessment evidence | Check/rubric version, exact submission, result, and review status |
| Progress | Rules for demonstrated concepts, attempts, review needs, and any mastery claim |

Identify [SOURCE_OF_TRUTH]. Stage dependent updates until the operation succeeds,
or document a deliberate partial-commit policy. Use request or attempt identifiers
to prevent duplicate grades on retry. Discard results for superseded settings or
cancelled sessions. Define concurrent-request, refresh, storage-failure, and
cross-device behavior rather than assuming it.

Keep model context bounded. Document any summarization, what evidence it may
preserve, how it is validated, and how the learner can recover when a conversation
is too long. Do not invent learner history to fill missing context.

## 6. Domain-specific adapters

- Natural-language checks may allow several correct answers, regional forms,
  registers, or scripts. Version the accepted alternatives and correction rubric.
- Programming checks may depend on language/runtime versions. Discussing code is
  separate from executing it. Any execution capability needs an isolated adapter,
  explicit permissions, resource limits, and a threat assessment.
- Audio, images, or files need explicit support, input limits, accessible
  alternatives, processing consent, and retention decisions.
- A rubric-based model judgment should expose uncertainty and a review path;
  it must not be presented as a deterministic answer-key result.

## 7. Operations, release, and decisions

Document [SETUP_STEPS], [RUN_STEPS], configuration examples, dependency management,
test environments, build/version identification, deployment, backup if applicable,
and rollback. Never include real credentials. Distinguish process health,
configuration readiness, and tested provider capability. Keep deployed interface
and service contracts compatible and visibly identify demo modes.

Use [security.md](security.md) for trust boundaries and [Testing.md](Testing.md)
for verification, including one complete live workflow when a live integration
is promised.

| Date | Decision | Rationale and tradeoffs | Owner | Status and evidence |
| --- | --- | --- | --- | --- |
| [DATE] | [DECISION] | [RATIONALE] | [OWNER] | [STATUS_AND_LINK] |
