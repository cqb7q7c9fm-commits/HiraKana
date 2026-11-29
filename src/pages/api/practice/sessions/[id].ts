import type { APIRoute } from "astro";
import { z } from "zod";
import { json, readJson, requireUser, withErrors } from "@/lib/http";
import { deleteSession, getResult, noteSchema, setNote } from "@/lib/services/session-store";

export const prerender = false;

const patchSchema = z.object({ note: noteSchema });

export const GET: APIRoute = withErrors(async (context) => {
  const auth = requireUser(context);
  if (auth instanceof Response) return auth;

  const result = await getResult(auth.supabase, auth.userId, context.params.id ?? "");
  if (!result) return json({ error: "Session not found" }, 404);
  return json(result);
});

export const DELETE: APIRoute = withErrors(async (context) => {
  const auth = requireUser(context);
  if (auth instanceof Response) return auth;

  const deleted = await deleteSession(auth.supabase, auth.userId, context.params.id ?? "");
  if (!deleted) return json({ error: "Session not found" }, 404);
  return new Response(null, { status: 204 });
});

export const PATCH: APIRoute = withErrors(async (context) => {
  const auth = requireUser(context);
  if (auth instanceof Response) return auth;

  const parsed = patchSchema.safeParse(await readJson(context.request));
  if (!parsed.success) return json({ error: "Invalid input" }, 400);

  const session = await setNote(auth.supabase, auth.userId, context.params.id ?? "", parsed.data.note);
  if (!session) return json({ error: "Session not found" }, 404);
  return json({ session });
});
