import { useEffect, useRef } from "react";
import { ArrowRight, Check, X } from "lucide-react";
import { useFocusOnChange } from "@/components/hooks/useFocusOnChange";
import { Button } from "@/components/ui/button";
import { ChoiceButton } from "@/components/ui/choice-button";
import { cn } from "@/lib/utils";
import type { Alphabet, Direction, Question } from "@/types";

interface Props {
  question: Question;
  index: number;
  total: number;
  direction: Direction;
  alphabet: Alphabet;
  selected: number | null;
  onAnswer: (optionIndex: number) => void;
  onNext: () => void;
}

export function QuestionStep({ question, index, total, direction, alphabet, selected, onAnswer, onNext }: Props) {
  const answered = selected !== null;
  const isCorrect = selected === question.correctIndex;
  const promptIsKana = direction === "kana-to-romaji";
  const optionsAreKana = direction === "romaji-to-kana";
  const isLast = index + 1 >= total;
  const correctText = question.options[question.correctIndex];

  // New question -> focus the progress + prompt; after answering -> focus "Next".
  const headingRef = useFocusOnChange<HTMLDivElement>(index);
  const nextRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (answered) nextRef.current?.focus();
  }, [answered]);

  return (
    <div className="space-y-6">
      <div ref={headingRef} tabIndex={-1} className="space-y-6 outline-none">
        <p className="text-muted-foreground text-center text-sm font-medium">
          {index + 1} / {total}
        </p>
        <p
          className={cn(
            "text-foreground text-center font-bold",
            promptIsKana ? "text-7xl leading-tight" : "text-6xl leading-tight",
          )}
          lang={promptIsKana ? "ja" : undefined}
        >
          {question.prompt}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {question.options.map((option, i) => {
          const isCorrectOption = answered && i === question.correctIndex;
          const isWrongChoice = answered && i === selected && i !== question.correctIndex;
          return (
            <ChoiceButton
              key={`${String(index)}-${option}`}
              disabled={answered}
              onClick={() => {
                onAnswer(i);
              }}
              variant={isCorrectOption ? "correct" : isWrongChoice ? "wrong" : answered ? "dimmed" : "default"}
              className="min-h-16 gap-2 px-3 py-2 text-2xl"
            >
              {isCorrectOption ? <Check className="size-6 shrink-0" aria-hidden="true" /> : null}
              {isWrongChoice ? <X className="size-6 shrink-0" aria-hidden="true" /> : null}
              <span lang={optionsAreKana ? "ja" : undefined}>{option}</span>
              {isCorrectOption ? <span className="sr-only">(correct answer)</span> : null}
              {isWrongChoice ? <span className="sr-only">(your answer)</span> : null}
            </ChoiceButton>
          );
        })}
      </div>

      <div aria-live="polite" className="min-h-14 text-center">
        {answered ? (
          <>
            <p className={cn("text-lg font-semibold", isCorrect ? "text-success" : "text-destructive")}>
              {isCorrect ? "Correct" : "Incorrect"}
            </p>
            <p className="text-muted-foreground">
              <span lang="ja">{question.entry[alphabet]}</span>
              {` = ${question.entry.romaji}`}
              <span className="sr-only"> (correct answer: {correctText})</span>
            </p>
          </>
        ) : null}
      </div>

      {answered ? (
        <Button ref={nextRef} size="lg" className="h-14 w-full text-base" onClick={onNext}>
          {isLast ? "Finish" : "Next"}
          <ArrowRight />
        </Button>
      ) : null}
    </div>
  );
}
