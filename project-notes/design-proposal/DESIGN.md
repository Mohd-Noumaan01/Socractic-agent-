# Socratic Tutor design specification

**Approved direction: Code Seminar.** See [the six dashboard and chat wireframes](wireframes.html). This specification covers a browser-based workspace for beginners learning Python through conversation. The Dashboard and Guided Chat are task-oriented surfaces. Topic guides and Help are reading surfaces.

## Product and scope

A useful session starts with a question or code snippet, moves through a prediction or small hint, and gives the learner a chance to explain the result. The design should make that cycle recognizable. Preserve every existing route, lesson, starter, guide, help answer, level, history operation, tutor mode, and cross-page workflow. Keep the existing teaching material and factual UI copy. The proposal moves supporting copy below the main task when helpful and calls out factual corrections separately for approval. The lesson previews use existing material. Examples are shown for reasoning and are never presented as code that the app executes.

### Concepts and trade-offs

| Concept | System and composition | Advantages | Trade-offs and best fit |
|---|---|---|---|
| **A · Code Seminar** | Flat charcoal `#181B22`, surface `#222833`, code `#131820`, text `#F0F3F6`, muted `#AAB5C4`, mint `#A5E5CE`. Manrope headings, DM Sans prose, system mono for code. A desktop topic/reference column frames a left-aligned conversation with code in context. Dashboard starts with Ask and a compact guided Python example. | Keeps the established identity and makes the learning method apparent on the main routes. Supports both open-ended questions and prepared exercises. | On narrow screens the reference column must collapse cleanly. Revealing too much context by default would compete with the dialogue. Best fit for the existing mix of chat, topics and history. |
| **B · Lesson Notebook** | Paper `#F3F1EA`, page `#FFFDF7`, ink `#242B29`, quiet `#52625C`, teal `#205E50`, rule `#CBD2CA`. Manrope titles and DM Sans prose, with mono limited to Python. Dashboard is a numbered-in-order reading path with lesson entries. Chat shows the reference beside a tutor margin on wide screens and places the conversation after an expandable reference on phones. | Makes lesson material easy to scan and revisit. Gives static guides, short examples and previously seen hints a strong home. | A larger visual departure. The exercise/reference framing is less natural for unrelated code questions and uses extra width. Best if the product becomes more curriculum-led while continuing to support open questions. |
| **C · Conversation Studio** | Navy `#141B2A`, surface `#202A3F`, line `#4B5C78`, text `#EDF1FA`, quiet `#B6C3D9`, periwinkle `#BCCBFF`. DM Sans headings and prose with system mono for code. Wide, centered prompt-first dashboard. Single-column chat emphasizes labeled turns with inline hints. Reference opens on request. | Lowest navigation cost for a learner with a question. Closest desktop-to-mobile layout match and strong focus in long sessions. | Topics become less visible during conversation. Its flat chat shell needs strong teaching examples to retain a distinctive identity. Best if most users arrive with their own questions. |

**Recommendation.** Code Seminar keeps brand continuity and gives teaching and conversation equal weight. Its distinctive element is the worked Python example alongside a learner’s prediction. Each alternative is a different information architecture, with its own priority for reference reading, topic context, or conversation. The draft targets one dark theme for Code Seminar. A theme switch is outside the current proposal.

## Color system

Charcoal and mint worked in the audit. The contrast and reading atmosphere are worth keeping. The weak points were the number of gradient layers, undersized metadata, and mode conveyed mainly by a colored dot. Use three flat surface levels, a semantic border and a restrained mint action color.

| CSS token | Hex | Role |
|---|---|---|
| `--canvas` | `#181B22` | Overall workspace and conversation background |
| `--surface` | `#222833` | Composer, selected list rows, reference panels |
| `--code-bg` | `#131820` | Python blocks and snippets |
| `--text` | `#F0F3F6` | Main text |
| `--text-secondary` | `#AAB5C4` | Secondary text, timestamps where useful, placeholder |
| `--rule` | `#374151` | Decorative separators |
| `--control-border` | `#69788B` | Meaningful input, button and selection boundaries |
| `--accent` | `#A5E5CE` | Primary action, selected state, text link and focus ring |
| `--on-accent` | `#153027` | Text and icon on solid mint |
| `--accent-hover` | `#BBEFDE` | Solid action hover |
| `--accent-pressed` | `#90D2BA` | Solid action pressed |
| `--success` | `#A5E5CE` | Confirmed outcome with text and icon |
| `--warning` | `#F3CB87` | Setup, retry countdown or storage issue with text |
| `--error` | `#FFAAAA` | Failed request, destructive label or error message |
| `--scrim` | `rgba(8,12,18,.72)` | Mobile modal navigation backdrop |

Flat color pairs from the draft tokens are about **13.3:1** for main text on the surface, **7.1:1** for secondary text on the surface, **9.9:1** for text on the mint action, and **3.3:1** for the control border on the surface. Validate actual rendered colors for interaction states and overlays. Treat the decorative rule and control border as different roles. Syntax may distinguish a keyword and literal with mint and amber. Meaning also comes through the Python characters, indentation and text labels.

