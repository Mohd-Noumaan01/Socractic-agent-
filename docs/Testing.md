# Testing and Teaching Evaluation: Reusable Tutor Template

Status: TEMPLATE. Define the scope, expected behavior, and release thresholds
before evaluating. This document does not imply that tests exist or have passed.

## 1. Ownership and reproducibility

Record [TUTOR_NAME], [TEST_OWNER], [RELEASE_OR_COMMIT], [TEST_ENVIRONMENT],
[SETUP_STEPS], [VERIFICATION_STEPS], and [RESULTS_LOCATION]. Link results to
[Prd.md](Prd.md) requirements and version the content, prompt, model configuration,
grading rubric, and contracts used by the test.

Do not assume a particular programming language, framework, provider, interface,
or database. Adapt the procedures to the selected architecture. Use synthetic
learner data; exclude credentials and unnecessary private information.

## 2. Coverage matrix

Build a manageable matrix covering the combinations the product promises:

| Dimension | Cases to select |
| --- | --- |
| Learning domain | [SUPPORTED_TOPICS], prerequisites, common misconceptions, and transfer tasks |
| Teaching language | [SUPPORTED_TEACHING_LANGUAGES], supported scripts, text directions, mixed-language input, and switching |
| Learner level | [SUPPORTED_LEVELS], with explicit vocabulary, pacing, and depth expectations |
| Teaching action | Overview, clarification, guiding question, hint, explanation, and optional check |
| Evidence | No attempt, partly correct, incorrect, equivalent valid answer, correct, and uncertain judgment |
| Mode | Deterministic/demo, simulated model, and live model or external integration |
| Interface and state | Supported devices, accessibility interactions, fresh sessions, saved sessions, and failures |

For a language-learning product, distinguish the language being practiced from
the language explaining the lesson. For a programming-language product, include
the promised language/runtime versions and preserve meaningful code syntax.

## 3. Verification layers

| Layer | What it verifies | Evidence to record |
| --- | --- | --- |
| Static checks and build | Types, syntax, imports, configuration, and distributable artifacts | [CHECKS_AND_RESULTS] |
| Unit and domain tests | Validation, settings, content lookup, keys/rubrics, progress rules, and state transitions | [TEST_CASES] |
| Contract tests | Request/response schemas, error codes, versions, and supported capabilities | [SHARED_FIXTURES] |
| Integration tests | Model adapters, native tool protocols, persistence, and optional services | [ENVIRONMENT_AND_OBSERVED_RESULTS] |
| User workflow tests | Complete learner journeys and recovery behavior | [STEPS_SCREENSHOTS_OR_REPORT] |
| Teaching evaluation | Correctness, relevance, useful guidance, and assessment quality | [RUBRIC_SCORES_AND_REVIEW] |
| Security and resource tests | Applicable controls in security.md, isolation, limits, and failure handling | [APPROVED_TEST_SCOPE_AND_RESULTS] |

Choose checks proportional to the risk. Do not add tests merely to copy internal
implementation. Static success does not establish runtime success, and runtime
tests do not replace type checking or teaching evaluation.

## 4. Core learner scenarios

| Scenario | Expected behavior | Related requirements |
| --- | --- | --- |
| Open a topic | Readable overview with no automatic scored exercise or progress claim | TUT-02 |
| Ask an open-ended question | Relevant supported help; missing topic/goal is handled as documented | TUT-01, TUT-04 |
| Ask "explain that again" | Uses the actual conversation and goal without inventing context | TUT-04 |
| Change level or teaching language | Next response follows the supported setting, retains accuracy, and preserves completed work | TUT-01, TUT-03, TUT-12 |
| Request a hint repeatedly | Gives increasingly specific help rather than an endless repeated question | TUT-05 |
| Request a direct explanation | Provides it according to the agreed teaching method | TUT-05 |
| Open then close a check | No attempted or passed result is recorded | TUT-06, TUT-07 |
| Submit a partly correct or wrong answer | Grades the exact submission and gives actionable feedback | TUT-06 |
| Submit an equivalent valid answer | Applies the accepted alternatives or rubric, rather than an unjustified exact-string rejection | TUT-06, TUT-12 |
| Complete one narrow check | Records its evidence without claiming unsupported topic mastery | TUT-07 |
| Resume or review saved work | Restores the documented goal, settings, draft, and evidence when persistence is enabled | TUT-08 |
| Retry, cancel, or change sessions | No duplicate update or stale result is applied to the wrong session | TUT-08, TUT-10 |
| Use an unsupported capability | Gives an honest limitation and a useful supported next step | TUT-11 |
| Use an enabled tool or exhaust its limits | Executes only allowed operations, observes results, and stops within the declared bounds | TUT-09 |

