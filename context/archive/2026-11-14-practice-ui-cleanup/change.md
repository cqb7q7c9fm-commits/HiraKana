---
change_id: practice-ui-cleanup
title: Practice UI cleanup
status: archived
created: 2026-11-14
updated: 2026-11-15
archived_at: 2026-11-15T11:33:34Z
---

## Notes

UI change via /10x-ui (cleanup, not restyle). Follows `dashboard-ui-cleanup` (archived in `context/archive/2026-11-14-dashboard-ui-cleanup/`).

- **View:** `src/pages/practice.astro` plus its React components in `src/components/practice/` (PracticeApp, SetupStep, QuestionStep, SummaryStep, SyncBanner), treated as one screen.
- **Token source:** `src/styles/global.css` (`:root`/`.dark` + `@theme inline`, cosmic values set by the previous change; raw values in the archived `tokens.md`).
- **Contract variant:** existing design system, extended. Do not run `shadcn init` and do not fork a second palette. Rules and check already exist: `CLAUDE.md` `### UI` block, `scripts/check-hardcoded-ui.mjs` (`CLEANED_VIEWS`) and the `lint-staged` entry must be extended with the cleaned files.
- **Pre-audit:** 36 hard-coded scan hits in 5 files (practice.astro 2, SetupStep 10, QuestionStep 10, SummaryStep 9, SyncBanner 5, PracticeApp 0), 0 token-role classes. `Button` is imported in 4 files but overridden with palette classes each time.
- **Open decisions for the plan:** (1) add a `success` token (none exists; only `--destructive`) and show correct/wrong answers by more than colour; (2) the hand-built choice buttons in SetupStep/QuestionStep (selected state `border-purple-300 bg-purple-500/40`, custom radiogroup keyboard handling via `useRadioGroup`) as a shared component or a token-based local variant; (3) kitchen sink coverage for practice states (answered correct/wrong, disabled, sync error).
- **Known limitation to respect:** `dark:` variants in `ui/button.tsx` are inert (`<html>` never gets `dark`); see archived `tokens.md`.