## Typography

Keep Manrope for headings. Its current shapes give the workspace character and work well for short titles. Keep DM Sans for dialogue, guides and controls. The audit exposed small sizes and forced breaks on phones, so change the scale and wrapping first. Continue the existing system stack for code. Use Segoe UI or system UI as the text fallback. Preserve the existing font loading setup initially and test legibility when the font request is unavailable.

| Role | Weight | Size and line height |
|---|---:|---|
| Page title, Manrope | 700 | 32/40 desktop, 26/34 compact |
| Section title, Manrope | 650–700 | 22/30 desktop, 20/28 compact |
| Card or turn heading, DM Sans | 650–700 | 16/24 |
| Reading and transcript, DM Sans | 400–500 | 16/26; aim for 60–74 characters per line |
| Navigation, labels and actions, DM Sans | 500–650 | 14/20 |
| Secondary metadata, DM Sans | 400–500 | 13/19 |
| Code | 400 | 14/22, Cascadia Code, Consolas, then monospace |

Express hierarchy through size, weight and spacing. Use sentence case. Keep code indentation intact. Let a long code line scroll inside its own region, with a defined keyboard focus treatment when it overflows. Surrounding prose should reflow independently.

## Spacing and layout

- Use a 4 px base with 4, 8, 12, 16, 24, 32, 48 and 64 px steps. Use 8–12 px within controls, 16–24 px between related blocks, and 32–48 px between sections.
- Use 8 px control radii, 12 px panels and the composer, and simple 1 px rules. Assign a panel only where it conveys grouping, interaction or separate scroll behavior.
- Use a flat full-viewport shell with a single workspace navigation area. Wide shell max-width 1600 px, navigation about 208 px and a contextual column up to 264 px when space allows. Conversation text remains around 720 px wide within its column. Code, transcript and composer share an alignment edge.
- Dashboard order is question composer, sample exercise, topics, then recent work. In wide view, position the sample next to the composer. Preserve Ask about code, all starter routes, topics, recent and saved chat access, existing support material, and the local history explanation.
- Guided Chat order is topic/level/mode, transcript, composer. Lay out the transcript as consecutive labeled turns. Use the desktop context column for the current topic, guide link and example when available. On compact screens place context behind an inline disclosure. Keep own-question and practice paths accessible from the layout.
- Topics keeps an index and all four guides. Guide pages prioritize concept, when to use it, key ideas and takeaway, then the existing chat action. Preserve a route back to the same conversation when the guide was opened in context.
- Saved Chats keeps recents, search, empty and no-result states, draft and response-level metadata, reopen, and delete confirmation. Settings keeps levels, connection check and storage explanation. Help keeps its existing steps and FAQ. Missing page and missing chat keep a clear route back.
- Preserve existing route URLs and history storage schema. Show one authoritative active navigation marker. Preserve browser Back/Forward behavior and check it after any route-level focus changes.

## Components and states

| Component | Design and behavior |
|---|---|
| Navigation | Use existing destinations and one clear home for each. Desktop sidebar stays visible. Compact navigation opens a focus-managed drawer with a visible close action and current-page state. |
| Composer | Visible label and textarea, labeled Topic and Response style controls, text Send action and access to Hint after a conversation starts. Controls wrap in tab order. Mode and disclosure sit beside the input. Preserve Enter/Shift+Enter behavior and IME handling. |
| Tutor status | A short text label and optional supporting icon. Model mode and connection health have distinct copy. Readiness messaging accurately reflects configuration and describes the outcome of the check. |
| Transcript turn | Visible You/Socratic tutor text, accessible log, code format, and clear question/response alignment. Show a submitted turn immediately as pending. Mark failed or cancelled attempts and provide Retry or return-to-draft when appropriate. Announce each state change once. |
| Hint and examples | Hint stays learner-initiated. Keep progressive specificity and the currently supported levels. Place new hint material with the corresponding turn. Keep starter prompts bound to the chosen topic and preserve a nonempty draft when a starter is selected. Never imply code execution. |
| Code block | Text with visible language context where meaningful. Monospace, selectable, preserved whitespace and contained horizontal overflow. Syntax styling stays optional and explainable by text. Any future copy action must have a clear label and confirmation. |
| Buttons and links | Primary solid mint, secondary outlined, quiet text link, destructive with an explicit verb. Define default, hover, pressed, focus, disabled and pending treatments. State feedback must leave hit areas stable. |
| History row and confirmation | Keep meaningful chat title, topic, level and draft/exchange metadata. Keep label and delete target separate. Show one inline confirmation at the triggering row, move focus into it, and return focus after cancel. After deletion, focus a neighboring row or the empty-state action. |
| Errors and recovery | Display plain-language failure and recovery close to the input. Preserve submitted text, provide Retry when supported, explain quota/timeout, and give a clear path to connection help if setup fails. Report storage and draft retention accurately. |

## Iconography

Reuse the existing inline icon system. Use 16 px inline, 20 px navigation, and 24 px for standalone guide marks. Standardize the stroke around 1.75–2 px. Keep controls named and pair consequential actions with text. Decorative marks are hidden from assistive technology. Use the existing orb as a small brand mark. Use topic glyphs for navigation and subject cues.

