// Hard-coded UI values check (10x-ui contract). Zero dependencies on purpose.
// Fails on literal colours, Tailwind palette classes and arbitrary px/rem values in views that were already cleaned up.
// Usage: node scripts/check-hardcoded-ui.mjs [files...]   (no args: the CLEANED_VIEWS below; lint-staged passes staged files)
// Use role tokens instead (bg-card, text-muted-foreground, bg-primary...). Values live in src/styles/global.css.
import { readFileSync } from "node:fs";

// Extend this list whenever another view is cleaned up (and add it to "lint-staged" in package.json).
const CLEANED_VIEWS = [
  "src/pages/dashboard.astro",
  "src/pages/dev/kitchen-sink.astro",
  "src/pages/practice.astro",
  "src/pages/dev/kitchen-sink-practice.astro",
  "src/components/practice/PracticeApp.tsx",
  "src/components/practice/SetupStep.tsx",
  "src/components/practice/QuestionStep.tsx",
  "src/components/practice/SummaryStep.tsx",
  "src/components/practice/SyncBanner.tsx",
  "src/components/ui/choice-button.tsx",
  "src/components/ui/spinner.tsx",
  "src/pages/hot-5.astro",
  "src/components/HotFiveList.astro",
  "src/pages/dev/kitchen-sink-hot-5.astro",
  "src/pages/mastery.astro",
  "src/components/mastery/MasteryGrid.astro",
  "src/components/ui/badge.tsx",
  "src/pages/dev/kitchen-sink-mastery.astro",
  "src/pages/results/index.astro",
  "src/components/results/ResultsList.astro",
  "src/pages/dev/kitchen-sink-results.astro",
  "src/components/results/ResultsListItems.tsx",
  "src/components/results/ResultRow.tsx",
  "src/pages/results/[id].astro",
  "src/components/results/ResultDetail.astro",
  "src/pages/dev/kitchen-sink-results-detail.astro",
  "src/pages/auth/signin.astro",
  "src/pages/auth/signup.astro",
  "src/pages/auth/confirm-email.astro",
  "src/components/auth/FormField.tsx",
  "src/components/auth/PasswordToggle.tsx",
  "src/components/auth/ServerError.tsx",
  "src/components/auth/SignInForm.tsx",
  "src/components/auth/SignUpForm.tsx",
  "src/components/auth/SubmitButton.tsx",
  "src/components/auth/AuthStatesFixture.tsx",
  "src/components/ui/input.tsx",
  "src/pages/dev/kitchen-sink-auth.astro",
  "src/components/Welcome.astro",
  "src/components/Topbar.astro",
  "src/components/Banner.astro",
  "src/components/ui/button.tsx",
  "src/pages/dev/kitchen-sink-landing.astro",
];

const PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black";
const UTILITY =
  "bg|text|border|ring|ring-offset|outline|from|via|to|fill|stroke|shadow|inset-shadow|divide|accent|caret|decoration|placeholder";
const HARDCODED = new RegExp(
  [
    "(?<!href=[\"'])#[0-9a-fA-F]{3,8}\\b",
    "rgba?\\(",
    "hsla?\\(",
    "oklch\\(",
    "-\\[-?[0-9.]+(px|rem|em|vh|vw|%)\\]",
    `\\b(${UTILITY})-(${PALETTE})\\b`,
  ].join("|"),
);

const files = process.argv.length > 2 ? process.argv.slice(2) : CLEANED_VIEWS;
let hits = 0;

for (const file of files) {
  let source;
  try {
    source = readFileSync(file, "utf8");
  } catch (error) {
    hits++;
    console.error(`${file}: cannot read (${error instanceof Error ? error.message : String(error)})`);
    continue;
  }
  source.split("\n").forEach((line, index) => {
    if (HARDCODED.test(line)) {
      hits++;
      console.error(`${file}:${index + 1}: ${line.trim()}`);
    }
  });
}

if (hits > 0) {
  console.error(
    `\nFAIL: ${hits} hard-coded UI value(s). Use role tokens from src/styles/global.css and components from src/components/ui/ instead.`,
  );
  process.exit(1);
}
console.log(`OK: no hard-coded UI values in ${files.length} file(s).`);
