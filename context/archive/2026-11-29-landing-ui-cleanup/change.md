---
change_id: landing-ui-cleanup
title: Landing UI cleanup
status: archived
created: 2026-11-29
updated: 2026-11-29
archived_at: 2026-11-29T13:58:00Z
---

## Notes

<!-- Free-form notes for this change: links, ad-hoc context, decisions that don't belong in research/frame/plan. -->

Audit (10x-ui pre-audit, 2026-11-15): view = landing `/` (`src/pages/index.astro`, `Welcome.astro`, `Topbar.astro`); token source = `src/styles/global.css` (existing shadcn system, extend, no second `shadcn init`).
Candidate charges: Welcome (20 scan hits, gradient heading :22, arbitrary px sizes :7-14, rgba :14), Topbar (9 hits), Banner.astro (hex literals :28-33, rendered by Layout.astro:23 on every route), dead ui/LibBadge.astro (unused), ui/button.tsx (`text-white` :14, `ring-[3px]` :8; shared, maybe a separate phase). Not in scope: auth views (other agent).

- Phase 2 note: the code of phase 2 (global.css `bg-stars`, Welcome, Topbar, Banner) was committed inside `88cc120 chore: set up Playwright E2E` — another session committed while these files were staged. `0356d5b` carries only the Progress ticks. Screenshots for 2.5 (`screens/`) were not saved; 2.5 stays open.
- Phase 4 note: the guard files of phase 4 (`check-hardcoded-ui.mjs`, `package.json` lint-staged, `CLAUDE.md`) were committed inside `8a0817c docs(test-plan): add e2e cookbook pattern (6.3)` — another session committed while they were staged. History was not rewritten.
- Screenshots (captured 2026-11-29, `screens/`): `landing-before-signedout-{desktop,mobile}.png` (from 4cc8629, before the views), `landing-after-signedout-{desktop,mobile}.png`, `kitchen-sink-landing-{default-desktop,default-mobile,hover-desktop,focus-desktop,focus-mobile,error-desktop}.png`. Not captured: signed-in `/` and the real banner with `SUPABASE_URL` unset (both are shown by the kitchen sink instead).
- Differences before/after on `/`: heading is plain `text-foreground` (no blue-purple gradient); Topbar links are muted grey instead of purple; Sign In/Sign Up use the shared button (h-10, 93px wide) instead of the hand-built 50px-high buttons, so the hero is 10px shorter and the feature cards sit 10px higher; feature cards are brighter (`--card` 10% white vs 5%); orbs are tighter (blur-3xl instead of 100-140px) but the same colours. No other layout shift.

### Deferred (impl-review 2026-11-29)

- `Topbar` navigation lists Dashboard, Practice and Results only (no Hot 5 or Mastery): content/navigation, not UI contract.
- The missing-config message in `src/lib/config-status.ts` is in Polish while the app is English: copy, out of scope.
- Destructive button: `--destructive` is a light red and `text-foreground` (formerly `text-white`) has low contrast on it: pre-existing token value, to be handled in a token change.
- Fixed in review: kitchen-sink feature-card fixture relabelled "(simplified)"; redundant `text-muted-foreground` removed from two `Topbar` spans.
