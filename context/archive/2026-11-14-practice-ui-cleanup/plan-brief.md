# Practice UI Cleanup — Plan Brief

> Full plan: `context/changes/practice-ui-cleanup/plan.md`
> Research: `context/changes/practice-ui-cleanup/research.md`

## What & Why

`/practice` is the main learning screen, but it is built from palette classes and `Button` overrides, so it ignores the design tokens, shows its own focus ring, has no `success` colour role and leaves the Start button silently disabled for up to 2.5 s. This change makes the screen read tokens and shared components, adds the one missing token and a shared choice button, and leaves a rule plus an extended pre-commit check.

## Starting Point

`dashboard-ui-cleanup` already set cosmic token values, added `Card`, `buttonVariants`, the `### UI` rule and the `check:ui` hook. The practice screen has scan hits on 36 lines in 5 files, 0 token-role classes, 5 overridden `Button` call sites, and the same selected/unselected button hand-built in 3 places.

## Desired End State

The practice flow looks like the rest of the app and reads only tokens and `ui/` components: `Card` surface, `ChoiceButton` for choices and answers, `success`/`destructive` roles for feedback, muted links, plain headings, a `--ring` focus ring everywhere and a spinner with "Starting…" while a session starts. The scan on the screen is 0, a dev kitchen sink proves the states, and the hook covers the files.

## Key Decisions Made

| Decision                      | Choice                                              | Why (1 sentence)                                                       | Source          |
| ----------------------------- | --------------------------------------------------- | ---------------------------------------------------------------------- | --------------- |
| Choice buttons                | Local `ui/choice-button.tsx`, `useRadioGroup` kept  | One style source for 3 sites, no new dependency or keyboard rewrite    | Plan (user)     |
| Start feedback                | Spinner and "Starting…" on Start and Practice again | Fills the loading state, with precedent in `SubmitButton`              | Plan (user)     |
| Success colour                | New `--success` = Tailwind green-300                | No green role exists; one token covers text, border, ring and 30% fill | Plan            |
| Focus ring width              | `ring-3`, not `ring-[3px]`                          | Verified in Tailwind 4.3.3; avoids touching the check script           | Research / Plan |
| Headings and links            | Plain `text-foreground`; muted links                | Matches the dashboard decision; shift verified on screenshots          | Plan            |
| Surface and secondary buttons | `Card`; `Button variant="outline"`                  | Same choices as the dashboard                                          | Plan            |
| Kitchen sink                  | Separate `/dev/kitchen-sink-practice` with fixtures | Keeps the dashboard page focused; components take plain props          | Plan            |
| Other views                   | Deferred (back-links in 4 places)                   | One view per change                                                    | Research        |

## Scope

**In scope:** `practice.astro` and 5 practice components, `ui/choice-button.tsx`, the `--success` token and `tokens.md`, the practice kitchen sink and screenshots, `CLEANED_VIEWS` + `lint-staged`, the `CLAUDE.md` UI block.

**Out of scope:** other views, Radix/new dependencies, hook or session logic, `PracticeApp.tsx`, light theme, CI, Playwright in the repo.

## Architecture / Approach

Contract before pixels: baseline and library, token, view, states and gate, guard. Baseline screenshots of the real flow are taken before any change, so each shade shift (selected, correct, wrong, muted links) is judged against evidence rather than assumed. The hard-coded scan must only fall.

## Phases at a Glance

| Phase                   | What it delivers                                                                       | Key risk                                                                |
| ----------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| 1. Baseline and library | 12 "before" screenshots, `ui/choice-button.tsx`                                        | Driving a real session (wrong/perfect) reproducibly                     |
| 2. Token values         | `--success` (additive), `tokens.md`                                                    | Choosing a tone that reads as success on dark                           |
| 3. View                 | 5 files on tokens/`Card`/`Button`/`ChoiceButton`, loading spinner, "after" screenshots | Shade shifts and keeping keyboard behaviour intact                      |
| 4. States and gate      | `/dev/kitchen-sink-practice`, 7-state matrix, screenshots                              | Fixtures for `QuestionStep`/`SummaryStep`; route must 404 in production |
| 5. Guard                | Extended check list and hook, `CLAUDE.md` update, review                               | Hook glob must match all cleaned paths                                  |

**Prerequisites:** local Supabase for signed-in screenshots and `npm run smoke`; Node 26.13.0 from `.nvmrc`.
**Estimated effort:** ~2-3 sessions across 5 phases.

## Open Risks & Assumptions

- Outline `Button` renders as an opaque fill (inert `dark:` variants); "Change settings" and Retry will look heavier than today's translucent buttons.
- Mapping `white/5` and `purple-300` to tokens shifts shades slightly; accepted only with explained screenshot differences.
- Assumes `Loader2`/`LoaderCircle` exists in the installed `lucide-react`, or the `SubmitButton` CSS spinner is reused.

## Success Criteria (Summary)

- A learner sees one consistent screen, a visible focus ring on every control and clear feedback while a session starts.
- The hard-coded scan on the practice files is 0 (from 36) and fails a commit if it regresses.
- The next agent finds `--success` and `choice-button` documented in `CLAUDE.md`.
