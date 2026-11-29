import type { APIContext, APIRoute } from "astro";
import { z } from "zod";
import { EMAIL_MAX_LENGTH, EMAIL_PATTERN, MIN_PASSWORD_LENGTH, PASSWORD_MAX_BYTES } from "@/lib/auth-constants";

export { EMAIL_MAX_LENGTH, EMAIL_PATTERN, MIN_PASSWORD_LENGTH, PASSWORD_MAX_BYTES };

/**
 * The auth API routes redirect back to the form with `?error=<code>`; the pages render only the fixed copy below.
 * Never put `error.message` or user input in the URL or in the alert.
 */
export const AUTH_ERROR_CODES = [
  "invalid_input",
  "invalid_email",
  "password_required",
  "password_too_short",
  "password_too_long",
  "passwords_mismatch",
  "invalid_credentials",
  "email_not_confirmed",
  "user_already_exists",
  "weak_password",
  "rate_limited",
  "not_configured",
  "unknown",
] as const;

export type AuthErrorCode = (typeof AUTH_ERROR_CODES)[number];

const AUTH_ERROR_MESSAGES: Record<AuthErrorCode, string> = {
  invalid_input: "Check the form and try again.",
  invalid_email: "Enter a valid email address.",
  password_required: "Password is required.",
  password_too_short: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
  password_too_long: "Password is too long.",
  passwords_mismatch: "Passwords do not match.",
  invalid_credentials: "Invalid email or password.",
  email_not_confirmed: "Confirm your email address before signing in.",
  user_already_exists: "An account with this email already exists.",
  weak_password: "Choose a stronger password.",
  rate_limited: "Too many attempts. Try again in a few minutes.",
  not_configured: "Sign-in is temporarily unavailable.",
  unknown: "Something went wrong. Try again.",
};

function isAuthErrorCode(value: unknown): value is AuthErrorCode {
  return typeof value === "string" && (AUTH_ERROR_CODES as readonly string[]).includes(value);
}

// Zod issue messages are the error codes themselves, so the first issue maps straight to a code.
// The length cap runs first (and aborts) so the regex never sees a huge input.
const email = z
  .string("invalid_input")
  .trim()
  .max(EMAIL_MAX_LENGTH, { error: "invalid_email", abort: true })
  .regex(EMAIL_PATTERN, "invalid_email");

export const signInSchema = z.object({
  email,
  password: z.string("invalid_input").min(1, "password_required").max(128, "invalid_input"),
});

export const signUpSchema = z
  .object({
    email,
    password: z
      .string("invalid_input")
      .min(MIN_PASSWORD_LENGTH, "password_too_short")
      .refine((value) => new TextEncoder().encode(value).length <= PASSWORD_MAX_BYTES, "password_too_long"),
    confirmPassword: z.string("invalid_input"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "passwords_mismatch",
  });

/** Error code for a failed `safeParse`: the first issue's message when it is a known code, otherwise `invalid_input`. */
export function authErrorCode(error: z.ZodError): AuthErrorCode {
  const message = error.issues[0]?.message;
  return isAuthErrorCode(message) ? message : "invalid_input";
}

const SUPABASE_CODES = new Map<string, AuthErrorCode>([
  ["invalid_credentials", "invalid_credentials"],
  ["email_not_confirmed", "email_not_confirmed"],
  ["user_already_exists", "user_already_exists"],
  ["email_exists", "user_already_exists"],
  ["weak_password", "weak_password"],
  ["over_request_rate_limit", "rate_limited"],
  ["over_email_send_rate_limit", "rate_limited"],
  ["signup_disabled", "not_configured"],
  ["email_provider_disabled", "not_configured"],
  ["over_sms_send_rate_limit", "rate_limited"],
  ["validation_failed", "invalid_input"],
  ["email_address_invalid", "invalid_email"],
]);

/** Maps a Supabase auth error to an app error code; anything unlisted is `unknown` (the caller logs it). */
export function mapSupabaseError(error: { code?: string; status?: number } | null | undefined): AuthErrorCode {
  const mapped = error?.code ? SUPABASE_CODES.get(error.code) : undefined;
  if (mapped) return mapped;
  return error?.status === 429 ? "rate_limited" : "unknown";
}

/** Fixed copy for an `?error=` value: known code, a generic message for any other non-empty value, `null` for none. */
export function authErrorMessage(value: string | null): string | null {
  if (!value) return null;
  return isAuthErrorCode(value) ? AUTH_ERROR_MESSAGES[value] : AUTH_ERROR_MESSAGES.unknown;
}

/** Redirect back to an auth form with an error code. */
export function authErrorRedirect(context: APIContext, page: "/auth/signin" | "/auth/signup", code: AuthErrorCode) {
  return context.redirect(`${page}?error=${code}`);
}

/**
 * Wraps an auth route so an unexpected exception (client setup, cookies, network) is logged and the user lands back on
 * the form with the generic error instead of a bare 500. `withErrors` in http.ts is JSON-only, which is wrong for a form POST.
 */
export function withAuthErrors(handler: APIRoute, page: "/auth/signin" | "/auth/signup" | "/"): APIRoute {
  return async (context) => {
    try {
      return await handler(context);
    } catch (error) {
      // eslint-disable-next-line no-console -- the only trace of an unexpected auth route failure
      console.error(`${context.request.method} ${context.url.pathname} failed`, error);
      return page === "/" ? context.redirect("/") : authErrorRedirect(context, page, "unknown");
    }
  };
}
