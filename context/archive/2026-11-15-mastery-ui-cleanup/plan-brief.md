# Mastery UI Cleanup — Plan Brief

> Full plan: `context/changes/mastery-ui-cleanup/plan.md`
> Research: `context/changes/mastery-ui-cleanup/research.md`

## What & Why

Make `/mastery` use the design tokens and shared components that already exist instead of palette classes and hand-built surfaces, so it stops drifting from `/dashboard` and `/practice` and a theme change reaches it. It is a cleanup, not a restyle, and changes no logic.

## Starting Point

`src/pages/mastery.astro` is one Astro page with 11 hard-coded scan hits, no role tokens and no `ui/` imports. Strength is shown with palette colours plus label and symbol. There is no warning token and no `Badge`. `--success` and the `Card`, `ChoiceButton` and kitchen-sink pattern come from the sibling `practice-ui-cleanup`.

## Desired End State

`/mastery` renders from tokens, `Card` and a new `Badge`; scan returns 0; strength is still readable by label, symbol and `aria-label`. `/dev/kitchen-sink-mastery` shows the states, and the pre-commit check and `CLAUDE.md` rule cover the page.

## Key Decisions Made

| Decision               | Choice                                      | Why                                                                        | Source   |
| ---------------------- | ------------------------------------------- | -------------------------------------------------------------------------- | -------- |
| Colour of `medium`     | New `--warning` token (amber-300)           | Keeps the green/amber/red scale and mirrors `--success`                    | Plan     |
| Strength pills         | `ui/badge` via shadcn, status variants      | One shared component, reusable for hot-5/results                           | Plan     |
| Empty state / error UI | Deferred                                    | Keeps it a cleanup; all-"New" page is valid, error not swallowed by design | Plan     |
| Kitchen sink input     | Extract `MasteryGrid.astro` taking `groups` | Page and sink share markup; `buildGroupMastery` is pure                    | Research |
| Colour-only status     | Keep label, symbol, `aria-label`            | Archived requirement (`group-mastery-view` plan)                           | Research |

## Scope

**In scope:** `mastery.astro`, new `MasteryGrid.astro`, `ui/badge.tsx`, `--warning` in `global.css`, `kitchen-sink-mastery.astro`, check list, `CLAUDE.md` UI block.

**Out of scope:** `mastery.ts` logic, empty-state hint, other views and their purple links, shared page shell for hot-5/results, CI, new dependencies.

## Architecture / Approach

Contract before pixels: library (`Badge`, baseline screenshots), token (`--warning`), view (grid extraction), states (kitchen sink 7-state matrix), guard (check + rule). The scan runs after each visual phase and must only fall.

## Phases at a Glance

| Phase                   | What it delivers                                         | Key risk                                      |
| ----------------------- | -------------------------------------------------------- | --------------------------------------------- |
| 1. Baseline and library | `ui/badge.tsx`, 4 before screenshots                     | shadcn CLI may add a stray `cn` dependency    |
| 2. Token `warning`      | `--warning` + `tokens.md`                                | `global.css` shared with practice-ui-cleanup  |
| 3. View                 | Page on `Card`/`Badge`, `MasteryGrid.astro`, scan 11 → 0 | Shade shifts; no layout shift allowed         |
| 4. States and gate      | `/dev/kitchen-sink-mastery` + screenshots                | N/A cells need explicit reasons               |
| 5. Guard                | `CLEANED_VIEWS`, `lint-staged`, `CLAUDE.md`              | Merge with practice's edits to the same files |

**Prerequisites:** `global.css` clean in `git status` before Phase 2; local Supabase and a test account for screenshots.
**Estimated effort:** ~2-3 sessions across 5 phases.

## Open Risks & Assumptions

- Phase 5 edits `check-hardcoded-ui.mjs`, `package.json` and `CLAUDE.md`, also edited by practice-ui-cleanup p5; merge, do not overwrite.
- DB failure behaviour on `/mastery` is not run-verified (research gap); verify during Phase 3 manual checks.

## Success Criteria (Summary)

- Scan on the cleaned files returns 0 and `npm run check:ui`, lint, `astro check`, build and smoke pass.
- `/mastery` looks the same in layout, with explained shade shifts, at desktop and 390 px; strength is readable in greyscale.
- The next agent is held to tokens by the check and the rule.
