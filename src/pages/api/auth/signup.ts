import type { APIRoute } from "astro";
import { authErrorCode, authErrorRedirect, mapSupabaseError, withAuthErrors, signUpSchema } from "@/lib/auth";
import { createClient } from "@/lib/supabase";

export const prerender = false;

export const POST: APIRoute = withAuthErrors(async (context) => {
  const form = await context.request.formData().catch(() => null);
  if (!form) return authErrorRedirect(context, "/auth/signup", "invalid_input");

  const parsed = signUpSchema.safeParse({
    email: form.get("email"),
    password: form.get("password"),
    confirmPassword: form.get("confirmPassword"),
  });
  if (!parsed.success) return authErrorRedirect(context, "/auth/signup", authErrorCode(parsed.error));

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) return authErrorRedirect(context, "/auth/signup", "not_configured");

  const { email, password } = parsed.data;
  const { error } = await supabase.auth.signUp({ email, password });
  if (error) {
    const code = mapSupabaseError(error);
    // eslint-disable-next-line no-console -- the only trace of an unmapped Supabase auth failure
    if (code === "unknown") console.error("POST /api/auth/signup failed", error);
    return authErrorRedirect(context, "/auth/signup", code);
  }

  return context.redirect("/auth/confirm-email");
}, "/auth/signup");
