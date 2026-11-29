# Rules for AI

This file provides guidance to AI Agent when working with code in this repository.

## Commands

- `npm run dev` — start dev server (Cloudflare workerd runtime)
- `npm run build` — production build (SSR via `@astrojs/cloudflare`)
- `npm run preview` — preview production build
- `npm run lint` — ESLint with type-checked rules
- `npm run lint:fix` — auto-fix lint issues
- `npm run format` — Prettier (includes prettier-plugin-astro + prettier-plugin-tailwindcss)
- `npm run smoke` — dependency-free auth-flow smoke test (`scripts/smoke.mjs`) against a running server, `BASE_URL` env (default `http://localhost:4321`). It reads `SUPABASE_URL` / `SUPABASE_KEY` from `.env` for its direct-database steps. Run after dependency upgrades; CI runs it against the production preview with a local Supabase. It creates accounts and data, so never point it at production.
- `npm run smoke:prod` — post-deploy check of a deployed Worker (`scripts/smoke-prod.mjs`), `PROD_URL` env or first argument (no default). Writes no data: home without the missing-config banner, sign-in page, anonymous redirects, `/dev/*` 404, and one failed sign-in that must return `?error=invalid_credentials` (`not_configured` = secrets missing on the Worker, `unknown` = wrong key or Supabase unreachable). Status codes alone pass on a Worker deployed without secrets, so the banner and the sign-in probe are the real checks.
- `npm run deploy` — `npm run build && wrangler deploy && npm run smoke:prod`. Use it instead of a bare `wrangler deploy`; set `PROD_URL` first.

Pre-commit hooks: husky + lint-staged runs `eslint --fix` on `*.{ts,tsx,astro}` and `prettier --write` on `*.{json,css,md}`.

## Architecture

**Astro 7 SSR app** with React 19 islands, Tailwind 4, Supabase auth, and shadcn/ui components. Deployed to Cloudflare Workers.

### Rendering mode

Full server-side rendering (`output: "server"` in astro.config.mjs). All pages are server-rendered by default. API routes must export `const prerender = false`.

### Auth flow

- `src/lib/supabase.ts` — creates a Supabase SSR client using `@supabase/ssr` with cookie-based sessions. Uses `astro:env/server` for `SUPABASE_URL` and `SUPABASE_KEY` (server-only secrets declared in astro.config.mjs `env.schema`).
- `src/middleware.ts` — runs on every request, resolves the current user, attaches to `context.locals.user`. Redirects unauthenticated users away from routes listed in `PROTECTED_ROUTES` and signed-in users away from `/auth/signin` and `/auth/signup` (`AUTH_ROUTES`). Both lists and the match rules live in `src/lib/routes.ts` (shared with `scripts/smoke.mjs` and guarded by `routes.test.ts`); add any new protected page or auth-only page there (`/auth/confirm-email` and `/api/auth/*` stay reachable).
- API endpoints: `src/pages/api/auth/{signin,signup,signout}.ts`. Sign-in/sign-up validate the form with the zod schemas in `src/lib/auth.ts` and redirect back with `?error=<code>` (codes and fixed copy live in the same file); the pages render only `authErrorMessage(code)`. Never put `error.message` or user input in the URL or the alert.
- Auth pages: `src/pages/auth/{signin,signup,confirm-email}.astro`
- Protected page example: `src/pages/dashboard.astro`

### Key conventions

- **Path alias**: `@/*` maps to `./src/*` (tsconfig paths).
- **Astro components** for static content/layout; **React components** only when interactivity is needed.
- **Tailwind class merging**: use the `cn()` helper from `@/lib/utils` (clsx + tailwind-merge) for conditional/merged class names. Do not concatenate class strings manually.
- **shadcn/ui**: components live in `src/components/ui/`, "new-york" style variant. Install new ones with `npx shadcn@latest add [name]`.
- **API routes**: use uppercase `GET`, `POST` exports; validate input with zod.
- **Supabase migrations**: `supabase/migrations/` using naming format `YYYYMMDDHHmmss_short_description.sql`. Always enable RLS on new tables with granular per-operation, per-role policies.
- **React**: no Next.js directives ("use client" etc.). Extract hooks to `src/components/hooks/`.
- **Services/helpers** go in `src/lib/` (or `src/lib/services/` for extracted business logic).
- **Shared types** (entities, DTOs) go in `src/types.ts`.

### UI

