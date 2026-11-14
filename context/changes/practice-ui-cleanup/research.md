---
date: 2026-11-14T22:20:37+01:00
researcher: Claude (Sonnet 5.5)
git_commit: 8e35f56954868da89483273c2746abd1b04c56e7
branch: main
repository: HiraKana
topic: "Audit of the /practice screen (practice.astro + src/components/practice/*) against the design-system contract (10x-ui)"
tags: [research, ui, practice, tokens, shadcn, tailwind, states]
status: complete
last_updated: 2026-11-14
last_updated_by: Claude (Sonnet 5.5)
---

# Research: /practice vs the design-system contract

**Date**: 2026-11-14T22:20:37+01:00
**Git Commit**: 8e35f56 (main, working tree clean at session start)

## Research Question

Which charges (missing tokens, missing shared component, accidental architecture) apply to the `/practice` screen, in both directions (source → views, view → source), so `/10x-plan` can phase a cleanup (not a restyle)? The screen is `src/pages/practice.astro` plus its five React components in `src/components/practice/`, treated as one view.

## Summary

The token layer and the shared `Button`/`Card` exist (from `dashboard-ui-cleanup`), but the practice screen reads none of the token roles. The scan (10x-ui regex) hits **36 lines in 5 of the 6 files** and the screen contains **0 token-role classes**. Four files import `Button`; each of the 5 `Button` call sites (`SetupStep.tsx:135`, `QuestionStep.tsx:98`, `SummaryStep.tsx:89,98`, `SyncBanner.tsx:25`) overrides it with palette classes. Three places hand-build the same "choice button". There is **no `success` token** (only `--destructive`), yet correct-answer and "Saved" states use green. Correct/wrong answers are **not** colour-only (icons plus screen-reader text), so no semantics change is needed for that. Evidence was read locally and in full for all 6 view files, the practice hooks `usePracticeSession.ts`, `useRadioGroup.ts` and `charStats.ts`, `middleware.ts` and `global.css`; the scope is one screen, so no sub-agents were used.

Corrections to the pre-audit message: (a) the earlier hint that correct/wrong might be "colour only" is wrong for this code (`QuestionStep.tsx:72-76,85-86,91`); (b) there is an extra, previously unmentioned blocker for the check script (charge C4).

## Detailed Findings

### Source → views

- Token values: `src/styles/global.css` (`:root, .dark` cosmic values; `@theme inline` publishes them). Values and sources: `context/archive/2026-11-14-dashboard-ui-cleanup/tokens.md`.
- Token-role utilities (`bg|text|border-` + background/foreground/card/primary/muted/accent/secondary/destructive) are used by none of the 6 practice files (grep over `src/pages/practice.astro` and `src/components/practice/*.tsx`: 0 matches).
- `Button` is imported by 4 files: `SetupStep.tsx:4`, `QuestionStep.tsx:4`, `SummaryStep.tsx:5`, `SyncBanner.tsx:1`. `Card` is imported by none.
- Roles with **no token today**: `success` (green). `--destructive` exists (`global.css`, `oklch(0.704 0.191 22.216)`). There is no token for a "selected" surface; `--primary`, `--ring`, `--secondary` (white 10%) and `--accent` (white 20%) are the closest roles.
- `ui/` contains `button.tsx`, `card.tsx`, `LibBadge.astro`. `package.json` has one Radix package, `@radix-ui/react-slot` (`package.json:23`); adding shadcn `radio-group` or `toggle-group` would add a new npm dependency.

### View → source (literal → role that should cover it)

Scan hits by line (lines with at least one hit):