## Motion and micro-interactions

| Interaction | Duration and behavior |
|---|---|
| Hover/press, selection | 100–140 ms color or border transition. Use a stable layout without lift. |
| Mobile drawer | 160–200 ms slide and scrim fade. Handle focus when state changes, independent of the animation. |
| Hint or reference disclosure | 120–160 ms short reveal or crossfade. Keep control focus and respect the reader’s scroll position. |
| Send, retry, error and stop | State text appears immediately. Use a static progress label as the baseline and a brief opacity change only when useful. |
| Reduced motion | Disable nonessential movement and smooth scroll. Keep all pending, focus and recovery feedback available through text and state. |

## Accessibility

- Target WCAG 2.2 AA. Validate 4.5:1 for normal text, 3:1 for large text and 3:1 for meaningful graphical controls where applicable. Design primary touch controls to be at least 44×44 CSS px; verify compact secondary controls against WCAG target size and spacing.
- Use native labels, buttons, links and disclosure behavior. Give visible focus a 2 px mint ring with about 3 px offset and keep it clear of clipping, sticky regions and scroll containers. Use an inset ring where clipping would hide an exterior ring.
- Add a skip-to-content link. Preserve predictable focus on route change and keyboard access to overflowing code. Keep chronological DOM order and use single announcements for reply status and error changes.
- Use dialog semantics and background inertness for modal navigation. Escape closes it, focus enters after open, and focus returns to the trigger on close. Remove closed drawer controls from keyboard navigation and the accessibility tree.
- Validate keyboard-only flow, 200% text/zoom and reflow down to 320 CSS px. Test reduced motion, forced colors, and screen reader announcements during the implementation stage. This draft is a specification, and the accessibility target requires implementation verification.

References: [WCAG 2.2](https://www.w3.org/TR/WCAG22/) and [WAI modal dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).

## Responsive design

| Condition | Behavior |
|---|---|
| **≥1200 CSS px and sufficient height** | Persistent navigation, centered main content, optional contextual column. Header and composer remain available while the transcript scrolls. |
| **768–1199 CSS px** | Compact sidebar only when room permits. Use one full-width conversation column and move lesson context into a disclosure. Dashboard sections reflow in priority order. |
| **≤767 CSS px** | One column, labeled menu, stacked dashboard, 16 px gutters, controls wrapping cleanly. Reference is expandable. Use safe-area insets when needed. |
| **≤500 CSS px high, including landscape** | Use compact chrome and an inline, keyboard-reachable composer fallback whenever pinning it would starve the transcript. Remove minimum heights that exceed the viewport. Keep navigation available from the same shell. |

Use flex/grid with `min-width: 0` and `min-height: 0` where needed. Prefer viewport-aware sizing and a single active scrolling surface per task. Check 320×700, 390×844, 768×1024, 844×390, 1024×768 and 1440×900. Test a long code block, long conversation, oversized draft, visible mobile keyboard and 200% zoom.

## Phased implementation plan

| Phase | Scope | Exit check |
|---|---|---|
| **0 · Approval and baseline** | Approve concept and this spec. Map existing routes, copy, modes, data states and audited screenshots. | Agree on Code Seminar or select a concept revision. Preserve original content, route and workflow inventory. |
| **1 · Functional fixes, current visuals** | Focus-safe drawer, draft protection, pending/stop/retry behavior, clearer mode/privacy disclosure, scoped confirmation, and accurate storage status. Specify selected-topic behavior for scripted and mock paths, including unsupported prompts. If a backend change is needed for topic fidelity, keep it narrowly scoped and backward-compatible with current clients. | Existing API, storage and route cases still pass. Add or extend regression cases where the audit found reproducible failures. Verify browser behavior for all three modes before visual work. |
| **2 · Visual foundation and core screens** | Introduce plain CSS tokens. Apply shell, type, flat surfaces, revised layout, composer/turn components and the six-state responsive baseline. Start with Dashboard and Guided Chat. | First question and practice example are easy to find. Verify contrast, focus, reduced motion, short landscape and code overflow. |
| **3 · Remaining routes and interaction polish** | Apply the shared components to Topics, all guides, History, Settings, Help and missing states. Add purposeful state motion and preserve all content. | Verify every route, state and user action from the inventory. Review desktop and mobile captures against the approved wireframes. |
| **4 · Release verification** | Run the existing Node and pytest suites, Vite build, keyboard and screen-reader flows, responsive browser review, and a live Gemini verification when credentials are available. | Confirm baseline parity and sign off on the functional fixes, usability checks and accepted exceptions. |

## Dependencies

**New runtime and development dependencies required: zero.** Keep the existing React and React DOM runtime, Vite and its React plugin for development/build, JSX, plain CSS, current font families, system monospace, and the existing inline icon components. Native browser elements, React state, CSS transitions and media queries cover the proposal. Use the already available Playwright CLI for manual browser verification outside the project and the existing Node/pytest test tooling. The standalone wireframes require only a browser.
