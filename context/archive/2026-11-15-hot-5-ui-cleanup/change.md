---
change_id: hot-5-ui-cleanup
title: Hot 5 UI cleanup
status: archived
created: 2026-11-15
updated: 2026-11-15
archived_at: 2026-11-15T11:45:29Z
---

## Notes

UI change via /10x-ui (cleanup, not restyle). Follows `dashboard-ui-cleanup` (archived in `context/archive/2026-11-14-dashboard-ui-cleanup/`) and `practice-ui-cleanup`.

- **View:** `src/pages/hot-5.astro` (route `/hot-5`, protected in `src/middleware.ts`, linked from the dashboard). Data logic (`src/lib/hot-five.ts`, `getCharStats`) is out of scope.
- **Token source:** `src/styles/global.css` (`:root`/`.dark` + `@theme inline`, cosmic values; raw values in the archived `tokens.md`).
- **Contract variant:** existing design system, extended. No `shadcn init`, no second palette. Rule (`CLAUDE.md` `### UI`) and check (`scripts/check-hardcoded-ui.mjs` `CLEANED_VIEWS` + `lint-staged`) already exist; add `hot-5.astro` to both at the end.
- **Pre-audit:** 8 hard-coded scan hits in 1 file, 0 token-role classes, 0 imports from `src/components/ui/` (hand-built panel, rows and CTA link).
- **Open points for research:** (1) `Card` for panel/rows and `buttonVariants()` on a plain `<a>` for "Start practice" (`Button asChild` does not work in Astro); (2) architecture: bare-text 500 when Supabase is missing, no error handling if `getCharStats` fails; (3) 7-state matrix: loading is N/A (SSR), empty/error need real states; kitchen sink coverage.
- **Sequencing:** `practice-ui-cleanup` is still implementing and adds a `success` token; finish it before planning here to avoid colliding in `global.css`.

## Deferred

- **C5, shared back link:** the "← Back to dashboard" link is still copied per view (`hot-5.astro`, `mastery`, `practice`, `results`). Only the local link got `focus-visible`. A shared `BackLink` component belongs in its own change.
- **Copy:** dashboard says "Hot-5", the page title and heading say "Hot 5". Copy-only, the dashboard is another view.
- **Error state in other views:** `mastery.astro` and `results/index.astro` still throw on a failed `getCharStats`/load; they should copy the `HotFiveList` `failed` pattern.
