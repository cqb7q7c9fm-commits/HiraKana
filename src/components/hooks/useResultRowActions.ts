import { useState } from "react";
import type { SessionRecord } from "@/types";

/** Mirrors NOTE_MAX_LENGTH in `@/lib/services/session-store` (a server module, not imported into client code). */
export const NOTE_LIMIT = 100;

export type RowMode = "idle" | "editing" | "confirming";

/** Dev-only: renders a row in a given state without a request (used by /dev/kitchen-sink-results). */
export interface RowInitialState {
  mode?: RowMode;
  draft?: string;
  busy?: boolean;
  error?: string;
}

interface Options {
  session: SessionRecord;
  onDeleted: (id: string) => void;
  onNoteSaved: (id: string, note: string | null) => void;
  initialState?: RowInitialState;
}

const ENDPOINT = "/api/practice/sessions";

function failureMessage(status: number | null, action: "save" | "delete"): string {
  if (status === 401) return "Your session expired. Sign in again.";
  if (status === 404) return "This result no longer exists. Reload the page.";
  return action === "save" ? "Couldn't save the note. Try again." : "Couldn't delete the result. Try again.";
}

/** The stored note from a successful PATCH; falls back to what was sent when the body cannot be read. */
async function savedNote(response: Response, sent: string): Promise<string | null> {
  try {
    const data = (await response.json()) as { session: SessionRecord };
    return data.session.note;
  } catch {
    return sent === "" ? null : sent;
  }
}

/** State machine of one results row: idle, editing the note, confirming a delete, with busy and error flags. */
export function useResultRowActions({ session, onDeleted, onNoteSaved, initialState }: Options) {
  const [mode, setMode] = useState<RowMode>(initialState?.mode ?? "idle");
  const [draft, setDraft] = useState(initialState?.draft ?? session.note ?? "");
  const [busy, setBusy] = useState(initialState?.busy ?? false);
  const [error, setError] = useState<string | null>(initialState?.error ?? null);

  const trimmedLength = draft.trim().length;
  const overLimit = trimmedLength > NOTE_LIMIT;

  function startEdit() {
    if (busy) return;
    setDraft(session.note ?? "");
    setError(null);
    setMode("editing");
  }

  function startConfirm() {
    if (busy) return;
    setError(null);
    setMode("confirming");
  }

  function cancel() {
    if (busy) return;
    setError(null);
    setMode("idle");
  }

  async function saveNote() {
    if (busy || overLimit) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`${ENDPOINT}/${session.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: draft.trim() }),
      });
      if (!response.ok) {
        setError(failureMessage(response.status, "save"));
        setBusy(false);
        return;
      }
      onNoteSaved(session.id, await savedNote(response, draft.trim()));
      setBusy(false);
      setMode("idle");
    } catch {
      setError(failureMessage(null, "save"));
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`${ENDPOINT}/${session.id}`, { method: "DELETE" });
      // 404: already gone (another tab, repeated click). The wanted end state is reached, so drop the row.
      if (!response.ok && response.status !== 404) {
        setError(failureMessage(response.status, "delete"));
        setBusy(false);
        return;
      }
      // The row unmounts when the list drops it.
      onDeleted(session.id);
    } catch {
      setError(failureMessage(null, "delete"));
      setBusy(false);
    }
  }

  return {
    mode,
    draft,
    setDraft,
    busy,
    error,
    trimmedLength,
    overLimit,
    startEdit,
    startConfirm,
    cancel,
    saveNote,
    confirmDelete,
  };
}
