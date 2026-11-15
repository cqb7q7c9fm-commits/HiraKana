---
change_id: mastery-ui-cleanup
title: Mastery UI cleanup
status: archived
created: 2026-11-15
updated: 2026-11-15
archived_at: 2026-11-15T11:56:22Z
---

## Notes

UI change via /10x-ui (cleanup, not restyle). Follows `dashboard-ui-cleanup` (archived) and runs alongside `practice-ui-cleanup` (another agent works there; do not touch `src/components/practice/`, `practice.astro` or its `plan.md`).

- **View:** `src/pages/mastery.astro` (single Astro page, no React islands).
- **Token source:** `src/styles/global.css` (`:root`/`.dark` + `@theme inline`, cosmic values; `--success` added by practice-ui-cleanup p2). Raw values: `context/archive/2026-11-14-dashboard-ui-cleanup/tokens.md` and `context/archive/2026-11-14-practice-ui-cleanup/tokens.md`.
- **Contract variant:** existing design system, extended. No `shadcn init`, no second palette. Rule and check already exist (`CLAUDE.md` `### UI`, `scripts/check-hardcoded-ui.mjs` `CLEANED_VIEWS`, `lint-staged`); extend them with the cleaned files.
- **Pre-audit:** 11 hard-coded scan hits in `mastery.astro`, 0 token-role classes, 0 imports from `ui/`. `/mastery` is in `PROTECTED_ROUTES`.
- **Preliminary charges (to confirm in research):** (1) strength map `STRENGTH` (lines 14-19) uses green/amber/red/white palette classes; `strong`→success, `weak`→destructive, `medium` (amber) has no token (decide `--warning` vs existing roles); symbols ▲◆▼○ already carry meaning besides colour. (2) Page surface (l.29) and group sections (l.49) hand-built instead of `Card`; strength markers may need a `Badge` (`npx shadcn@latest add badge`; check `ui/` first). (3) purple back-link (l.30). (4) gradient h1 (l.33) → plain `text-foreground`. (5) architecture: empty state for a user with no stats, raw-text 500 response (l.11).
- **Coordination:** a new `--warning` token or `Badge` touches `global.css`/`ui/`, shared with practice-ui-cleanup; agree before the token phase.
