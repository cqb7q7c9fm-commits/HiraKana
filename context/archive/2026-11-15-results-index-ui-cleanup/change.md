---
change_id: results-index-ui-cleanup
title: Results list UI cleanup (tokens and shared components)
status: archived
created: 2026-11-15
updated: 2026-11-15
archived_at: 2026-11-15T12:18:03Z
---

## Notes

10x-ui change. Contract:

- **View (one):** `src/pages/results/index.astro` (route `/results`). The detail view `src/pages/results/[id].astro` gets its own follow-up change (`results-detail-ui-cleanup`) and inherits the components from this one.
- **Token source:** `src/styles/global.css` (`:root`/`.dark`, published by `@theme inline`; cosmic palette, dark-only).
- **Variant:** existing design system. Extend it; no second `shadcn init`, no second palette. Reuse `Card`, `buttonVariants()`, `Badge`, `--success` as in dashboard/practice/hot-5/mastery.
- **Pre-audit scan:** 7 hard-coded hits in `index.astro` (17 across both results views); 0 imports from `components/ui`; 1 legacy `bg-cosmic`.
- **Gate:** dev-only kitchen sink `src/pages/dev/kitchen-sink-results.astro` with the 7-state matrix; screenshots in `screens/` (desktop + one mobile width).
- **Guardrail at the end:** add the cleaned files to `CLEANED_VIEWS` in `scripts/check-hardcoded-ui.mjs` and to `lint-staged` in `package.json`.

## Screenshots

All in `screens/` (1280 px desktop, 390 px mobile; local Supabase, throwaway accounts).

- Phase 1: `results-<before|after>-<list|empty>-<desktop|mobile>.png`, `results-after-focus-<back|row>-desktop.png`
- Phase 2, kitchen sink `/dev/kitchen-sink-results`: `kitchen-sink-results-<default|hover|focus|greyscale>-desktop.png`, `kitchen-sink-results-default-mobile.png`
- Phase 2, real page with a forced query failure (table renamed for a moment in local Supabase, then restored): `results-after-error-<desktop|mobile>.png`, HTTP 500

## Review triage and deferred

Review: `reviews/impl-review.md` (verdict APPROVED, phases 1-2).

- F1 fixed: row fraction has a visually hidden "Score" prefix (`sr-only`).
- F2 fixed: kitchen-sink back link points at `/dashboard`.
- F3 accepted: no long-label fixture. Labels come from two fixed enums; the 390 px kitchen-sink and list screenshots show no overflow.
- F4 accepted: `self-start` on the back link stays (the Card is `flex-col`, so without it the focus ring spans the card; same as `mastery.astro`).

Deferred (with reason):

- C6: cap of 20 sessions with no hint or pagination (`session-store.ts:196`) is a product decision.
- `hot-5.astro:40` back link lacks `self-start` (stretched focus ring); another change's file.
- F5: `score ?? 0` shows "0/10" for a null score; behaviour unchanged by this cleanup and null is not expected for completed sessions.
- F6 / shared components: `BackLink`/`PageShell` and an `ErrorNotice` shared by hot-5, results and mastery (error markup is now in `HotFiveList` and `ResultsList`); `mastery.astro:9-13` and `results/[id].astro:10-12` still return a bare-text 500. Left to `mastery-ui-cleanup` and `results-detail-ui-cleanup`.
- `results/[id].astro` gets its own change (`results-detail-ui-cleanup`).
