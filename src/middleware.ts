import { defineMiddleware } from "astro:middleware";
import { createClient } from "@/lib/supabase";
import { isAuthOnlyPath, isProtectedPath } from "@/lib/routes";

export const onRequest = defineMiddleware(async (context, next) => {
  const supabase = createClient(context.request.headers, context.cookies);
  context.locals.supabase = supabase;

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    context.locals.user = user ?? null;
  } else {
    context.locals.user = null;
  }

  const { pathname } = context.url;
  if (isProtectedPath(pathname)) {
    if (!context.locals.user) {
      return context.redirect("/auth/signin");
    }
  }

  if (isAuthOnlyPath(pathname) && context.locals.user) {
    return context.redirect("/dashboard");
  }

  return next();
});
