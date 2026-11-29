---
change_id: landing-ui-cleanup
title: Landing UI cleanup
status: implementing
created: 2026-11-29
updated: 2026-11-29
archived_at: null
---

## Notes

<!-- Free-form notes for this change: links, ad-hoc context, decisions that don't belong in research/frame/plan. -->

Audit (10x-ui pre-audit, 2026-11-15): view = landing `/` (`src/pages/index.astro`, `Welcome.astro`, `Topbar.astro`); token source = `src/styles/global.css` (existing shadcn system, extend, no second `shadcn init`).
Candidate charges: Welcome (20 scan hits, gradient heading :22, arbitrary px sizes :7-14, rgba :14), Topbar (9 hits), Banner.astro (hex literals :28-33, rendered by Layout.astro:23 on every route), dead ui/LibBadge.astro (unused), ui/button.tsx (`text-white` :14, `ring-[3px]` :8; shared, maybe a separate phase). Not in scope: auth views (other agent).

- Phase 2 note: the code of phase 2 (global.css `bg-stars`, Welcome, Topbar, Banner) was committed inside `88cc120 chore: set up Playwright E2E` — another session committed while these files were staged. `0356d5b` carries only the Progress ticks. Screenshots for 2.5 (`screens/`) were not saved; 2.5 stays open.
