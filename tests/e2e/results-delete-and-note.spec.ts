// Results note and delete through the real UI (change results-delete-and-note). Pattern: tests/e2e/seed.spec.ts.
// Each test plays its own session, finds its row by the id the app received, and reads back from the server by reload.
import { test, expect } from "@playwright/test";
import type { Page, Response } from "@playwright/test";
import { playSession, waitForHydration } from "./practice-helpers";

const isCompleteOk = (r: Response) => /\/api\/practice\/sessions\/[^/]+\/complete$/.test(r.url()) && r.ok();

/** Plays one session, waits for the server to close it, and opens a freshly rendered /results. */
async function playAndOpenResults(page: Page) {
  const completed = page.waitForResponse(isCompleteOk);
  const played = await playSession(page);
  await completed;
  await page.goto("/results");
  await page.reload();
  await waitForHydration(page);
  const link = page.locator(`a[href="/results/${played.id}"]`);
  await expect(link).toContainText(`${played.correct}/10`);
  // The row is the list item that holds this session's link.
  const row = page.getByRole("listitem").filter({ has: link });
  return { played, link, row };
}

test("a note added to a result is shown after reload", async ({ page }) => {
  const { played, link, row } = await playAndOpenResults(page);

  await row.getByRole("button", { name: "Edit note" }).click();
  await row.getByRole("textbox", { name: "Note" }).fill("morning round");
  await row.getByRole("button", { name: "Save" }).click();
  await expect(link).toContainText("morning round");

  await page.reload();
  await expect(page.locator(`a[href="/results/${played.id}"]`)).toContainText("morning round");
});

test("cancelling a delete keeps the result, also after reload", async ({ page }) => {
  const { played, row } = await playAndOpenResults(page);

  await row.getByRole("button", { name: "Delete result" }).click();
  await expect(row.getByText("Delete?")).toBeVisible();
  await row.getByRole("button", { name: "Cancel" }).click();
  await expect(row.getByText("Delete?")).toHaveCount(0);

  await page.reload();
  await expect(page.locator(`a[href="/results/${played.id}"]`)).toContainText(`${played.correct}/10`);
});

test("a confirmed delete removes the result, also after reload", async ({ page }) => {
  const { played, row } = await playAndOpenResults(page);

  const deleted = page.waitForResponse((r) => r.url().endsWith(`/api/practice/sessions/${played.id}`) && r.ok());
  await row.getByRole("button", { name: "Delete result" }).click();
  await row.getByRole("button", { name: "Yes" }).click();
  await deleted;
  await expect(page.locator(`a[href="/results/${played.id}"]`)).toHaveCount(0);

  await page.reload();
  await expect(page.locator(`a[href="/results/${played.id}"]`)).toHaveCount(0);
});
