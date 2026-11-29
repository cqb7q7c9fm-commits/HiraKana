// Seed for /10x-e2e. Protects risk #1 (context/foundation/test-plan.md): a finished session must be saved to the
// account and appear in the results history, proven by a server read (reload of /results), not by the summary screen.
import { test, expect } from "@playwright/test";
import type { Response } from "@playwright/test";
import { playSession } from "./practice-helpers";

const isCompleteOk = (r: Response) => /\/api\/practice\/sessions\/[^/]+\/complete$/.test(r.url()) && r.ok();

test("finished practice session appears in results after reload", async ({ page }) => {
  const completed = page.waitForResponse(isCompleteOk);
  // Answers all 10 questions, tallying correct answers from the feedback the app shows after each click.
  const played = await playSession(page);
  // Not the summary score and not the "Saved" banner (it shows before the session is closed): wait for the server.
  await completed;

  // Server read: a fresh navigation to the history, then a reload of it. The row is found by this session's own id,
  // so parallel runs on the shared test user cannot interfere.
  await page.goto("/results");
  await page.reload();
  await expect(page.locator(`a[href="/results/${played.id}"]`)).toContainText(`${played.correct}/10`);
  // Cleanup: none. A delete exists (see results-delete-and-note.spec.ts) but is deliberately not used here: every run uses unique sessions.
});