- `practice.astro:8` surface `rounded-2xl border border-white/10 bg-white/10 p-6 text-white backdrop-blur-xl` → `Card` (`bg-card`, `border`, `text-card-foreground`); `practice.astro:9` back-link `text-purple-300 hover:text-purple-100` (no link token; `text-primary`/`text-muted-foreground` candidates).
- `SetupStep.tsx:42,86` label `text-blue-100/80` → `text-muted-foreground`; `:129` gradient heading `from-blue-200 to-purple-200 bg-clip-text` → `text-foreground` (the choice already made for the dashboard); `:137` Start button `bg-purple-600 text-white hover:bg-purple-500` overriding `Button` → default variant.
- `SetupStep.tsx:57-60,106-109` selected/unselected choice buttons: `border-purple-300 bg-purple-500/40 text-white` vs `border-white/20 bg-white/5 text-blue-100/80 hover:bg-white/15`, plus `focus-visible:ring-[3px] focus-visible:ring-purple-300/60`. The two class strings are identical in both groups (`:58-60` vs `:107-109`).
- `QuestionStep.tsx:37,42,88` text `blue-100/70`, `white`, `blue-100/80`; `:64-69` option buttons (default `border-white/20 bg-white/10 text-white hover:bg-white/20`; answered-other `border-white/10 bg-white/5 text-white/50`; correct `border-green-300 bg-green-500/30 ring-2 ring-green-300`; wrong `border-red-300 bg-red-500/30 ring-2 ring-red-300`); `:85` result text `text-green-200`/`text-red-200`; `:101` Next button override.
- `SummaryStep.tsx:57` gradient heading; `:61` `text-white`; `:68` `text-green-200`; `:71,81` `text-blue-100/80`; `:76` row `border-white/10 bg-white/5`; `:91` primary override; `:101` outline override `border-white/20 bg-white/10 … hover:text-white`; `:109` link `text-purple-300 hover:text-purple-100`.
- `SyncBanner.tsx:15` `text-blue-100/70`; `:16` `text-green-200`; `:18` `text-red-200`; `:21` `hover:text-red-100`; `:29` Retry override `border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white`.
- `PracticeApp.tsx`: 0 hits (no styling; it only switches steps, `PracticeApp.tsx:11-55`).

Mapping caveat (observed): there is no exact token for `bg-white/5` (nearest: `--secondary`/`--muted` white 10%), for `text-blue-100/80` (`--muted-foreground` is 70%), for `purple-300` borders (`--ring` is purple-400), or for green/red shades (`--destructive` is a lighter red than `red-300`). Any mapping shifts shades slightly; `check` must be visual (before/after screenshots), not grep only.

### Choice buttons (shared-component evidence)

- Hand-built selected/unselected buttons exist in 3 places: `SetupStep.tsx:47-65` (`ChoiceGroup`), `SetupStep.tsx:96-114` (`GroupChoice`), `QuestionStep.tsx:56-77` (answer options, different class set). None uses `Button`.
- Keyboard behaviour is custom: `useRadioGroup.ts:7-49` implements roving tabindex, arrows, Home/End for `role="radio"` buttons (`SetupStep.tsx:50-52,99-101`). Replacing it with Radix `RadioGroup` would change that code and add a dependency; a local component that keeps the hook would not.
- The answer options in `QuestionStep` are plain `button`s with `disabled={answered}` (`QuestionStep.tsx:59`); they have no `disabled:` styling from `Button`, only the per-state class strings above.

### Interaction states (7-state matrix inputs)

- default: all views styled by literals today.
- hover: literal `hover:bg-white/15|20` in choice/option buttons; `Button` overrides keep literal hover colours.
- focus-visible: choice and option buttons use their own `ring-[3px] ring-purple-300/60` (`SetupStep.tsx:57,106`, `QuestionStep.tsx:64`), not `--ring`. `Button` keeps `ring-ring/50` where not overridden.
- disabled: Start/Practice again use `Button disabled={starting}` (`SetupStep.tsx:138`, `SummaryStep.tsx:92`); option buttons use `disabled={answered}` with a manual faded look (`QuestionStep.tsx:59,66-67`).
- error: sync failure is shown by `SyncBanner.tsx:17-35` as text plus Retry or a sign-in link (text, not colour only). Start cannot fail visibly: `fetchCharStats` never throws and returns an empty map on any failure (`charStats.ts:23-28`), so setup has no error state to render.
- empty: the "Characters to review" list is replaced by "Perfect session!…" when there are no mistakes (`SummaryStep.tsx:67-69`); no other list can be empty.
- loading: after pressing Start the button is disabled while stats load, with a timeout of 2500 ms (`charStats.ts:4`, `usePracticeSession.ts:36-43`); no label, spinner or skeleton is shown on the observed path (`SetupStep.tsx:135-145`). Sync "Saving…" is text only (`SyncBanner.tsx:15`).
- Correct/wrong feedback uses icons (`QuestionStep.tsx:72-73`), screen-reader text (`:75-76,91`) and the words "Correct"/"Incorrect" (`:86`), so it does not depend on colour alone.