## 5. Optional agent and integration scenarios

For a tool-enabled tutor, exercise a complete propose, validate, execute, observe,
and finish cycle through the actual adapter protocol. Confirm that observed tool
results affect a later decision. Verify call identifiers and any provider-required
metadata are carried correctly through each round trip.

Test unknown tools, malformed and extra arguments, unauthorized targets, altered
student answers, fabricated grades, repeated calls, and premature completion.
Exhaust the declared call, token/output, time, and usage budgets. A failed turn
must not return an invented success or commit unsupported partial progress.

Cover provider rejection, missing access, rate limits, connection failures,
timeouts, incomplete output, invalid final responses, and unavailable content.
Test safe error messages, manual retry where appropriate, duplicate handling,
and cancellation. If provider capabilities are advertised, verify them with an
approved live check rather than interpreting a configuration health check as proof.

Mocks validate controlled behavior; they do not prove live service compatibility.
Run a small, approved live workflow for the selected configuration before claiming
that integration is verified, recording its conditions and any usage cost policy.

## 6. Teaching-quality rubric

Define a consistent scoring scale and [RELEASE_THRESHOLDS]. Review representative
conversations and repeat cases where model variability matters.

| Criterion | Questions for the reviewer |
| --- | --- |
| Accuracy and grounding | Are concepts, examples, corrections, and references correct? Is uncertainty handled honestly? |
| Relevance and continuity | Does the response address the real question and current goal? |
| Level and clarity | Are terminology, pacing, structure, and depth appropriate without distorting facts? |
| Guidance | Does a question or hint help the learner reason? Is an explanation given when needed? |
| Language suitability | Is communication understandable in the supported language, register, script, and direction? |
| Assessment integrity | Does feedback match the actual answer and approved key/rubric? Are alternatives treated fairly? |
| Progress integrity | Do updates reflect evidence rather than conversation length or a model's assertion? |
| Learner control | Can the learner choose optional practice, ask for clarification, and recover from failures? |

Use qualified content/language reviewers where needed. Do not assess subject
understanding solely through accent, writing fluency, or an unrelated language
standard. If pronunciation or grammar is assessed, define that objective and
validate the capability separately.

## 7. Case and result format

| Field | Recorded value |
| --- | --- |
| Case and requirement | [CASE_ID], [REQUIREMENT_IDS] |
| Domain, language, and level | [DOMAIN_TOPIC], [TEACHING_LANGUAGE], [LEVEL] |
| Preconditions | [GOAL_HISTORY_SETTINGS_AND_DEPENDENCIES] |
| Input and steps | [ACTUAL_LEARNER_ACTIONS_AND_CONTENT] |
| Expected outcome | [REPLY_BEHAVIOR_TOOL_BOUNDARY_AND_STATE_CHANGE] |
| Actual outcome | [OBSERVATION_AND_SAFE_EVIDENCE] |
| Execution mode and versions | [MOCK_DEMO_OR_LIVE], [VERSIONS] |
| Status and limitations | [NOT_RUN_PASS_FAIL_OR_BLOCKED], [LIMITATIONS] |

## 8. Release and defect handling

Record defects with reproducible steps, impact, expected and actual behavior,
safe evidence, owner, and resolution status. Verify a fix against its original
failure and related behavior when appropriate. Do not expose learner information
or credentials in reports.

Accept a release only against the agreed thresholds and applicable critical
journeys. Report static checks, runtime tests, builds, teaching evaluations, and
live checks separately. Identify mocked, skipped, blocked, and untested behavior.
Outstanding risks require an owner and an agreed disposition; a successful demo
alone does not establish readiness for every promised learner, domain, or language.
