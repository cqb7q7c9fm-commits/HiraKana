import { useState } from "react";
import { Play } from "lucide-react";
import { useRadioGroup } from "@/components/hooks/useRadioGroup";
import { Button } from "@/components/ui/button";
import { ChoiceButton } from "@/components/ui/choice-button";
import { KANA_GROUPS } from "@/lib/kana";
import { cn } from "@/lib/utils";
import type { Alphabet, Direction } from "@/types";

interface Props {
  initialAlphabet: Alphabet;
  initialDirection: Direction;
  initialGroup: string | null;
  starting: boolean;
  onStart: (alphabet: Alphabet, direction: Direction, group: string | null) => void | Promise<void>;
}

const ALPHABETS: { value: Alphabet; label: string; sample: string }[] = [
  { value: "hiragana", label: "Hiragana", sample: "あ" },
  { value: "katakana", label: "Katakana", sample: "ア" },
];

const DIRECTIONS: { value: Direction; label: string }[] = [
  { value: "kana-to-romaji", label: "Kana → romaji" },
  { value: "romaji-to-kana", label: "Romaji → kana" },
];

interface ChoiceGroupProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string; sample?: string }[];
  onChange: (value: T) => void;
}

function ChoiceGroup<T extends string>({ label, value, options, onChange }: ChoiceGroupProps<T>) {
  const radio = useRadioGroup(
    options.map((option) => option.value),
    value,
    onChange,
  );
  return (
    <div className="space-y-2">
      <p className="text-muted-foreground text-sm font-medium">{label}</p>
      <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-3" onKeyDown={radio.onKeyDown}>
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <ChoiceButton
              key={option.value}
              role="radio"
              aria-checked={checked}
              {...radio.itemProps(option.value)}
              onClick={() => {
                onChange(option.value);
              }}
              variant={checked ? "selected" : "default"}
              className={cn("min-h-16 flex-col px-3 py-2 text-base", !checked && "text-muted-foreground")}
            >
              {option.sample ? <span className="text-2xl">{option.sample}</span> : null}
              <span>{option.label}</span>
            </ChoiceButton>
          );
        })}
      </div>
    </div>
  );
}

const ALL_GROUPS = "all";

const GROUP_OPTIONS: { value: string; label: string; romaji?: string }[] = [
  { value: ALL_GROUPS, label: "All" },
  ...KANA_GROUPS.map((g) => ({ value: g.id, label: g.label, romaji: g.members.join(" ") })),
];

const GROUP_VALUES = GROUP_OPTIONS.map((option) => option.value);

function GroupChoice({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const radio = useRadioGroup(GROUP_VALUES, value, onChange);
  return (
    <div className="space-y-2">
      <p className="text-muted-foreground text-sm font-medium">Group</p>
      <div
        role="radiogroup"
        aria-label="Group"
        className="grid grid-cols-3 gap-2 sm:grid-cols-4"
        onKeyDown={radio.onKeyDown}
      >
        {GROUP_OPTIONS.map((option) => {
          const checked = option.value === value;
          return (
            <ChoiceButton
              key={option.value}
              role="radio"
              aria-checked={checked}
              {...radio.itemProps(option.value)}
              onClick={() => {
                onChange(option.value);
              }}
              variant={checked ? "selected" : "default"}
              className={cn("min-h-11 flex-col px-1.5 py-1.5 text-sm", !checked && "text-muted-foreground")}
            >
              <span>{option.label}</span>
              {option.romaji ? <span className="text-xs leading-tight">{option.romaji}</span> : null}
            </ChoiceButton>
          );
        })}
      </div>
    </div>
  );
}

export function SetupStep({ initialAlphabet, initialDirection, initialGroup, starting, onStart }: Props) {
  const [alphabet, setAlphabet] = useState<Alphabet>(initialAlphabet);
  const [direction, setDirection] = useState<Direction>(initialDirection);
  const [group, setGroup] = useState<string>(initialGroup ?? ALL_GROUPS);

  return (
    <div className="space-y-6">
      <h1 className="text-foreground text-center text-3xl font-bold">Practice</h1>
      <ChoiceGroup label="Alphabet" value={alphabet} options={ALPHABETS} onChange={setAlphabet} />
      <ChoiceGroup label="Direction" value={direction} options={DIRECTIONS} onChange={setDirection} />
      <GroupChoice value={group} onChange={setGroup} />
      <Button
        size="lg"
        className="h-14 w-full text-base"
        disabled={starting}
        aria-busy={starting}
        onClick={() => {
          void onStart(alphabet, direction, group === ALL_GROUPS ? null : group);
        }}
      >
        {starting ? (
          <>
            <span className="border-primary-foreground/30 border-t-primary-foreground size-4 animate-spin rounded-full border-2" />
            Starting…
          </>
        ) : (
          <>
            <Play />
            Start
          </>
        )}
      </Button>
    </div>
  );
}
