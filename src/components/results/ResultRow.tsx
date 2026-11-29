import { useEffect, useRef } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useResultRowActions, NOTE_LIMIT, type RowInitialState } from "@/components/hooks/useResultRowActions";
import { cn } from "@/lib/utils";
import { formatSessionDate, DIRECTION_LABELS, ALPHABET_LABELS } from "@/lib/results-format";
import type { SessionRecord } from "@/types";

interface Props {
  session: SessionRecord;
  onDeleted: (id: string) => void;
  onNoteSaved: (id: string, note: string | null) => void;
  /** Receives the row's detail link so the list can move focus to it after a neighbour is deleted. */
  linkRef?: (element: HTMLAnchorElement | null) => void;
  /** Dev-only: starts the row in a given state (editing, confirming, busy, error) for the visual gate. */
  initialState?: RowInitialState;
}

export function ResultRow({ session, onDeleted, onNoteSaved, linkRef, initialState }: Props) {
  const row = useResultRowActions({ session, onDeleted, onNoteSaved, initialState });
  const { mode } = row;

  const inputRef = useRef<HTMLInputElement>(null);
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);
  const cancelDeleteRef = useRef<HTMLButtonElement>(null);
  const previousMode = useRef(mode);

  // Entering edit mode focuses the field; leaving a mode returns focus to the control that opened it.
  useEffect(() => {
    const before = previousMode.current;
    previousMode.current = mode;
    if (before === mode) return;
    if (mode === "editing") inputRef.current?.focus();
    // Destructive prompt: focus lands on the safe choice, so Enter or Space cannot delete by accident.
    else if (mode === "confirming") cancelDeleteRef.current?.focus();
    else if (before === "editing") editButtonRef.current?.focus();
    else if (before === "confirming") deleteButtonRef.current?.focus();
  }, [mode]);

  // Escape cancels edit and confirm.
  useEffect(() => {
    if (mode === "idle") return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") row.cancel();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  });

  const perfect = session.score === session.total;
  // Identifies the result in the icon buttons' names; every row would otherwise read the same to a screen reader.
  const rowLabel = `${formatSessionDate(session.completedAt ?? session.createdAt)}, ${session.score ?? 0}/${session.total}`;

  return (
    <li className="space-y-2">
      <div className="flex items-center gap-2">
        <a
          ref={linkRef}
          href={`/results/${session.id}`}
          className="border-border bg-muted hover:bg-accent focus-visible:ring-ring/50 flex min-w-0 flex-1 items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors outline-none focus-visible:ring-3"
        >
          <span className="min-w-0">
            <span className="text-muted-foreground block text-sm">
              {formatSessionDate(session.completedAt ?? session.createdAt)}
            </span>
            <span className="text-foreground block break-words">
              {ALPHABET_LABELS[session.alphabet]} · {DIRECTION_LABELS[session.direction]}
            </span>
            {session.note ? (
              <span className="text-muted-foreground block text-sm break-words">{session.note}</span>
            ) : null}
          </span>
          <span className={cn("shrink-0 text-2xl font-bold", perfect ? "text-success" : "text-foreground")}>
            <span className="sr-only">Score </span>
            {session.score ?? 0}/{session.total}
          </span>
        </a>
        <Button
          ref={editButtonRef}
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Edit note for ${rowLabel}`}
          disabled={row.busy}
          onClick={row.startEdit}
        >
          <Pencil aria-hidden="true" />
        </Button>
        <Button
          ref={deleteButtonRef}
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Delete result for ${rowLabel}`}
          disabled={row.busy}
          onClick={row.startConfirm}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>

      {mode === "editing" ? (
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            void row.saveNote();
          }}
        >
          <Input
            ref={inputRef}
            value={row.draft}
            onChange={(event) => {
              row.setDraft(event.target.value);
            }}
            aria-label="Note"
            aria-invalid={row.overLimit}
            disabled={row.busy}
            placeholder="Add a note"
            autoComplete="off"
          />
          <div className="flex items-center justify-between gap-2">
            <span className={cn("text-sm", row.overLimit ? "text-destructive" : "text-muted-foreground")}>
              {row.trimmedLength}/{NOTE_LIMIT}
            </span>
            <div className="flex gap-2">
              <Button type="button" size="sm" variant="outline" disabled={row.busy} onClick={row.cancel}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={row.busy || row.overLimit}>
                {row.busy ? <Spinner /> : null}
                Save
              </Button>
            </div>
          </div>
        </form>
      ) : null}

      {mode === "confirming" ? (
        <div className="flex items-center justify-end gap-2">
          <span className="text-foreground mr-auto text-sm">Delete?</span>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={row.busy}
            onClick={() => void row.confirmDelete()}
          >
            {row.busy ? <Spinner /> : null}
            Yes
          </Button>
          <Button
            ref={cancelDeleteRef}
            type="button"
            size="sm"
            variant="outline"
            disabled={row.busy}
            onClick={row.cancel}
          >
            Cancel
          </Button>
        </div>
      ) : null}

      {row.error ? (
        <p role="alert" className="text-destructive text-sm">
          {row.error}
        </p>
      ) : null}
    </li>
  );
}
