import { RotateCcw, Settings } from "lucide-react";
import { useFocusOnChange } from "@/components/hooks/useFocusOnChange";
import type { SyncStatus } from "@/components/hooks/useAnswerSync";
import { SyncBanner } from "@/components/practice/SyncBanner";
import { Button } from "@/components/ui/button";
import { KANA } from "@/lib/kana";
import { uniqueRomaji } from "@/lib/services/session";
import type { Alphabet, AnswerRecord, SessionResult } from "@/types";

interface Props {
  alphabet: Alphabet;
  score: number;
  total: number;
  answers: AnswerRecord[];
  result: SessionResult | null;
  syncStatus: SyncStatus;
  sessionExpired: boolean;
  onRetry: () => void;
  starting?: boolean;
  onPracticeAgain: () => void;
  onChangeSettings: () => void;
}

export function SummaryStep({
  alphabet,
  score,
  total,
  answers,
  result,
  syncStatus,
  sessionExpired,
  onRetry,
  starting = false,
  onPracticeAgain,
  onChangeSettings,
}: Props) {
  // Saved result from the server when available; otherwise the local result.
  const shownScore = result?.session.score ?? score;
  const shownTotal = result?.session.total ?? total;
  const mistakenRomaji = result
    ? uniqueRomaji(result.mistakes)
    : uniqueRomaji(
        answers.filter((a) => a.chosenIndex !== a.question.correctIndex).map((a) => a.question.entry.romaji),
      );
  const wrong = mistakenRomaji.map((romaji) => ({
    romaji,
    kana: KANA.find((entry) => entry.romaji === romaji)?.[alphabet],
  }));
  const headingRef = useFocusOnChange<HTMLHeadingElement>(true);

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 ref={headingRef} tabIndex={-1} className="text-foreground text-3xl font-bold outline-none">
          Session complete
        </h1>
        <p className="text-foreground mt-3 text-5xl font-bold">
          {shownScore}/{shownTotal}
        </p>
        <SyncBanner status={syncStatus} sessionExpired={sessionExpired} onRetry={onRetry} className="mt-2" />
      </div>

      {wrong.length === 0 ? (
        <p className="text-success text-center">Perfect session! Every character was recognised correctly.</p>
      ) : (
        <div className="space-y-2">
          <h2 className="text-muted-foreground text-sm font-medium">Characters to review</h2>
          <ul className="space-y-2">
            {wrong.map(({ romaji, kana }) => (
              <li
                key={romaji}
                className="border-border bg-secondary flex items-center justify-between rounded-xl border px-4 py-3"
              >
                <span className="text-3xl" lang="ja">
                  {kana}
                </span>
                <span className="text-muted-foreground text-lg">{romaji}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button
          size="lg"
          className="h-14 flex-1 text-base"
          disabled={starting}
          aria-busy={starting}
          onClick={onPracticeAgain}
        >
          {starting ? (
            <>
              <span className="border-primary-foreground/30 border-t-primary-foreground size-4 animate-spin rounded-full border-2" />
              Starting…
            </>
          ) : (
            <>
              <RotateCcw />
              Practice again
            </>
          )}
        </Button>
        <Button size="lg" variant="outline" className="h-14 flex-1 text-base" onClick={onChangeSettings}>
          <Settings />
          Change settings
        </Button>
      </div>
      <p className="text-center">
        <a
          href="/results"
          className="text-muted-foreground hover:text-foreground text-sm transition-colors hover:underline"
        >
          View history
        </a>
      </p>
    </div>
  );
}
