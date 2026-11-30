# Starter leftovers and mobile Topbar — Plan Brief

> Full plan: `context/changes/starter-leftovers/plan.md`

## What & Why

HiraKana still shows the "10x Astro Starter" identity in the README (title, screenshot, clone URL), the favicon, the package name and the docs link of the missing-Supabase banner. The signed-in Topbar also overflows on a 390 px phone, pushing "Sign out" off the screen. Both were split out of the `landing-description` review (F6).

## Starting Point

`README.md`, `package.json`, `public/favicon.png` and `public/template.png` come unchanged from the starter bootstrap (`6c4acac`); `src/lib/config-status.ts:16` links to the starter repo. `src/components/Topbar.astro` is one non-wrapping row used only on the landing and its kitchen sink.

## Desired End State

No README, package file, `src/` or `public/` file names the starter (the smoke-test guard and course skills in `.claude/` keep it on purpose). The tab shows a "あ" icon in the app's purple on its dark background, the banner links to HiraKana's README, and on a phone the signed-in Topbar shows the email (ellipsis if long) on one row and all four controls on the next. Desktop looks as before.

## Key Decisions Made

| Decision          | Choice                                                         | Why (1 sentence)                                                                   |
| ----------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Favicon           | New `favicon.svg` with "あ" in `--primary` on `--background`; PNG deleted | Sharp at any size, matches name and palette, no designer needed.        |
| Mobile Topbar     | Two rows below `sm` (email truncated, links below), CSS only   | Everything stays visible and clickable without JS or a menu.                       |
| README depth      | Title, intro, clone URL and smoke-test note only; delete `template.png` | Removes every starter mention while keeping current docs intact.          |
| Banner docs link  | `github.com/cqb7q7c9fm-commits/HiraKana#supabase-configuration` | Instructions match this project (migrations, Worker secrets).                     |
| Package name      | `hirakana`, lockfile regenerated                               | Not user-visible, but the last starter name in tooling.                            |

## Scope

**In scope:** package name + lockfile, README header/intro/clone/smoke note, delete `template.png`, banner `docsUrl`, SVG favicon + Layout link, Topbar mobile layout, kitchen-sink long-email fixture, screenshots.

**Out of scope:** hamburger menu or hidden email, README product screenshot, rewriting other README sections, PNG/ICO/apple-touch fallbacks or manifest, signed-out Topbar, other pages' navigation.

## Architecture / Approach

Phase 1 is file-level cleanup closed by a single repo-wide grep. Phase 2 changes one Astro view with Tailwind responsive utilities and role tokens (`check:ui` stays green), shown in `/dev/kitchen-sink-landing` and proven by screenshots and the e2e suite, whose `auth.setup.ts:25` needs the Topbar "Dashboard" link visible after sign-in.

## Phases at a Glance

| Phase                        | What it delivers                                            | Key risk                                               |
| ---------------------------- | ----------------------------------------------------------- | ------------------------------------------------------ |
| 1. Remove starter leftovers  | No starter name, image, icon or link left in project files   | "あ" rendered by the system font may look off in the tab |
| 2. Topbar on mobile          | Two-row signed-in Topbar below 640 px, kitchen sink + screens | Breaking the e2e "Dashboard" link assertion            |

**Prerequisites:** local Supabase (Docker) for e2e; dev server for screenshots.
**Estimated effort:** ~1 session across 2 phases.

## Open Risks & Assumptions

- The GitHub repo is assumed public; if it is private, the banner link is a 404 for anyone without access.
- Safari versions without SVG favicon support show no icon (no PNG fallback by decision).
- The glyph uses the viewer's CJK font; fall back to an SVG path if it renders poorly.

## Success Criteria (Summary)

- `grep` for "starter" in README, package files, `src/` and `public/` finds nothing, and the tab shows the HiraKana icon.
- On a 390 px phone, a signed-in user sees and can use Sign out; desktop is unchanged.
- Lint, `astro check`, `check:ui`, Vitest, build and the e2e suite pass.
