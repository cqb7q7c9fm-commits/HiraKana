// Route rules shared by the middleware, the unit guard and scripts/smoke.mjs.
// Keep this module importable by plain Node: erasable TypeScript only, no `@/` or Astro imports.

// /api/practice is intentionally not listed: its handlers answer 401 JSON (not a redirect), which the client relies on.
export const PROTECTED_ROUTES: readonly string[] = ["/dashboard", "/practice", "/results", "/hot-5", "/mastery"];

// Signed-in users have no business on these pages; /auth/confirm-email stays reachable and /api/auth/* is not listed.
export const AUTH_ROUTES: readonly string[] = ["/auth/signin", "/auth/signup"];

/** A path needs a signed-in user when it is a protected route or sits below one. */
export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

/** A path is auth-only (signed-in users are sent away) on an exact match, ignoring trailing slashes. */
export function isAuthOnlyPath(pathname: string): boolean {
  return AUTH_ROUTES.includes(pathname.replace(/\/+$/, ""));
}
