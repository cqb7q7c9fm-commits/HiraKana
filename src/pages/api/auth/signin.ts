import type { APIRoute } from "astro";
import { authErrorCode, authErrorRedirect, mapSupabaseError, withAuthErrors, signInSchema } from "@/lib/auth";
import { createClient } from "@/lib/supabase";

export const prerender = false;

export const POST: APIRoute = withAuthErrors(async (context) => {
  const form = await context.request.formData().catch(() => null);
  if (!form) return authErrorRedirect(context, "/auth/signin", "invalid_input");

  const parsed = signInSchema.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return authErrorRedirect(context, "/auth/signin", authErrorCode(parsed.error));

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) return authErrorRedirect(context, "/auth/signin", "not_configured");

  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    const code = mapSupabaseError(error);
    // eslint-disable-next-line no-console -- the only trace of an unmapped Supabase auth failure
    if (code === "unknown") console.error("POST /api/auth/signin failed", error);
    return authErrorRedirect(context, "/auth/signin", code);
  }

  return context.redirect("/");
}, "/auth/signin");