### Entry points (architecture)

- `/practice` is in `PROTECTED_ROUTES` (`middleware.ts:5`); an unauthenticated request is redirected to `/auth/signin` (`middleware.ts:19-23`). From a direct link the page renders `PracticeApp` with `client:load` (`practice.astro:11`).
- `/api/practice/*` is intentionally not protected by the redirect and answers 401 JSON (`middleware.ts:4`); the client turns that into `sessionExpired` and a "Sign in again" link (`SyncBanner.tsx:19-23`); the exact 401 handling inside `useAnswerSync.ts` was not read in this research.
- Agent rules: `CLAUDE.md` has the `### UI` block from the previous change; no rule encourages one-off values. `context/foundation/lessons.md` (1 entry, per-user rows) has nothing about UI.

### Check script and hook (guard evidence)

- `scripts/check-hardcoded-ui.mjs` lists `CLEANED_VIEWS` (`dashboard.astro`, `dev/kitchen-sink.astro`) and `package.json` has a `lint-staged` glob for them; the practice files are in neither.
- The script's arbitrary-value pattern `-\[-?[0-9.]+(px|rem|em|vh|vw|%)\]` matches `ring-[3px]`. Run on `SetupStep.tsx` it reports lines 57 and 106 (each also contains `ring-purple-300`); lines 57/106 and `QuestionStep.tsx:64` use `ring-[3px]`. Replacing only the purple ring colour would leave those lines failing; the cleaned files would need a non-arbitrary ring width (a Tailwind 4 `ring-<n>` utility, not verified in this research) or an explicit allowance in the script. `ui/button.tsx` also contains `ring-[3px]` but is not a cleaned view.

## Charges

| #   | Category                             | Evidence (file:line)                                                                                                                                                                                                                  | User impact                                                                                                 | Fix / phase                                                                                                                           |
| --- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | Missing tokens                       | scan hits on 36 lines in 5 files (list above); no `success` token; `QuestionStep.tsx:68-69,85`, `SyncBanner.tsx:16,18`, `SummaryStep.tsx:68`                                                                                          | Theme/token changes never reach the main practice flow; green/red states can drift from the rest of the app | Phase 2: add `--success` (+ foreground if needed) to `:root, .dark` and `@theme inline`; Phase 3-4: views read role tokens            |
| C2  | Missing shared component             | choice buttons hand-built 3 times: `SetupStep.tsx:47-65,96-114`, `QuestionStep.tsx:56-77`; `Button` overridden with palette classes at `SetupStep.tsx:137`, `QuestionStep.tsx:101`, `SummaryStep.tsx:91,101`, `SyncBanner.tsx:29`     | Inconsistent focus ring (own purple-300, not `--ring`); one change to the selected style needs 3 edits      | Phase 1/3: shared choice component in `ui/` (keeping `useRadioGroup`) or token-only local variant; `Button` without palette overrides |
| C3  | Accidental architecture (states)     | loading gap at `SetupStep.tsx:135-145` / `charStats.ts:4,25-28` (disabled Start for up to 2500 ms, no feedback); `practice.astro:8` hand-built surface instead of `Card`; heading gradients `SetupStep.tsx:129`, `SummaryStep.tsx:57` | A silent disabled button for up to 2.5 s looks broken; headings differ from the dashboard                   | Phase 3/4: `Card` surface, plain `text-foreground` headings, loading label/indicator decision (see Open Questions)                    |
| C4  | Accidental architecture (rule/check) | `check-hardcoded-ui.mjs` matches `ring-[3px]` (run on `SetupStep.tsx`: lines 57, 106); practice files not in `CLEANED_VIEWS` or `lint-staged`                                                                                         | A cleaned file could still fail the hook, or the hook would not cover the screen                            | Phase 5: ring-width decision, extend `CLEANED_VIEWS` + `lint-staged` with the 6 files, kitchen-sink coverage                          |
| C5  | Missing tokens (shared)              | back-links `text-purple-300 hover:text-purple-100`: `practice.astro:9` and `SummaryStep.tsx:109` (in scope); same literal in `hot-5.astro:22`, `mastery.astro:28`, `results/index.astro:17`, `Topbar.astro` (other views)             | Practice links stay off-theme; other views keep the legacy style                                            | In scope: the 2 practice links. **Deferred**: the 4 occurrences in other views (one view per change)                                  |