- **Tokens**: values live in `src/styles/global.css` (`:root`/`.dark`, published by `@theme inline`). The app is dark-only (cosmic palette); raw values and their source are in `context/archive/2026-11-14-dashboard-ui-cleanup/tokens.md`. `--success` (green) covers correct/saved states (`text-success`, `border-success`, `bg-success/30`); its source and the literal-to-role mapping are in the archived `practice-ui-cleanup` change (`tokens.md`). `--warning` is the medium-strength colour of the mastery view (`text-warning`, `border-warning/40`, `bg-warning/20`); its source and the literal-to-role mapping are in the archived `mastery-ui-cleanup` change (`context/archive/2026-11-15-mastery-ui-cleanup/tokens.md`).
- **Components**: check `src/components/ui/` before creating one; add missing ones with `npx shadcn@latest add <name>`. Selectable choices and answer options use `ui/choice-button` (variants `default`/`selected`/`correct`/`wrong`/`dimmed`); do not hand-build them. Loading indicators inside buttons use `ui/spinner`. Status markers use `ui/badge` (variants `default`/`secondary`/`success`/`warning`/`destructive`/`muted`; `destructive` keeps `text-foreground` text); do not hand-build them. Use `ring-3`, not `ring-[3px]`, for focus rings. After the CLI runs, check that the new file imports `cn` from `@/lib/utils` and that `package.json` gained no stray `cn` dependency (the CLI has generated both).
- **No literal colours, palette classes or arbitrary values in views** (`bg-purple-600`, `text-blue-100/80`, `w-[123px]`, hex/rgb): use role tokens (`bg-card`, `text-muted-foreground`, `bg-primary`, `border-border`). Do not pass palette classes to `Button` through `className`.
- **Buttons/links in `.astro`**: `Button asChild` does not work from Astro (children arrive as a static wrapper), so use `buttonVariants()` from `@/components/ui/button` on a plain `<a>`/`<button>`. React components get `className`, Astro elements get `class`/`class:list`.
- **Visual gate**: `/dev/kitchen-sink` (dashboard), `/dev/kitchen-sink-practice` (practice flow on fixtures), `/dev/kitchen-sink-hot-5` (Hot 5 list, empty and error), `/dev/kitchen-sink-mastery` (mastery gate: `MasteryGrid` on fixtures), `/dev/kitchen-sink-results` (results list: `ResultsList`, mixed, empty and error), `/dev/kitchen-sink-results-detail` (result detail: `ResultDetail`, found, perfect, not found and error) `/dev/kitchen-sink-auth` (auth screens: fields default/error/hint/disabled, server error, submit states, both confirm-email variants) and `/dev/kitchen-sink-landing` (landing: `Topbar` signed in/out, `Banner` variants; the config `Banner` uses role tokens) are dev only (404 in production) and show the 7-state matrix; screenshots live in `context/changes/<change-id>/screens/`. Views that load data render failures in-layout (see `src/components/HotFiveList.astro` and `src/components/results/ResultsList.astro`, `failed` prop: `role="alert"`, `text-destructive`, a retry link, HTTP 500) instead of a bare-text 500.
- **Check**: `npm run check:ui` scans the views listed in `scripts/check-hardcoded-ui.mjs` (`CLEANED_VIEWS`) and runs on commit via lint-staged. Add a view to that list, and to `lint-staged` in `package.json`, when you clean it. Other views still contain legacy `bg-cosmic`/palette classes (deferred in `context/archive/2026-11-14-dashboard-ui-cleanup/research.md`, charge C5); do not copy them into new code.

### Environment

- Node.js v26.13.0 (see `.nvmrc`)
- Env vars: `SUPABASE_URL`, `SUPABASE_KEY` (copy `.env.example` to `.env` for Node, or `.dev.vars` for Cloudflare local dev)
- Local Supabase: `npx supabase start` (requires Docker)
- Cloudflare local dev: secrets go in `.dev.vars` (gitignored)
- Deploy: `PROD_URL=https://hirakana.yaris1981.workers.dev npm run deploy` (production Worker `hirakana`; the URL is also in `.env.example`) (requires Cloudflare account + `wrangler` auth; secrets live in the Worker via `npx wrangler secret put`, CI's GitHub secrets only feed the build). A bare `npx wrangler deploy` skips the post-deploy check.

## CI

GitHub Actions workflow (`.github/workflows/ci.yml`) runs on every push and PR to `main`, with Node taken from `.nvmrc`. Two jobs run in parallel:

- `ci` — `astro sync`, `npm run lint`, `astro check`, `npm run check:session`, `npm run check:ui`, `npm test` (Vitest), `npm run build`. Requires `SUPABASE_URL` and `SUPABASE_KEY` repository secrets for the build step.
- `smoke` — starts local Supabase (CLI pinned, job timeout 15 min), builds, serves the production preview and runs `npm run smoke`, then stops that preview and runs the Playwright e2e suite on the same local Supabase (the e2e user is created through GoTrue; a failed run uploads the `playwright-report` artifact). Generates its own Supabase values, so it needs no repository secrets. It fails explicitly, and prints the preview log, when the preview never answers.

Deployment is not part of CI: it is a manual `npm run deploy`, and a green CI proves nothing about the Worker's own secrets. The post-deploy check (`smoke:prod`) is therefore advisory; it only runs when you use `npm run deploy` or call it yourself.
