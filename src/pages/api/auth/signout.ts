import type { APIRoute } from "astro";
import { withAuthErrors } from "@/lib/auth";
import { createClient } from "@/lib/supabase";

export const prerender = false;

export const POST: APIRoute = withAuthErrors(async (context) => {
  const supabase = createClient(context.request.headers, context.cookies);
  if (supabase) {
    await supabase.auth.signOut();
  }
  return context.redirect("/");
}, "/");
