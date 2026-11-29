---
change_id: auth-api-zod-validation
title: Zod validation in the auth API routes
status: archived
created: 2026-11-29
updated: 2026-11-29
archived_at: 2026-11-29T10:59:42Z
---

## Notes

dla odroczonych: zod w api/auth

Deferred from `auth-ui-cleanup` (archived in `context/archive/2026-11-15-auth-ui-cleanup/`, research charge D1 and review finding F6):

- `src/pages/api/auth/{signin,signup}.ts` cast `form.get(...) as string` with no validation, although `CLAUDE.md` requires zod on API routes. The forms use `noValidate`, so without JS or before hydration empty or null values go straight to Supabase.
- `?error=` on `/auth/signin` and `/auth/signup` renders the text of the query parameter (Supabase `error.message` forwarded by the API) verbatim in an announced alert: content injection via a crafted link, unbounded length.
- Open decision for the plan: map error codes (`?error=invalid_credentials`) to fixed copy on the pages, and keep `SignInForm`/`SignUpForm` client validation rules in sync with the zod schema.
