<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Mastery UI Cleanup

- **Plan**: context/changes/mastery-ui-cleanup/plan.md
- **Scope**: Full plan (Phases 1-4 complete; Phase 5 automated rows complete, manual rows 5.5 and 5.6 pending this review)
- **Reviewed phases**: 1, 2, 3, 4, 5
- **Date**: 2026-11-15
- **Verdict**: APPROVED
- **Findings**: 0 critical, 2 warnings, 4 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Evidence: scan on the 4 cleaned files 0 (was 11), `npm run check:ui` OK for 18 files, lint clean, `astro check` 0/0/0, build complete, `global.css` change additive (`3 0`), `src/lib` and `src/middleware.ts` untouched, smoke passed against the production build, `/dev/kitchen-sink-mastery` 404 in production. Plan-drift review: 7 of 7 items MATCH, no DRIFT or MISSING; the only EXTRA is the user-approved `Badge` destructive text change. Success Criteria: the 5.5 and 5.6 manual rows are open by design until this review is triaged.

## Findings

### F1 — aria-label on non-interactive span may not be announced

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/components/mastery/MasteryGrid.astro:41, src/components/mastery/MasteryGrid.astro:61
- **Detail**: `Badge` renders a plain `<span>` (generic role) and the grid sets `aria-label` on it (`Group K: Weak`, `ka: Medium`). ARIA 1.2 does not allow naming a generic element, so VoiceOver/NVDA may ignore the label. The visible text ("Weak") is still read and the symbol is `aria-hidden`, so nothing breaks outright, but the full-context strings required by the archived group-mastery-view plan may never be announced. Pre-existing pattern (the old page did the same on a span), carried over unchanged.
- **Fix A ⭐ Recommended**: Add `role="img"` to those two Badge usages so the `aria-label` is a valid accessible name
  - Strength: Keeps the exact strings the archived plan required with a one-attribute change per call site.
  - Tradeoff: `role="img"` replaces the badge's inner text for assistive tech with the label, so the label must stay accurate.
  - Confidence: MED — standard pattern, but screen-reader behaviour was not tested here.
  - Blind spot: No VoiceOver/NVDA run in this session.
- **Fix B**: Remove both `aria-label`s and rely on adjacent text
  - Strength: No ARIA at all; the group `h2` and the romaji already precede the badge in reading order.
  - Tradeoff: Drops the explicit "ka: Medium" phrasing the earlier plan asked for.
  - Confidence: MED — reading order gives context, but this deviates from the archived requirement.
  - Blind spot: Not verified how a screen reader announces list items without the label.
- **Decision**: FIXED via Fix A (`role="img"` on the group and character Badge usages, MasteryGrid.astro:41,61)

### F2 — Stale paths to archived sibling changes in this change's documents

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: context/changes/mastery-ui-cleanup/tokens.md:5, context/changes/mastery-ui-cleanup/plan.md:267, context/changes/mastery-ui-cleanup/research.md:81,85, context/changes/mastery-ui-cleanup/change.md:15
- **Detail**: `practice-ui-cleanup` and `hot-5-ui-cleanup` were archived while this change was in progress (`context/archive/2026-11-14-practice-ui-cleanup/`, `context/archive/2026-11-15-hot-5-ui-cleanup/`). `tokens.md:5` still tells the next session to read `context/changes/practice-ui-cleanup/tokens.md`, which no longer exists.
- **Fix**: Repoint the references to the archive paths (`tokens.md` first; the others are history links).
- **Decision**: FIXED (references in tokens.md, plan.md, research.md and change.md repointed to context/archive/2026-11-14-practice-ui-cleanup/ and context/archive/2026-11-15-hot-5-ui-cleanup/)

### F3 — Dead code in Badge (asChild/Slot, focus ring, transition, duplicate default)

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/ui/badge.tsx:8, src/components/ui/badge.tsx:26-37
- **Detail**: Badge is only rendered from Astro on a non-focusable span: `outline-none focus-visible:ring-ring/50 focus-visible:ring-3` and `transition-colors` do nothing, `asChild`/`Slot` is never used (no `Badge asChild` anywhere) and pulls a `@radix-ui/react-slot` import, and `variant = "default"` duplicates `defaultVariants`.
- **Fix**: Drop `asChild`/`Slot`, the focus/outline and transition classes and the duplicate default; keep the variants (they are documented in CLAUDE.md).
- **Decision**: FIXED (badge.tsx: removed asChild/Slot, outline/focus ring, transition-colors and the duplicate default; variants unchanged)

### F4 — CLAUDE.md pointer to this change's tokens.md will go stale on archive

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: CLAUDE.md:47
- **Detail**: The `--warning` source points at `context/changes/mastery-ui-cleanup/tokens.md` and says the folder is to be archived; the practice and hot-5 changes needed the same repoint after their archive.
- **Fix**: Repoint to `context/archive/<date>-mastery-ui-cleanup/tokens.md` when running `/10x-archive`.
- **Decision**: SKIPPED — deferred to /10x-archive: repoint CLAUDE.md:47 to context/archive/<date>-mastery-ui-cleanup/tokens.md once the folder exists (a repoint now would be a dead link)

### F5 — Heading order on the dev kitchen sink (h2 inside h2)

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/pages/dev/kitchen-sink-mastery.astro:171
- **Detail**: Each fixture card has an h2 title and `MasteryGrid` group labels inside it are also h2. Dev page only; `/mastery` itself is h1 then h2 per group.
- **Fix**: Render the fixture title as a `<p>`/styled non-heading, or accept (dev only).
- **Decision**: SKIPPED — dev-only page, not served in production; heading order on /mastery itself is correct

### F6 — Hard-coded-value check blind spots

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: scripts/check-hardcoded-ui.mjs:35-41
- **Detail**: The check catches literals, palette classes and `-[Npx]` only; `bg-[var(--x)]`, `text-[length:...]` and inline `style=""` pass. Acceptable for the current contract and shared with the other cleaned views; also the back-link class string is duplicated between `mastery.astro:22` and the kitchen sink and may drift.
- **Fix**: Accept; revisit the regex in a separate change if a view starts using those forms.
- **Decision**: SKIPPED — accepted: the check's contract is shared with all cleaned views; extend the regex in its own change if a view needs those forms
