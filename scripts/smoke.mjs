// Smoke test: proves the built app, the Cloudflare adapter and the Supabase auth flow still work together.
// Zero dependencies on purpose. Run against a live server with a local Supabase: BASE_URL=http://localhost:4321 npm run smoke
// (`npm run smoke` loads SUPABASE_URL / SUPABASE_KEY from .env; the script refuses a non-local Supabase unless SMOKE_ALLOW_REMOTE=1).

// Plain Node imports the TypeScript route list directly (type stripping, Node 22.18+; .nvmrc pins 26).
import { PROTECTED_ROUTES } from "../src/lib/routes.ts";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:4321";
// Needed to call Supabase directly (PostgREST) as a signed-in user, to prove RLS without the app's own filters.
// A missing value fails the run: silently skipping would be a false green for the isolation proof.
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;
const hasDbEnv = Boolean(SUPABASE_URL && SUPABASE_KEY);
// Smoke creates accounts and data, so it only talks to a local Supabase unless explicitly told otherwise.
const isLocalSupabase = (() => {
  try {
    return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(SUPABASE_URL ?? "").hostname);
  } catch {
    return false;
  }
})();
if (hasDbEnv && !isLocalSupabase && process.env.SMOKE_ALLOW_REMOTE !== "1") {
  console.error(
    "SUPABASE_URL does not point to localhost; refusing to create smoke data. Set SMOKE_ALLOW_REMOTE=1 to override.",
  );
  process.exit(1);
}
const password = "Smoke-Test-Passw0rd!";
const emailA = `smoke-a-${Date.now()}@example.com`;
const emailB = `smoke-b-${Date.now()}@example.com`;

