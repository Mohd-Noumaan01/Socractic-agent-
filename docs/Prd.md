# Product Requirements: Reusable Tutor Template

Status: TEMPLATE. Replace bracketed values, choose the required features, and agree
on acceptance criteria before implementation. This document describes a product
to build; it does not claim that any feature already exists.

## 1. How to use this documentation pack

Use these files together, in this order:

1. [Prd.md](Prd.md): define the learners, learning outcomes, and scope.
2. [system prompt.md](system%20prompt.md): configure the tutor's teaching behavior.
3. [architecture.md](architecture.md): choose components, contracts, and storage.
4. [agents.md](agents.md): assign implementation responsibilities and tool boundaries.
5. [security.md](security.md): define data handling and security controls.
6. [Testing.md](Testing.md): verify the agreed behavior and teaching quality.

The pack supports a programming-language tutor, a natural-language tutor, or a
subject tutor that explains material in one or more languages. It does not require
a particular programming language, framework, model provider, or hosting service.
Documentation supplies a specification; a working tutor still needs implementation,
appropriate learning material, configuration, and validation.

## 2. Define the tutor

Keep these three choices separate:

| Choice | Meaning | Configuration |
| --- | --- | --- |
| Learning domain | What the learner studies: a programming language, a natural language, or another subject | [LEARNING_DOMAIN] |
| Teaching language | The language used for explanations and feedback | [DEFAULT_TEACHING_LANGUAGE] and [SUPPORTED_TEACHING_LANGUAGES] |
| Implementation language | The technology used to build the application | [IMPLEMENTATION_CHOICES] in the architecture |

For example, a tutor might teach a programming language through a learner's local
language, or teach a new spoken language while explaining grammar in another.
Supporting every possible domain or language is not implied: list the supported
combinations and test each promised combination.

| Setting | Value to agree |
| --- | --- |
| Product name and owner | [TUTOR_NAME], [OWNER] |
| Learners and learning context | [TARGET_LEARNERS] |
| Supported topics and prerequisites | [SUPPORTED_TOPICS], [PREREQUISITES] |
| Levels and their meaning | [SUPPORTED_LEVELS] |
| Teaching method | [TEACHING_STYLE]: guided questioning, direct explanation, or a defined combination |
| Input and output modes | [ENABLED_MODALITIES]: text; add speech, images, or files only if required |
| Trusted material and reviewers | [APPROVED_SOURCES], [CONTENT_OWNER] |
| Data and access policy | [DATA_POLICY], [ACCESS_POLICY] |
| Release scope, constraints, and status | [RELEASE_SCOPE], [CONSTRAINTS], [DECISION_STATUS] |

## 3. Learner problem and outcomes

Describe [LEARNER_PROBLEM] using interviews, classroom observations, or other
evidence. Identify what learners should be able to explain or do after a session.
Separate a pleasant conversation from demonstrated learning.

| Outcome or metric | Evidence | Baseline | Agreed target | Owner |
| --- | --- | --- | --- | --- |
| [LEARNING_OUTCOME] | [TRANSFER_TASK_OR_RUBRIC] | [KNOWN_OR_UNKNOWN] | [TARGET] | [OWNER] |
| Usability | [COMPLETED_LEARNER_JOURNEY] | [BASELINE] | [TARGET] | [OWNER] |
| Reliability | [SUCCESS_RATE_AND_RESPONSE_TIME_MEASURE] | [BASELINE] | [TARGET] | [OWNER] |

Set measurable targets before evaluation. Do not equate message count, time spent,
or a model's claim of understanding with mastery.

## 4. Core learner journeys

1. **Begin naturally:** ask a question or optionally choose a topic, teaching
   language, level, and learning goal. Avoid unnecessary setup before useful help.
2. **Explore a topic:** receive a short, readable overview with key ideas and uses.
   Opening a topic must not force an exercise or a scored check.
3. **Work through confusion:** explain an attempt, receive suitable guidance, and
   ask for a hint or a fuller explanation when needed.
4. **Choose a check:** explicitly open an optional understanding check, answer it,
   and receive feedback grounded in the submitted answer and the marking method.
5. **Continue learning:** resume supported saved work and review a specific concept
   needing attention, if persistence and progress are in scope.

Define loading, empty, unsupported-language, validation, error, retry, cancellation,
and recovery states for every applicable journey. Changing a setting must not
silently erase completed work; document [TOPIC_CHANGE_POLICY].

## 5. Functional requirements

Adapt priorities and acceptance evidence; mark excluded features explicitly.

| ID | Requirement | Observable acceptance evidence |
| --- | --- | --- |
| TUT-01 | Keep domain, teaching language, learner level, and goal distinct in session context | A learner can study the same concept at different levels and in supported teaching languages |
| TUT-02 | Explain a selected topic before optional practice | Opening a topic shows an overview without submitting an answer or recording a check |
| TUT-03 | Match vocabulary, pacing, examples, and detail to the selected level | Reviewed samples satisfy the level rubric without changing factual correctness |
| TUT-04 | Interpret follow-ups using the current goal and conversation | An ambiguous request such as "explain that again" remains relevant |
| TUT-05 | Provide useful guidance and increasingly specific hints | A stuck learner gets a new helpful step; a requested explanation is not withheld by an endless question loop |
| TUT-06 | Make formal checks optional and grade only actual submissions | Closing a check records no attempt; grades agree with an answer key or documented rubric |
| TUT-07 | Base progress on evidence and make review actionable | Feedback distinguishes discussion, attempts, demonstrated concepts, and unverified mastery |
| TUT-08 | Preserve required work under the selected storage policy | Save, resume, export, reset, and deletion behave as documented; failures do not falsely claim a save |
| TUT-09 | Enforce permissions if tools or an agent loop are enabled | Unknown tools, invalid arguments, fabricated answers, and unbounded execution are rejected |
| TUT-10 | Handle failures without duplicating completed work | A retry or cancelled request does not add duplicate replies, grades, or progress |
| TUT-11 | Explain limits and uncertainty honestly | The tutor distinguishes sourced facts, suggestions, actual tool results, and unsupported capabilities |
| TUT-12 | Support the promised language combinations accessibly | Text direction, formatting, examples, and feedback remain usable in the tested languages |

For natural-language teaching, define which grammar, vocabulary, pronunciation, or
communication skills are assessed. For programming-language teaching, define code
versions and whether code is discussed, analyzed, or actually executed. Never
imply execution when the application only explains code.

## 6. Optional capabilities

Choose only what serves the learning outcomes: speech, pronunciation feedback,
retrieval over approved materials, code execution in an isolated environment,
teacher review, accounts, cross-device history, or additional assessment methods.
Each selected capability needs an owner, privacy rules, failure behavior, and
acceptance evidence. No multi-agent framework or database is mandatory.

## 7. Delivery decisions

Record [PERFORMANCE_TARGETS], [SUPPORTED_DEVICES], [ACCESSIBILITY_TARGET],
[RUN_LIMITS], costs, release checks, and operational ownership. Link requirements
to the scenarios in [Testing.md](Testing.md).

| Open question or risk | Impact | Decision or evidence needed | Owner | Status |
| --- | --- | --- | --- | --- |
| [QUESTION_OR_RISK] | [IMPACT] | [NEXT_ACTION] | [OWNER] | [STATUS] |

Maintain a dated change history. Keep planned, implemented, and verified behavior
distinct throughout this documentation pack.
