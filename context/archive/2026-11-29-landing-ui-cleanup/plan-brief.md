# Landing UI Cleanup — Plan Brief

> Full plan: `context/changes/landing-ui-cleanup/plan.md`

## What & Why

The landing page `/`, its top bar and the config banner that shows on every route are still built from palette and white-alpha classes, hand-built buttons/cards and hex values. This change puts them on the same token and component contract as the rest of the app, so the next agent stops copying legacy classes from the first screen a visitor sees.

## Starting Point

Dashboard, practice, hot-5, mastery and results are already cleaned and guarded by `check:ui`. `Welcome.astro` (20 scan hits), `Topbar.astro` (9) and `Banner.astro` (9) are not; `ui/button.tsx` breaks two written rules and `ui/LibBadge.astro` is unused. All tokens and the `Card`/`buttonVariants` components already exist.

## Desired End State

`/` looks the same in layout and copy with token colours: plain heading, shadcn-shaped CTAs, `Card` features, token-derived orbs and stars. The top bar and banner use tokens with visible focus. `/dev/kitchen-sink-landing` shows every state, and the guard, lint-staged and `CLAUDE.md` cover the cleaned files.

## Key Decisions Made

| Decision | Choice | Why | Source |
| --- | --- | --- | --- |
| `button.tsx` | Own phase 1: `ring-3`, `text-foreground` | Closes the only rule violation in `ui/`; visually neutral and easy to verify | Plan |
| `Banner` | Keep three variants, map to tokens, drop `<style>` | Keeps the API, matches `ui/badge` mapping | Plan |
| Star field | New `bg-stars` utility in `global.css` | Removes inline `rgba()` the same way `bg-cosmic` encodes a token gradient | Plan |
| Orbs | Token colours, scale sizes/blur | Arbitrary `[350px]`/`[120px]` are not allowed; decorative, checked in screenshots | Plan |
| Gradient heading | Plain `text-foreground` | Same decision as the results views | Plan |
| `Topbar` | Optional `user` prop | Lets the kitchen sink show signed-in state without a session | Plan |
| `LibBadge` | Delete | No importer | Plan |
| Auth, copy, nav links | Out of scope | Other agent / content, deferred | Plan |

## Scope

**In scope:** `Welcome`, `Topbar`, `Banner`, `ui/button.tsx`, `ui/LibBadge` removal, `bg-stars` utility, kitchen sink, guard, rule.

**Out of scope:** auth views, landing copy, `Topbar` navigation links, Polish banner message, destructive-button contrast, new tokens, light theme.

## Architecture / Approach

Contract before pixels: shared files first (so fallout is visible alone), then the views read tokens, then states and screenshots, then the guard. Shared guard files are touched only in the last phase and re-read first because the auth change edits them.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Shared UI fixes | `button.tsx` rule fixes, `LibBadge` removed | Shared component: verify no visual change |
| 2. Views from tokens | `Welcome`, `Topbar`, `Banner`, `bg-stars` | Orb blur/size differ after dropping arbitrary values |
| 3. States and gate | `/dev/kitchen-sink-landing`, screenshots | Previous change shipped without saved screenshots |
| 4. Guard and rule | `CLEANED_VIEWS`, lint-staged, `CLAUDE.md`, review | Collisions with the auth change in shared files |

**Prerequisites:** local Supabase for screenshots of the signed-in state; auth change may still be uncommitted in shared guard files.
**Estimated effort:** ~2 sessions across 4 small phases.

## Open Risks & Assumptions

- `--destructive` is a light red, so white text on the destructive button has low contrast; noted, not fixed here.
- The auth change edits `CLAUDE.md`, `package.json` and `check-hardcoded-ui.mjs` in parallel; Phase 4 re-reads and appends.

## Success Criteria (Summary)

- Scan on the cleaned landing files returns 0 (from 40); `check:ui` includes them.
- `/` is visually the same layout, keyboard focus is visible everywhere, no layout shift.
- Kitchen sink shows the full 7-state matrix with saved screenshots.