## Code References

- `src/pages/practice.astro:7-13` - page surface, back-link, `PracticeApp client:load`
- `src/components/practice/PracticeApp.tsx:7-55` - step switch, no styling
- `src/components/practice/SetupStep.tsx:34-71,82-120,122-148` - ChoiceGroup, GroupChoice, Start button
- `src/components/practice/QuestionStep.tsx:51-80,82-95,97-107` - options, feedback text, Next button
- `src/components/practice/SummaryStep.tsx:51-114` - heading, score, mistakes list, actions, history link
- `src/components/practice/SyncBanner.tsx:12-39` - pending/saved/failed states
- `src/components/hooks/useRadioGroup.ts:7-49` - roving-tabindex keyboard behaviour
- `src/components/hooks/charStats.ts:4,23-28`, `usePracticeSession.ts:34-43` - stats timeout, start flow
- `src/middleware.ts:4-5,19-23` - protected-route redirect, 401 JSON note
- `scripts/check-hardcoded-ui.mjs:8,14-23` - cleaned list, regex including arbitrary values

## Architecture Insights

- All six view files are props-driven (`SetupStep`, `QuestionStep`, `SummaryStep`, `SyncBanner` take plain props; `PracticeApp` is the only one using the session hook). A kitchen sink can therefore render each step with fixture props without a session or a login; this was not tried in this research.
- Contract variant confirmed: existing design system, extended. No `shadcn init`; the needed additions are a token (`success`) and possibly one `ui/` component.
- The previous change's known limitation applies: `dark:` variants in `button.tsx` are inert because `<html>` never gets `dark` (archived `tokens.md`, "Known limitation"); an `outline` Button renders as an opaque `bg-background` fill, which differs from the translucent look used here today.

## Historical Context (from prior changes)

- `context/archive/2026-11-14-dashboard-ui-cleanup/research.md` and `plan.md` - same contract applied to `/dashboard`: tokens in `:root`, `Card` + `buttonVariants`, plain `text-foreground` heading instead of the gradient, kitchen sink + screenshots + check script. The correction made there still applies: `Button asChild` does not work from `.astro`, so `buttonVariants` is used on plain elements (not relevant inside React files, where `Button asChild` works).
- Same change, charge C5 (deferred there): `bg-cosmic` and the purple back-links in other views, which this screen's links belong to.
- `context/archive/2026-11-14-dashboard-ui-cleanup/reviews/impl-review.md` F2: the check script's accepted limitations; F1: the inert `dark:` variants.

## Related Research

- `context/archive/2026-11-14-dashboard-ui-cleanup/research.md` (see above). No other UI research exists.

## Open Questions

1. **`success` token (blocks Phase 2):** names and values for the green roles (state border/background/text, "Saved" text, "Perfect session" text). Green shades used today: `green-200` (text), `green-300` (border/ring), `green-500/30` (background).
2. **Choice component (blocks Phase 3):** (a) a local `ui/` component with token classes that keeps `useRadioGroup` (no new dependency), (b) token classes edited in place in the 3 sites (3 copies stay), or (c) Radix `RadioGroup`/`ToggleGroup` (new dependency and a change to keyboard code, so the participant must decide per the 10x-ui contract).
3. **Selected/unselected shades:** accept a small shade shift (e.g. selected → `border-ring bg-primary/40`, unselected → `bg-secondary/…`) verified by before/after screenshots, or add a dedicated token.
4. **Loading feedback on Start:** keep the silent disabled button (no behaviour change) or add a label/indicator while stats load (a small behaviour change in `SetupStep.tsx`).
5. **Ring width:** replace `ring-[3px]` with a non-arbitrary utility in the cleaned files, or teach the check script to allow it.
6. **Kitchen sink:** extend `/dev/kitchen-sink` with the practice steps (fixtures) or add a second dev page; the existing page is dashboard-specific.
7. **Not inspected:** the 401 handling inside `useAnswerSync.ts`, and how the screen looks on real sessions (answered/summary) in screenshots; the plan needs a way to drive a session for before/after screenshots.
