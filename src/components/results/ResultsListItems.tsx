import { useEffect, useRef, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { ResultRow } from "@/components/results/ResultRow";
import type { RowInitialState } from "@/components/hooks/useResultRowActions";
import { cn } from "@/lib/utils";
import type { SessionRecord } from "@/types";

interface Props {
  sessions: SessionRecord[];
  /** Dev-only: starts rows in a given state, keyed by session id (used by /dev/kitchen-sink-results). */
  initialStates?: Record<string, RowInitialState>;
}

export function ResultsListItems({ sessions: initialSessions, initialStates }: Props) {
  const [sessions, setSessions] = useState(initialSessions);
  // Latest list, so a delete or note update that finishes late never works from a stale render's copy.
  const sessionsRef = useRef(initialSessions);
  function updateSessions(next: SessionRecord[]) {
    sessionsRef.current = next;
    setSessions(next);
  }
  const links = useRef(new Map<string, HTMLAnchorElement>());
  const startLink = useRef<HTMLAnchorElement>(null);
  /** Session id whose link gets focus after a delete; "start" means the Start practice link. */
  const focusTarget = useRef<string | null>(null);

  useEffect(() => {
    const target = focusTarget.current;
    if (!target) return;
    focusTarget.current = null;
    (target === "start" ? startLink.current : links.current.get(target))?.focus();
  }, [sessions]);

  function handleDeleted(id: string) {
    const index = sessionsRef.current.findIndex((session) => session.id === id);
    const remaining = sessionsRef.current.filter((session) => session.id !== id);
    // The next row takes the deleted row's place; when the last row was deleted, the previous one gets focus.
    focusTarget.current = remaining.length === 0 ? "start" : remaining[Math.min(index, remaining.length - 1)].id;
    updateSessions(remaining);
  }

  function handleNoteSaved(id: string, note: string | null) {
    updateSessions(sessionsRef.current.map((session) => (session.id === id ? { ...session, note } : session)));
  }

  if (sessions.length === 0) {
    return (
      <div className="text-center">
        <p className="text-muted-foreground">No completed sessions yet.</p>
        <a ref={startLink} href="/practice" className={cn(buttonVariants({ size: "lg" }), "mt-4")}>
          Start practice
        </a>
      </div>
    );
  }

  return (
    <ul className="space-y-2">
      {sessions.map((session) => (
        <ResultRow
          key={session.id}
          session={session}
          onDeleted={handleDeleted}
          onNoteSaved={handleNoteSaved}
          linkRef={(element) => {
            if (element) links.current.set(session.id, element);
            else links.current.delete(session.id);
          }}
          initialState={initialStates?.[session.id]}
        />
      ))}
    </ul>
  );
}
