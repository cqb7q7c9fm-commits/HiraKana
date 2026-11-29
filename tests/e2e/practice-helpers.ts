import { expect, type Page } from "@playwright/test";

/** Every React island has hydrated; a click before that is silently dropped (the Start click is not idempotent). */
export async function waitForHydration(page: Page) {
  await page.waitForFunction(() => !document.querySelector("astro-island[ssr]"));
}

export interface PlayedSession {
  /** Server id of the session, read from the create call the app itself makes. */
  id: string;
  /** Number of "Correct" feedbacks observed. */
  correct: number;
  /** Distinct romaji of the characters answered wrong, read from the feedback line "<kana> = <romaji>". */
  mistakes: string[];
}

/**
 * Starts a session and answers all 10 questions with the first option, tallying the outcome from the feedback
 * the app shows after each click. Stops on the summary screen ("Session complete").
 */
export async function playSession(page: Page): Promise<PlayedSession> {
  await page.goto("/practice");
  await waitForHydration(page);

  const created = page.waitForResponse(
    (r) => r.url().endsWith("/api/practice/sessions") && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: /^start/i }).click();
  const createdResponse = await created;
  expect(createdResponse.status()).toBe(201);
  const { id } = (await createdResponse.json()) as { id: string };

  let correct = 0;
  const mistakes = new Set<string>();
  for (let i = 1; i <= 10; i++) {
    await expect(page.getByText(`${i} / 10`)).toBeVisible();
    await page
      .getByRole("button", { disabled: false })
      .filter({ hasNotText: /next|finish/i })
      .first()
      .click();
    const feedback = page.getByText(/^(Correct|Incorrect)$/);
    await expect(feedback).toBeVisible();
    if ((await feedback.textContent()) === "Correct") {
      correct++;
    } else {
      const line = await page.getByText(/ = [a-z]+/).textContent();
      mistakes.add(/ = ([a-z]+)/.exec(line ?? "")?.[1] ?? "");
    }
    await page.getByRole("button", { name: i === 10 ? "Finish" : "Next" }).click();
  }
  await expect(page.getByRole("heading", { name: "Session complete" })).toBeVisible();
  expect(mistakes.has("")).toBe(false);
  return { id, correct, mistakes: [...mistakes] };
}
