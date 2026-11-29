// risk: #1 (context/foundation/test-plan.md) — a finished session must be saved to the account and show up in the
// results with the right good/bad answers, also after a reload. Pattern: tests/e2e/seed.spec.ts.
// facets covered here (the seed only checks the score of the newest list row):
//   1. the score AND the wrongly answered characters are stored (read back on /results/<id> after reload);
//   2. a failed save is reported, the session stays out of the history, and Retry persists it.
// Each test finds its own session by the id the app received, so parallel runs on the shared test user don't clash.
// Cleanup: none. A delete exists (see results-delete-and-note.spec.ts) but these tests deliberately do not use it:
// every run uses unique sessions.
import { test, expect } from "@playwright/test";
import type { Response } from "@playwright/test";
import { playSession } from "./practice-helpers";

const isCompleteOk = (r: Response) => /\/api\/practice\/sessions\/[^/]+\/complete$/.test(r.url()) && r.ok();

test("stored score and wrong characters match the answers given, after reload", async ({ page }) => {
  const completed = page.waitForResponse(isCompleteOk);
  const played = await playSession(page);
  // Not the summary and not the "Saved" banner (it flashes once the answers are sent, before the session is
  // closed): wait for the server to confirm the completion.
  await completed;

  // History row for exactly this session, from a server render after a reload.
  await page.goto("/results");
  await page.reload();
  await expect(page.locator(`a[href="/results/${played.id}"]`)).toContainText(`${played.correct}/10`);

  await page.goto(`/results/${played.id}`);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Session result" })).toBeVisible();
  await expect(page.getByText(`${played.correct}/10`, { exact: true })).toBeVisible();
  if (played.mistakes.length === 0) {
    await expect(page.getByText("Perfect session!")).toBeVisible();
  } else {
    await expect(page.getByRole("heading", { name: "Characters to review" })).toBeVisible();
    const listed = page.getByRole("listitem");
    await expect(listed).toHaveCount(played.mistakes.length);
    for (const romaji of played.mistakes) {
      await expect(listed.filter({ has: page.getByText(romaji, { exact: true }) })).toHaveCount(1);
    }
  }
});

test("a failed save is reported, kept out of the results, and persisted by Retry", async ({ page }) => {
  let failComplete = true;
  await page.route("**/api/practice/sessions/*/complete", async (route) => {
    if (failComplete) await route.fulfill({ status: 500, json: { error: "forced by test" } });
    else await route.continue();
  });

  const played = await playSession(page);
  await expect(page.getByText("Not saved", { exact: true })).toBeVisible();

  // The summary shows a score, but the server holds no completed session.
  const history = await page.context().newPage();
  await history.goto("/results");
  await expect(history.locator(`a[href="/results/${played.id}"]`)).toHaveCount(0);

  failComplete = false;
  const completed = page.waitForResponse(isCompleteOk);
  await page.getByRole("button", { name: "Retry" }).click();
  await completed;
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();

  await history.reload();
  await expect(history.locator(`a[href="/results/${played.id}"]`)).toContainText(`${played.correct}/10`);
});