// Each client owns its cookie jar, so several accounts can be signed in at the same time.
function createClient() {
  const jar = new Map();

  function cookieHeader() {
    return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }

  function storeCookies(response) {
    for (const raw of response.headers.getSetCookie()) {
      const [pair, ...attrs] = raw.split(";");
      const [name, ...rest] = pair.split("=");
      const expired = attrs.some((a) => /max-age=0/i.test(a.trim()));
      if (expired) jar.delete(name.trim());
      else jar.set(name.trim(), rest.join("="));
    }
  }

  async function request(path, { method = "GET", form, json } = {}) {
    const response = await fetch(BASE_URL + path, {
      method,
      redirect: "manual",
      headers: {
        Cookie: cookieHeader(),
        Origin: BASE_URL,
        ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
        ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: form ? new URLSearchParams(form).toString() : json !== undefined ? JSON.stringify(json) : undefined,
    });
    storeCookies(response);
    const text = await response.text();
    let body;
    try {
      body = text ? JSON.parse(text) : undefined;
    } catch {
      body = undefined;
    }
    return { status: response.status, location: response.headers.get("location") ?? "", body, text };
  }

  return { request };
}

// Password grant against Supabase Auth: returns the user's access token and id for direct PostgREST calls.
async function signInToken(email) {
  if (!hasDbEnv) return { status: 0, token: "", userId: "" };
  const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const body = await response.json().catch(() => undefined);
  return { status: response.status, token: body?.access_token ?? "", userId: body?.user?.id ?? "" };
}

// Calls PostgREST as the owner of `token`. RLS filters rows instead of failing, so callers assert on the rows.
async function rest(token, path, { method = "GET", json, prefer = "return=representation" } = {}) {
  if (!hasDbEnv) return { status: 0, location: "", body: undefined, text: "" };
  const response = await fetch(`${SUPABASE_URL}/rest/v1${path}`, {
    method,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${token}`,
      Prefer: prefer,
      ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: json !== undefined ? JSON.stringify(json) : undefined,
  });
  const text = await response.text();
  let body;
  try {
    body = text ? JSON.parse(text) : undefined;
  } catch {
    body = undefined;
  }
  return { status: response.status, location: "", body, text };
}

const anon = createClient();
const userA = createClient();
const userB = createClient();
const request = userA.request;

const api = "/api/practice/sessions";
const statsApi = "/api/practice/stats";
const statOf = (body, romaji) => (Array.isArray(body) ? body.find((s) => s.romaji === romaji) : undefined);
let windowSessionId = "";
let dakutenSessionId = "";
// 7 answers for "ha": the 2 oldest wrong, the 5 newest correct -> the window must cover only the 5 newest.
const windowAnswers = [false, false, true, true, true, true, true];
let sessionId = "";
let bSessionId = "";
let isolationSessionId = "";
let reverseSessionId = "";
let tokenA = "";
let tokenB = "";
let userIdA = "";
let userIdB = "";
let targetSessionId = "";
let deleteSessionId = "";
let statsBeforeAttack = "";
let completedAtBeforeAttack = "";
const unknownId = "00000000-0000-4000-8000-000000000000";
const injected = "<script>alert(1)</script>Call 555-0100";
const answer = (position, romaji, isCorrect) => ({ position, romaji, isCorrect });

const steps = [
  [
    "[PostgREST] SUPABASE_URL and SUPABASE_KEY are set",
    () => ({
      status: hasDbEnv ? 200 : 0,
      body: {
        ok: hasDbEnv,
        message: "SUPABASE_URL and SUPABASE_KEY are required (the local values the app uses, see .env)",
      },
    }),
    { status: 200, body: (b) => b.ok },
  ],
  [
    "home renders the HiraKana description",
    () => request("/"),
    {
      status: 200,
      // The hero sentence, not "HiraKana": the layout puts that name in every page's <title>.
      text: (html) => html.includes("Learn hiragana and katakana") && !html.includes("Astro Starter"),
    },
  ],
  // One anonymous step per protected route, per sub-path and for a result id, generated from the shared route list.
  ...[...PROTECTED_ROUTES, ...PROTECTED_ROUTES.map((route) => `${route}/x`), `/results/${unknownId}`].map((path) => [
    `${path} redirects anonymous user`,
    () => anon.request(path),
    { status: 302, location: "/auth/signin" },
  ]),
  ["signin page renders for anonymous user", () => request("/auth/signin"), { status: 200 }],
  ["signup page renders for anonymous user", () => request("/auth/signup"), { status: 200 }],
  [
    "signup creates account",
    () => request("/api/auth/signup", { method: "POST", form: { email: emailA, password, confirmPassword: password } }),
    { status: 302, location: "/auth/confirm-email" },
  ],
  [
    "signin page renders the fixed copy for an error code",
    () => anon.request("/auth/signin?error=invalid_credentials"),
    { status: 200, text: (html) => html.includes("Invalid email or password.") },
  ],
  [
    "signin page does not reflect arbitrary error text",
    () => anon.request(`/auth/signin?error=${encodeURIComponent(injected)}`),
    { status: 200, text: (html) => !html.includes("555-0100") && html.includes("Something went wrong. Try again.") },
  ],
  [
    "signup page renders the fixed copy for an error code",
    () => anon.request("/auth/signup?error=passwords_mismatch"),
    { status: 200, text: (html) => html.includes("Passwords do not match.") },
  ],
  [
    "signup page does not reflect arbitrary error text",
    () => anon.request(`/auth/signup?error=${encodeURIComponent(injected)}`),
    { status: 200, text: (html) => !html.includes("555-0100") && html.includes("Something went wrong. Try again.") },
  ],
  [
    "signin rejects an empty email",
    () => anon.request("/api/auth/signin", { method: "POST", form: { email: "", password: "x" } }),
    { status: 302, location: "/auth/signin?error=invalid_email" },
  ],
  [
    "signin rejects an empty password",
    () => anon.request("/api/auth/signin", { method: "POST", form: { email: emailA, password: "" } }),
    { status: 302, location: "/auth/signin?error=password_required" },
  ],
  [
    "signup rejects a short password",
    () =>
      anon.request("/api/auth/signup", {
        method: "POST",
        form: { email: emailA, password: "abc", confirmPassword: "abc" },
      }),
    { status: 302, location: "/auth/signup?error=password_too_short" },
  ],
  [
    "signup rejects mismatching passwords",
    () =>
      anon.request("/api/auth/signup", {
        method: "POST",
        form: { email: emailA, password, confirmPassword: `${password}x` },
      }),
    { status: 302, location: "/auth/signup?error=passwords_mismatch" },
  ],
  [
    "signup rejects an over-long email",
    () =>
      anon.request("/api/auth/signup", {
        method: "POST",
        form: { email: `${"a".repeat(300)}@example.com`, password, confirmPassword: password },
      }),
    { status: 302, location: "/auth/signup?error=invalid_email" },
  ],
  [
    "signin rejects a body that is not a form",
    () => anon.request("/api/auth/signin", { method: "POST", json: {} }),
    { status: 302, location: "/auth/signin?error=invalid_input" },
  ],
  // Needs `enable_confirmations = false` (supabase/config.toml): with confirmations on, Supabase hides duplicates.
  [
    "signup rejects an already registered email",
    () =>
      anon.request("/api/auth/signup", {
        method: "POST",
        form: { email: emailA, password, confirmPassword: password },
      }),
    { status: 302, location: "/auth/signup?error=user_already_exists" },
  ],
  [
    "signin rejects wrong password",
    () => request("/api/auth/signin", { method: "POST", form: { email: emailA, password: "wrong" } }),
    { status: 302, location: "/auth/signin?error=invalid_credentials" },
  ],
  [
    "signin accepts correct password",
    () => request("/api/auth/signin", { method: "POST", form: { email: emailA, password } }),
    { status: 302, location: "/" },
  ],
  [
    "signin page redirects signed-in user to dashboard",
    () => request("/auth/signin"),
    { status: 302, location: "/dashboard" },
  ],
  [
    "home shows signed-in actions",
    () => request("/"),
    { status: 200, text: (html) => html.includes("Start practice") && !html.includes('href="/auth/signin"') },
  ],
  [
    "signup page redirects signed-in user to dashboard",
    () => request("/auth/signup"),
    { status: 302, location: "/dashboard" },
  ],
  [
    "signin page with trailing slash redirects signed-in user",
    () => request("/auth/signin/"),
    { status: 302, location: "/dashboard" },
  ],
  ["confirm-email stays reachable for signed-in user", () => request("/auth/confirm-email"), { status: 200 }],
  ...PROTECTED_ROUTES.map((route) => [
    `${route} renders for signed-in user`,
    () => userA.request(route),
    { status: 200 },
  ]),
  [
    "anonymous cannot create a session",
    () => anon.request(api, { method: "POST", json: { alphabet: "hiragana", direction: "kana-to-romaji", total: 3 } }),
    { status: 401 },
  ],
  [
    "user A rejects an invalid session body",
    () => userA.request(api, { method: "POST", json: { alphabet: "latin", direction: "kana-to-romaji", total: 3 } }),
    { status: 400 },
  ],
  [
    "user A creates a session",
    async () => {
      const result = await userA.request(api, {
        method: "POST",
        json: { alphabet: "hiragana", direction: "kana-to-romaji", total: 3 },
      });
      sessionId = result.body?.id ?? "";
      return result;
    },
    { status: 201, body: (b) => typeof b?.id === "string" && b.id.length > 0 },
  ],
  [
    "user A saves answer 0",
    () => userA.request(`${api}/${sessionId}/answers`, { method: "POST", json: answer(0, "a", true) }),
    { status: 200 },
  ],
  [
    "user A saves answer 1 (wrong)",
    () => userA.request(`${api}/${sessionId}/answers`, { method: "POST", json: answer(1, "ki", false) }),
    { status: 200 },
  ],
  [
    "user A retries answer 1 idempotently",
    () => userA.request(`${api}/${sessionId}/answers`, { method: "POST", json: answer(1, "ki", false) }),
    { status: 200 },
  ],
  [
    "user A rejects unknown romaji",
    () => userA.request(`${api}/${sessionId}/answers`, { method: "POST", json: answer(2, "xyz", true) }),
    { status: 400 },
  ],
  [
    "user A rejects position out of range",
    () => userA.request(`${api}/${sessionId}/answers`, { method: "POST", json: answer(3, "su", true) }),
    { status: 400 },
  ],
  [
    "user B signup creates account",
    () =>
      userB.request("/api/auth/signup", {
        method: "POST",
        form: { email: emailB, password, confirmPassword: password },
      }),
    { status: 302, location: "/auth/confirm-email" },
  ],
  [
    "user B signin accepts correct password",
    () => userB.request("/api/auth/signin", { method: "POST", form: { email: emailB, password } }),
    { status: 302, location: "/" },
  ],
  [
    "user A gets a bearer token for PostgREST",
    async () => {
      const result = await signInToken(emailA);
      tokenA = result.token;
      userIdA = result.userId;
      return { status: result.status, body: { ok: tokenA !== "" } };
    },
    { status: 200, body: (b) => b.ok },
  ],
  [
    "user B gets a bearer token for PostgREST",
    async () => {
      const result = await signInToken(emailB);
      tokenB = result.token;
      userIdB = result.userId;
      return { status: result.status, body: { ok: tokenB !== "" } };
    },
    { status: 200, body: (b) => b.ok },
  ],
  // Positive control: B's own row, created through the app, must be readable with B's token. Without it a bad token
  // or apikey would pass every "empty array" step below.
  [
    "[app] user B creates an own session",
    async () => {
      const result = await userB.request(api, {
        method: "POST",
        json: { alphabet: "hiragana", direction: "kana-to-romaji", total: 1 },
      });
      bSessionId = result.body?.id ?? "";
      return result;
    },
    { status: 201, body: (b) => typeof b?.id === "string" && b.id.length > 0 },
  ],
  [
    "[app] user B saves an own answer",
    () => userB.request(`${api}/${bSessionId}/answers`, { method: "POST", json: answer(0, "ma", true) }),
    { status: 200 },
  ],
  [
    "[PostgREST] control: B's token reads B's own session",
    () => rest(tokenB, `/practice_sessions?id=eq.${bSessionId}`),
    {
      status: 200,
      body: (b) => Array.isArray(b) && b.length === 1 && b[0].id === bSessionId && b[0].user_id === userIdB,
    },
  ],
  [
    "[app] A's stats are still only A's own two answers",
    () => userA.request(statsApi),
    {
      status: 200,
      body: (b) =>
        Array.isArray(b) &&
        b.length === 2 &&
        statOf(b, "a")?.answers === 1 &&
        statOf(b, "a").errors === 0 &&
        statOf(b, "ki")?.answers === 1 &&
        statOf(b, "ki").errors === 1,
    },
  ],
  // Separate 2-answer session: B attacks it while OPEN with an in-range free position, then A re-reads it.
  [
    "[app] user A creates an isolation session",
    async () => {
      const result = await userA.request(api, {
        method: "POST",
        json: { alphabet: "hiragana", direction: "kana-to-romaji", total: 2 },
      });
      isolationSessionId = result.body?.id ?? "";
      return result;
    },
    { status: 201, body: (b) => typeof b?.id === "string" && b.id.length > 0 },
  ],
  [
    "[app] user A saves isolation answer 0",
    () => userA.request(`${api}/${isolationSessionId}/answers`, { method: "POST", json: answer(0, "ne", true) }),
    { status: 200 },
  ],
  [
    "[app] user B cannot read A's open isolation session",
    () => userB.request(`${api}/${isolationSessionId}`),
    { status: 404 },
  ],
  [
    "[app] user B cannot write position 1 of A's open isolation session",
    () => userB.request(`${api}/${isolationSessionId}/answers`, { method: "POST", json: answer(1, "ta", true) }),
    { status: 404 },
  ],
  [
    "[app] user B cannot complete A's open isolation session",
    () => userB.request(`${api}/${isolationSessionId}/complete`, { method: "POST" }),
    { status: 404 },
  ],
  [
    "[app] A's isolation session is still open after B's attempts",
    () => userA.request(`${api}/${isolationSessionId}`),
    { status: 200, body: (b) => b?.session?.id === isolationSessionId && b.session.completedAt === null },
  ],
  [
    "[app] A cannot complete the isolation session: B's answer was not stored",
    () => userA.request(`${api}/${isolationSessionId}/complete`, { method: "POST" }),
    { status: 409, body: (b) => b?.missing === 1 },
  ],
  [
    "[app] user A saves isolation answer 1 (wrong)",
    () => userA.request(`${api}/${isolationSessionId}/answers`, { method: "POST", json: answer(1, "ta", false) }),
    { status: 200 },
  ],
  [
    "[app] A completes the isolation session with the score of A's own answers",
    () => userA.request(`${api}/${isolationSessionId}/complete`, { method: "POST" }),
    {
      status: 200,
      body: (b) =>
        b?.session?.score === 1 &&
        b.session.total === 2 &&
        b.session.completedAt !== null &&
        JSON.stringify(b.mistakes) === JSON.stringify(["ta"]),
    },
  ],
  [
    "complete before all answers is 409 with one missing",
    () => userA.request(`${api}/${sessionId}/complete`, { method: "POST" }),
    { status: 409, body: (b) => b?.missing === 1 },
  ],
  [
    "user A saves answer 2",
    () => userA.request(`${api}/${sessionId}/answers`, { method: "POST", json: answer(2, "su", true) }),
    { status: 200 },
  ],
  [
    "complete returns score and mistakes",
    () => userA.request(`${api}/${sessionId}/complete`, { method: "POST" }),
    {
      status: 200,
      body: (b) =>
        b?.session?.score === 2 &&
        b.session.total === 3 &&
        b.session.completedAt !== null &&
        JSON.stringify(b.mistakes) === JSON.stringify(["ki"]),
    },
  ],
  [
    "complete again returns the same result",
    () => userA.request(`${api}/${sessionId}/complete`, { method: "POST" }),
    { status: 200, body: (b) => b?.session?.score === 2 && JSON.stringify(b.mistakes) === JSON.stringify(["ki"]) },
  ],
  [
    "user A reads own session",
    () => userA.request(`${api}/${sessionId}`),
    { status: 200, body: (b) => b?.session?.id === sessionId && b.session.score === 2 },
  ],
  [
    "user A lists the completed session",
    () => userA.request(api),
    { status: 200, body: (b) => Array.isArray(b) && b.some((s) => s.id === sessionId) },
  ],
  ["anonymous cannot list sessions", () => anon.request(api), { status: 401 }],
  ["anonymous cannot read a session", () => anon.request(`${api}/${sessionId}`), { status: 401 }],
  [
    "anonymous cannot write an answer",
    () => anon.request(`${api}/${sessionId}/answers`, { method: "POST", json: answer(0, "a", true) }),
    { status: 401 },
  ],
  [
    "anonymous cannot complete a session",
    () => anon.request(`${api}/${sessionId}/complete`, { method: "POST" }),
    { status: 401 },
  ],
  ["anonymous cannot read stats", () => anon.request(statsApi), { status: 401 }],
  [
    "user A stats reflect the saved answers",
    () => userA.request(statsApi),
    {
      status: 200,
      body: (b) =>
        statOf(b, "ki")?.answers === 1 &&
        statOf(b, "ki").errors === 1 &&
        statOf(b, "a")?.answers === 1 &&
        statOf(b, "a").errors === 0 &&
        statOf(b, "su")?.answers === 1 &&
        statOf(b, "su").errors === 0,
    },
  ],
  [
    "user A creates a session for the stats window",
    async () => {
      const result = await userA.request(api, {
        method: "POST",
        json: { alphabet: "hiragana", direction: "kana-to-romaji", total: windowAnswers.length },
      });
      windowSessionId = result.body?.id ?? "";
      return result;
    },
    { status: 201 },
  ],
  ...windowAnswers.map((isCorrect, position) => [
    `user A saves window answer ${position} for "ha"`,
    () =>
      userA.request(`${api}/${windowSessionId}/answers`, { method: "POST", json: answer(position, "ha", isCorrect) }),
    { status: 200 },
  ]),
  [
    "user A stats window covers only the 5 most recent answers",
    () => userA.request(statsApi),
    { status: 200, body: (b) => statOf(b, "ha")?.answers === 5 && statOf(b, "ha").errors === 0 },
  ],
  // FR-013: the window is per character, whatever the direction of the answer.
  [
    "user A creates a romaji-to-kana session",
    async () => {
      const result = await userA.request(api, {
        method: "POST",
        json: { alphabet: "hiragana", direction: "romaji-to-kana", total: 1 },
      });
      reverseSessionId = result.body?.id ?? "";
      return result;
    },
    { status: 201 },
  ],
  [
    'user A saves a wrong romaji-to-kana answer for "ha"',
    () => userA.request(`${api}/${reverseSessionId}/answers`, { method: "POST", json: answer(0, "ha", false) }),
    { status: 200 },
  ],
  [
    "user A stats count the romaji-to-kana answer in the same window",
    () => userA.request(statsApi),
    { status: 200, body: (b) => statOf(b, "ha")?.answers === 5 && statOf(b, "ha").errors === 1 },
  ],
  [
    "user A creates a session for a dakuten character",
    async () => {
      const result = await userA.request(api, {
        method: "POST",
        json: { alphabet: "hiragana", direction: "kana-to-romaji", total: 1 },
      });
      dakutenSessionId = result.body?.id ?? "";
      return result;
    },
    { status: 201 },
  ],
  [
    "user A saves an answer for a dakuten character",
    () => userA.request(`${api}/${dakutenSessionId}/answers`, { method: "POST", json: answer(0, "di", true) }),
    { status: 200 },
  ],
  [
    "user A stats include the stored dakuten answer",
    () => userA.request(statsApi),
    { status: 200, body: (b) => statOf(b, "di")?.answers === 1 && statOf(b, "di").errors === 0 },
  ],
  // Direct database access with B's token against A's COMPLETED session and an OPEN target session
  // (total 2, no answers, position 0 in range), so no "completed"/"out of range" guard answers first.
  [
    "[app] user A creates an open target session with no answers",
    async () => {
      const result = await userA.request(api, {
        method: "POST",
        json: { alphabet: "hiragana", direction: "kana-to-romaji", total: 2 },
      });
      targetSessionId = result.body?.id ?? "";
      return result;
    },
    { status: 201, body: (b) => typeof b?.id === "string" && b.id.length > 0 },
  ],
  [
    "[app] user A snapshots stats and the completed session before the direct attack",
    async () => {
      const stats = await userA.request(statsApi);
      const session = await userA.request(`${api}/${sessionId}`);
      statsBeforeAttack = JSON.stringify([...(stats.body ?? [])].sort((x, y) => x.romaji.localeCompare(y.romaji)));
      completedAtBeforeAttack = session.body?.session?.completedAt ?? "";
      return {
        status: stats.status === 200 && session.status === 200 ? 200 : 500,
        body: { ok: statsBeforeAttack !== "" && completedAtBeforeAttack !== "" },
      };
    },
    { status: 200, body: (b) => b.ok },
  ],
  [
    "[PostgREST] user B cannot select A's completed session",
    () => rest(tokenB, `/practice_sessions?id=eq.${sessionId}`),
    { status: 200, body: (b) => Array.isArray(b) && b.length === 0 },
  ],
  [
    "[PostgREST] user B cannot select A's completed answers",
    () => rest(tokenB, `/session_answers?session_id=eq.${sessionId}`),
    { status: 200, body: (b) => Array.isArray(b) && b.length === 0 },
  ],
  [
    "[PostgREST] user B cannot insert a session as A (42501)",
    () =>
      rest(tokenB, "/practice_sessions", {
        method: "POST",
        json: { user_id: userIdA, alphabet: "hiragana", direction: "kana-to-romaji", total: 1 },
      }),
    { status: 403, body: (b) => b?.code === "42501" },
  ],
  // The guard trigger runs under B's RLS and cannot see A's session: 409 `session not found` (23503) comes before the
  // insert policy (403). Either refusal counts; the re-read below proves no row exists.
  [
    "[PostgREST] user B cannot insert an answer into A's open target session as B",
    () =>
      rest(tokenB, "/session_answers", {
        method: "POST",
        json: {
          session_id: targetSessionId,
          position: 0,
          user_id: userIdB,
          romaji: "su",
          direction: "kana-to-romaji",
          is_correct: true,
        },
      }),
    { status: [403, 409], body: (b) => ["23503", "42501"].includes(b?.code) },
  ],
  [
    "[PostgREST] user B cannot insert an answer into A's open target session as A",
    () =>
      rest(tokenB, "/session_answers", {
        method: "POST",
        json: {
          session_id: targetSessionId,
          position: 0,
          user_id: userIdA,
          romaji: "su",
          direction: "kana-to-romaji",
          is_correct: true,
        },
      }),
    { status: [403, 409], body: (b) => ["23503", "42501"].includes(b?.code) },
  ],
  // RLS filters rows on update and delete instead of failing, so the proof is the owner's re-read further down.
  [
    "[PostgREST] user B cannot update A's completed session",
    () =>
      rest(tokenB, `/practice_sessions?id=eq.${sessionId}`, {
        method: "PATCH",
        json: { score: 0, completed_at: null },
      }),
    { status: 200, body: (b) => Array.isArray(b) && b.length === 0 },
  ],
  [
    "[PostgREST] user B cannot delete A's completed session",
    () => rest(tokenB, `/practice_sessions?id=eq.${sessionId}`, { method: "DELETE" }),
    { status: 200, body: (b) => Array.isArray(b) && b.length === 0 },
  ],
  [
    "[PostgREST] user B's recent_char_stats returns only B's characters",
    () => rest(tokenB, "/rpc/recent_char_stats", { method: "POST", json: {} }),
    { status: 200, body: (b) => Array.isArray(b) && b.length === 1 && b[0].romaji === "ma" },
  ],
  [
    "[app] A's completed session keeps its score and completedAt after the direct attack",
    () => userA.request(`${api}/${sessionId}`),
    {
      status: 200,
      body: (b) =>
        b?.session?.id === sessionId && b.session.score === 2 && b.session.completedAt === completedAtBeforeAttack,
    },
  ],
  [
    "[PostgREST] A still sees the completed session row and its three answers",
    async () => {
      const row = await rest(tokenA, `/practice_sessions?id=eq.${sessionId}`);
      const answers = await rest(tokenA, `/session_answers?session_id=eq.${sessionId}`);
      return { status: row.status, body: { row: row.body, answers: answers.body } };
    },
    {
      status: 200,
      body: (b) =>
        b.row?.length === 1 && b.row[0].score === 2 && b.row[0].completed_at !== null && b.answers?.length === 3,
    },
  ],
  [
    "[PostgREST] A's open target session has no answers",
    () => rest(tokenA, `/session_answers?session_id=eq.${targetSessionId}`),
    { status: 200, body: (b) => Array.isArray(b) && b.length === 0 },
  ],
  [
    "[app] A cannot complete the target session: no answer was stored by B's direct inserts",
    () => userA.request(`${api}/${targetSessionId}/complete`, { method: "POST" }),
    { status: 409, body: (b) => b?.missing === 2 },
  ],
  [
    "[app] A's stats are unchanged after the direct attack",
    async () => {
      const stats = await userA.request(statsApi);
      const now = JSON.stringify([...(stats.body ?? [])].sort((x, y) => x.romaji.localeCompare(y.romaji)));
      return { status: stats.status, body: { same: now === statsBeforeAttack } };
    },
    { status: 200, body: (b) => b.same },
  ],
  ["user B cannot read A's session (RLS)", () => userB.request(`${api}/${sessionId}`), { status: 404 }],
  [
    "user B cannot write answers to A's session (RLS)",
    () => userB.request(`${api}/${sessionId}/answers`, { method: "POST", json: answer(0, "a", true) }),
    { status: 404 },
  ],
  [
    "user B cannot complete A's session (RLS)",
    () => userB.request(`${api}/${sessionId}/complete`, { method: "POST" }),
    { status: 404 },
  ],
  // The list shows completed sessions only, so B's open control session is not in it either.
  [
    "user B does not see A's session in the list",
    () => userB.request(api),
    { status: 200, body: (b) => Array.isArray(b) && b.length === 0 },
  ],
  // B owns one "ma" answer (control, created through the app above); nothing of A may show up.
  [
    "user B sees only the own stats",
    () => userB.request(statsApi),
    {
      status: 200,
      body: (b) =>
        Array.isArray(b) && b.length === 1 && b[0].romaji === "ma" && b[0].answers === 1 && b[0].errors === 0,
    },
  ],
  ["user A opens own result detail", () => userA.request(`/results/${sessionId}`), { status: 200 }],
  ["user B cannot open A's result detail", () => userB.request(`/results/${sessionId}`), { status: 404 }],
  ["unknown result id is 404", () => userA.request("/results/not-a-session"), { status: 404 }],
  // Note and delete: the API and the database must both refuse a foreign owner. B attacks A's completed session.
  [
    "[app] user B cannot delete A's session",
    () => userB.request(`${api}/${sessionId}`, { method: "DELETE" }),
    { status: 404 },
  ],
  [
    "[app] user B cannot set a note on A's session",
    () => userB.request(`${api}/${sessionId}`, { method: "PATCH", json: { note: "hijacked" } }),
    { status: 404 },
  ],
  [
    "[app] A's session and note are unchanged after B's delete and note attempts",
    () => userA.request(`${api}/${sessionId}`),
    { status: 200, body: (b) => b?.session?.id === sessionId && b.session.score === 2 && b.session.note === null },
  ],
  [
    "[PostgREST] user B's direct delete of A's session removes nothing",
    () => rest(tokenB, `/practice_sessions?id=eq.${sessionId}`, { method: "DELETE", prefer: "return=representation" }),
    { status: 200, body: (b) => Array.isArray(b) && b.length === 0 },
  ],
  [
    "[PostgREST] A still reads the session after B's direct delete",
    () => rest(tokenA, `/practice_sessions?id=eq.${sessionId}`),
    { status: 200, body: (b) => Array.isArray(b) && b.length === 1 && b[0].id === sessionId },
  ],
  [
    "[app] user A stores a note",
    () => userA.request(`${api}/${sessionId}`, { method: "PATCH", json: { note: "  first try  " } }),
    { status: 200, body: (b) => b?.session?.id === sessionId && b.session.note === "first try" },
  ],
  [
    "[app] GET returns the stored note",
    () => userA.request(`${api}/${sessionId}`),
    { status: 200, body: (b) => b?.session?.note === "first try" },
  ],
  [
    "[app] a 101-character note is rejected with 400",
    () => userA.request(`${api}/${sessionId}`, { method: "PATCH", json: { note: "n".repeat(101) } }),
    { status: 400, body: (b) => b?.error === "Invalid input" },
  ],
  [
    "[app] the stored note is unchanged after the rejected note",
    () => userA.request(`${api}/${sessionId}`),
    { status: 200, body: (b) => b?.session?.note === "first try" },
  ],
  [
    "[app] a whitespace-only note clears the stored note",
    () => userA.request(`${api}/${sessionId}`, { method: "PATCH", json: { note: "   " } }),
    { status: 200, body: (b) => b?.session?.id === sessionId && b.session.note === null },
  ],
  [
    "[app] GET returns no note after it was cleared",
    () => userA.request(`${api}/${sessionId}`),
    { status: 200, body: (b) => b?.session?.id === sessionId && b.session.note === null },
  ],
  [
    "[app] a body that is not JSON is rejected with 400",
    () => userA.request(`${api}/${sessionId}`, { method: "PATCH", form: { note: "form body" } }),
    { status: 400, body: (b) => b?.error === "Invalid input" },
  ],
  [
    "[app] a note on a malformed session id answers 404",
    () => userA.request(`${api}/not-a-uuid`, { method: "PATCH", json: { note: "x" } }),
    { status: 404 },
  ],
  // Deletion target: a completed session with two answers for "ro", a character no other session of A uses.
  [
    "[app] user A creates a session to delete",
    async () => {
      const result = await userA.request(api, {
        method: "POST",
        json: { alphabet: "hiragana", direction: "kana-to-romaji", total: 2 },
      });
      deleteSessionId = result.body?.id ?? "";
      return result;
    },
    { status: 201, body: (b) => typeof b?.id === "string" && b.id.length > 0 },
  ],
  [
    "[app] user A saves delete-session answer 0",
    () => userA.request(`${api}/${deleteSessionId}/answers`, { method: "POST", json: answer(0, "ro", true) }),
    { status: 200 },
  ],
  [
    "[app] user A saves delete-session answer 1",
    () => userA.request(`${api}/${deleteSessionId}/answers`, { method: "POST", json: answer(1, "ro", false) }),
    { status: 200 },
  ],
  [
    "[app] user A completes the session to delete",
    () => userA.request(`${api}/${deleteSessionId}/complete`, { method: "POST" }),
    { status: 200, body: (b) => b?.session?.score === 1 },
  ],
  [
    "[app] A's stats count the answers of the session to delete",
    () => userA.request(statsApi),
    { status: 200, body: (b) => statOf(b, "ro")?.answers === 2 && statOf(b, "ro").errors === 1 },
  ],
  [
    "[PostgREST] A reads two stored answers of the session to delete",
    () => rest(tokenA, `/session_answers?session_id=eq.${deleteSessionId}`),
    { status: 200, body: (b) => Array.isArray(b) && b.length === 2 },
  ],
  [
    "[app] user A deletes the session",
    () => userA.request(`${api}/${deleteSessionId}`, { method: "DELETE" }),
    { status: 204 },
  ],
  [
    "[app] a repeated delete answers 404",
    () => userA.request(`${api}/${deleteSessionId}`, { method: "DELETE" }),
    { status: 404 },
  ],
  ["[app] GET of the deleted session answers 404", () => userA.request(`${api}/${deleteSessionId}`), { status: 404 }],
  [
    "[PostgREST] A's read of the deleted session's answers is empty",
    () => rest(tokenA, `/session_answers?session_id=eq.${deleteSessionId}`),
    { status: 200, body: (b) => Array.isArray(b) && b.length === 0 },
  ],
  [
    "[app] A's stats no longer count the deleted session's answers",
    () => userA.request(statsApi),
    { status: 200, body: (b) => Array.isArray(b) && statOf(b, "ro") === undefined && statOf(b, "a")?.answers === 1 },
  ],
  ["signout clears session", () => request("/api/auth/signout", { method: "POST" }), { status: 302, location: "/" }],
  ["dashboard redirects after signout", () => request("/dashboard"), { status: 302, location: "/auth/signin" }],
];

let failed = 0;
for (const [name, run, expected] of steps) {
  let actual;
  try {
    actual = await run();
  } catch (error) {
    // Name the step instead of dying with a bare stack trace; only the message is kept, never headers or bodies.
    actual = { status: 0, location: "", body: { error: error instanceof Error ? error.message : String(error) } };
  }
  const ok =
    [expected.status].flat().includes(actual.status) &&
    (expected.location === undefined || actual.location.startsWith(expected.location)) &&
    (expected.body === undefined || expected.body(actual.body)) &&
    (expected.text === undefined || expected.text(actual.text));
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}  -> ${actual.status} ${actual.location}`);
  if (!ok) {
    failed++;
    console.log(
      `      expected ${[expected.status].flat().join("|")} ${expected.location ?? ""}${expected.body ? " (body check)" : ""}${expected.text ? " (text check)" : ""}`,
    );
    if (actual.body !== undefined) {
      // Never print tokens, even from a failing step.
      const printable = JSON.stringify(actual.body).replace(/("(?:access|refresh)_token":")[^"]*/g, "$1[redacted]");
      console.log(`      body ${printable}`);
    }
  }
}

console.log(failed ? `\n${failed} step(s) failed` : "\nAll smoke steps passed");
process.exit(failed ? 1 : 0);
