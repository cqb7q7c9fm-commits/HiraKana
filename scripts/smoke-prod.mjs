// Post-deploy smoke: proves a deployed Worker answers correctly and is wired to Supabase. Writes no data.
// Zero dependencies on purpose. Usage: PROD_URL=https://<worker-url> npm run smoke:prod   (or: node scripts/smoke-prod.mjs <url>)
//
// Why not only status codes: without SUPABASE_URL / SUPABASE_KEY the app is fail-soft (a banner, `?error=not_configured`),
// so `/`, `/auth/signin` and the anonymous redirect all look healthy on a Worker deployed without secrets (incident 2026-11-28).
// The one failed sign-in below is the write-free proof that the secrets exist and Supabase answers.
// It must never sign up, sign in successfully or send a request that creates data; scripts/smoke.mjs is for local Supabase only.

// Plain Node imports the TypeScript route list directly (type stripping, Node 22.18+; .nvmrc pins 26).
import { PROTECTED_ROUTES } from "../src/lib/routes.ts";

const raw = process.argv[2] ?? process.env.PROD_URL ?? "";
let base;
try {
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("protocol");
  base = url.origin;
} catch {
  console.error(
    "Set PROD_URL (or pass the URL as the first argument), e.g. PROD_URL=https://hirakana.<account>.workers.dev",
  );
  process.exit(1);
}

const MISSING_BANNER = "nie jest skonfigurowany"; // src/lib/config-status.ts
const unknownId = "00000000-0000-4000-8000-000000000000";

async function request(path, { method = "GET", form } = {}) {
  const response = await fetch(base + path, {
    method,
    redirect: "manual",
    headers: {
      Origin: base,
      ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    body: form ? new URLSearchParams(form).toString() : undefined,
  });
  const text = await response.text();
  return { status: response.status, location: response.headers.get("location") ?? "", text };
}

// Maps the sign-in probe's `?error=` code to the likely cause, so a red run says what to fix.
function signinHint(location) {
  if (location.includes("error=not_configured")) {
    return "SUPABASE_URL / SUPABASE_KEY are missing on the Worker (npx wrangler secret put ...)";
  }
  if (location.includes("error=unknown")) {
    return "secrets are set but Supabase did not answer as expected: wrong SUPABASE_KEY (unverified on hosted Supabase) or Supabase unreachable";
  }
  if (location.includes("error=rate_limited")) return "Supabase auth rate limit hit; wait a few minutes and rerun";
  return "";
}

const steps = [
  [
    "home renders without the missing-config banner",
    () => request("/"),
    (r) => r.status === 200 && !r.text.includes(MISSING_BANNER),
    "expected 200 and no config banner (a banner means the Worker has no Supabase secrets)",
  ],
  ["signin page renders", () => request("/auth/signin"), (r) => r.status === 200, "expected 200"],
  ...PROTECTED_ROUTES.map((path) => [
    `${path} redirects anonymous user`,
    () => request(path),
    (r) => r.status === 302 && r.location.startsWith("/auth/signin"),
    "expected 302 to /auth/signin",
  ]),
  [
    "result detail redirects anonymous user",
    () => request(`/results/${unknownId}`),
    (r) => r.status === 302 && r.location.startsWith("/auth/signin"),
    "expected 302 to /auth/signin",
  ],
  ["dev-only page is not served", () => request("/dev/kitchen-sink"), (r) => r.status === 404, "expected 404"],
  [
    "signin with a non-existent account is refused by Supabase",
    () =>
      request("/api/auth/signin", {
        method: "POST",
        form: { email: `smoke-prod-probe-${Date.now()}@example.com`, password: "Smoke-Prod-Probe-1" },
      }),
    (r) => r.status === 302 && r.location.startsWith("/auth/signin?error=invalid_credentials"),
    "expected 302 to /auth/signin?error=invalid_credentials",
  ],
];

let failed = 0;
for (const [name, run, check, expectation] of steps) {
  let actual;
  try {
    actual = await run();
  } catch (error) {
    actual = { status: 0, location: "", text: "", error: error instanceof Error ? error.message : String(error) };
  }
  const ok = !actual.error && check(actual);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}  -> ${actual.status} ${actual.location}`);
  if (!ok) {
    failed++;
    const hint = signinHint(actual.location);
    console.log(
      `      ${actual.error ? `request failed: ${actual.error}` : expectation}${hint ? `; likely cause: ${hint}` : ""}`,
    );
  }
}

console.log(failed ? `\n${failed} step(s) failed against ${base}` : `\nAll post-deploy checks passed against ${base}`);
process.exit(failed ? 1 : 0);
