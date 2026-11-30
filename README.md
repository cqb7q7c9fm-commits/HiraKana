<img src="./public/logo.png" alt="HiraKana logo" width="96" height="96" />

# HiraKana

Learn hiragana and katakana by recognition: see a character, pick its romaji, or the other way round. Characters you get wrong come back more often, and every session is saved to your account so you can follow your mastery of each group, your five hardest characters and your past results.

## Tech Stack

- [Astro](https://astro.build/) v7 - Modern web framework with server-first rendering
- [React](https://react.dev/) v19 - UI library for interactive components
- [TypeScript](https://www.typescriptlang.org/) v6 - Type-safe JavaScript
- [Tailwind CSS](https://tailwindcss.com/) v4 - Utility-first CSS framework
- [Supabase](https://supabase.com/) - Authentication and backend-as-a-service
- [Cloudflare Workers](https://workers.cloudflare.com/) - Edge deployment runtime

## Prerequisites

- Node.js v26.13.0 (as specified in `.nvmrc`)
- npm (comes with Node.js)

## Getting Started

1. Clone the repository:

```bash
git clone https://github.com/cqb7q7c9fm-commits/HiraKana.git
cd HiraKana
```

2. Install dependencies:

```bash
npm install
```

3. Set up Supabase and configure environment variables — see [Supabase Configuration](#supabase-configuration) below.

4. Create a `.dev.vars` file for local Cloudflare dev secrets:

```bash
cp .env.example .dev.vars
```

5. Run the development server:

```bash
npm run dev
```

## Available Scripts

- `npm run dev` - Start development server (Cloudflare workerd runtime)
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint with type-checked rules
- `npm run lint:fix` - Auto-fix ESLint issues
- `npm run format` - Run Prettier
- `npm run smoke` - Smoke test the auth flow against a running server (`BASE_URL`, defaults to `http://localhost:4321`)

## Project Structure

```md
.
├── src/
│ ├── layouts/ # Astro layouts
│ ├── pages/ # Astro pages
│ │ └── api/ # API endpoints
│ ├── components/ # UI components (Astro & React)
│ └── assets/ # Static assets
├── public/ # Public assets
├── wrangler.jsonc # Cloudflare Workers config
```

## Supabase Configuration

This project uses [Supabase](https://supabase.com/) for authentication. Environment variables are declared via Astro's `astro:env` schema and are treated as **server-only secrets** — they are never exposed to the client.

### First-time setup (local, no cloud project needed)

Requires [Docker](https://www.docker.com/) and ~7 GB RAM.

1. Create your `.env` file:

```bash
cp .env.example .env
```

2. Initialize the local Supabase project (creates a `supabase/` config folder):

```bash
npx supabase init
```

3. Start the local stack (downloads Docker images on first run):

```bash
npx supabase start
```

4. Copy the credentials printed by the CLI into your `.env` and `.dev.vars`:

```
SUPABASE_URL=http://127.0.0.1:54421
SUPABASE_KEY=<anon key from CLI output>
```

5. To stop the stack when done:

```bash
npx supabase stop
```

The local Studio UI is available at `http://localhost:54423`.

The app stores practice data in `practice_sessions` and `session_answers`; the schema lives in `supabase/migrations/` (`npx supabase start` applies it locally). For a hosted Supabase project, apply the migrations there BEFORE deploying code that needs them.

### Using a cloud Supabase project instead

If you prefer to use a hosted Supabase project, add these variables to your `.env` and `.dev.vars` files:

| Variable       | Description                                                |
| -------------- | ---------------------------------------------------------- |
| `SUPABASE_URL` | Project URL from Supabase dashboard → Settings → API       |
| `SUPABASE_KEY` | `anon` public key from Supabase dashboard → Settings → API |

```
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_KEY=<anon-key>
```

### Email confirmation in local development

By default Supabase requires email confirmation before a user can sign in. To skip this during local development:

1. Open the Supabase dashboard for your project
2. Go to **Authentication → Email → Confirm email**
3. Toggle it **off**

Users can then sign in immediately after sign-up without clicking a confirmation link.

### Auth routes

| Route                 | Description                                                             |
| --------------------- | ----------------------------------------------------------------------- |
| `/auth/signin`        | Email/password sign-in form                                             |
| `/auth/signup`        | Email/password sign-up form                                             |
| `/auth/confirm-email` | Post-signup "check your inbox" page                                     |
| `/dashboard`          | Example protected page (redirects to `/auth/signin` if unauthenticated) |

Route protection is handled in `src/middleware.ts`, driven by the lists in `src/lib/routes.ts`. Add new protected pages to `PROTECTED_ROUTES` there to require authentication.

## Deployment

This project deploys to [Cloudflare Workers](https://workers.cloudflare.com/).

1. Build the project:

```bash
npm run build
```

2. Set `SUPABASE_URL` and `SUPABASE_KEY` as secrets on the Worker, in your Cloudflare dashboard or via `npx wrangler secret put`. The GitHub repository secrets only feed the CI build; they do not reach the deployed Worker.

3. Deploy and check production in one step:

```bash
PROD_URL=https://hirakana.yaris1981.workers.dev npm run deploy
```

The production Worker is `hirakana` (name in `wrangler.jsonc`), served at <https://hirakana.yaris1981.workers.dev>. For your own fork or account, use the URL `wrangler deploy` prints.

`npm run deploy` runs the build, `wrangler deploy` and then `npm run smoke:prod`. A bare `npx wrangler deploy` works but skips the check.

### Post-deploy check

`npm run smoke:prod` (also `PROD_URL=<url> npm run smoke:prod` on its own) checks a deployed Worker without writing any data: the home page renders without the "Supabase nie jest skonfigurowany" banner, the sign-in page renders, protected pages redirect an anonymous user, `/dev/*` returns 404, and one failed sign-in with a non-existent account must return `?error=invalid_credentials`. A Worker deployed without secrets still answers 200 and 302 on the first checks, so the banner and the sign-in probe are what catch it: `not_configured` means the secrets are missing, `unknown` means a wrong key or an unreachable Supabase. Each run sends one failed sign-in to your Supabase project (it may show in the auth audit log and counts toward auth rate limits).

## Smoke test

`scripts/smoke.mjs` is a dependency-free Node script that walks the whole auth flow (sign-up, sign-in, protected page, sign-out) over HTTP. Run it against the dev server or the local production preview after dependency upgrades (it creates accounts and data, so it refuses a non-local `SUPABASE_URL` and must not be pointed at production; use `npm run smoke:prod` there):

```bash
npm run dev            # or: npm run build && npm run preview
BASE_URL=http://localhost:4321 npm run smoke
```

It needs a reachable Supabase instance (local or cloud) with email confirmation disabled.

> **Note:** this script is a fast sanity check that dependency upgrades did not break the build, the Cloudflare adapter or the Supabase auth flow. It is **not** a substitute for the real tests: the Vitest suite (`npm test`) and the Playwright e2e suite.

## CI

GitHub Actions runs two jobs on every push and PR to `main`:

- **ci** — lint, `astro check`, `check:session`, `check:ui`, Vitest and build. Configure `SUPABASE_URL` and `SUPABASE_KEY` as repository secrets for the build step.
- **smoke** — starts a local Supabase via the Supabase CLI, builds, serves the production preview on the Cloudflare runtime, runs `npm run smoke` against it and then the Playwright e2e suite. No secrets required.

Deployment is not part of CI (see Deployment above).

## License

MIT
