---
change_id: results-index-ui-cleanup
title: Results list UI cleanup (tokens and shared components)
status: implementing
created: 2026-11-15
updated: 2026-11-15
archived_at: null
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
