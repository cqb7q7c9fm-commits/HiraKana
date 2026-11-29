# Lessons Learned

> Append-only register of recurring rules and patterns. Re-read at start by /10x-frame, /10x-research, /10x-plan, /10x-plan-review, /10x-implement, /10x-impl-review.

## Unbounded per-user resource creation without a cap or cleanup

- **Context**: src/pages/api/practice/sessions/index.ts:15 (F4, save-session-results) — a session is created on every practice start, abandoned ones stay incomplete forever.
- **Problem**: A user can create sessions without limit and abandoned sessions are never cleaned up (table bloat only; reads are capped at 20). The index session_answers_user_romaji_idx has no reader until S-03/S-06.
- **Rule**: Every endpoint that creates per-user rows states a cap or cleanup plan; add an index only with its first reader.
- **Applies to**: API routes and migrations that create per-user rows.

## CI smoke job: unbounded wait, no log on failure, unpinned tooling

- **Context**: .github/workflows/ci.yml smoke job (testing-data-isolation-and-routes review F6): the preview wait loop falls through silently, there is no job timeout, the preview log is discarded, and `supabase/setup-cli` uses `version: latest`.
- **Problem**: A hung or never-started preview, or a Supabase CLI release that renames `status -o env` keys, fails the job late and with no server log to debug from.
- **Rule**: Every CI job that starts a background server sets `timeout-minutes`, fails explicitly when the readiness loop never succeeds, keeps the server log and prints it on failure, and pins tool versions it parses output from.
- **Applies to**: .github/workflows/*.yml jobs that start a server or parse CLI output.

## Failure modes local tooling cannot reproduce are claimed, not proven

- **Context**: scripts/smoke-prod.mjs hint for `?error=unknown` (testing-quality-gates-and-production review F4).
- **Problem**: Local Supabase does not validate SUPABASE_KEY, so the "wrong key" outcome was proven with an unreachable URL; the hosted behaviour was never observed, yet the hint text names a wrong key.
- **Rule**: A message or doc that names a cause the local setup cannot reproduce says so ("unverified") until it is observed on the real service, and the first real run records the outcome.
- **Applies to**: Hints, error mappings and runbooks for production-only failures (hosted Supabase, Cloudflare Workers).
