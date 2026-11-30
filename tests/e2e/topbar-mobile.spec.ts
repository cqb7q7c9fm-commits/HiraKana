// Guards the starter-leftovers fix: on a 390 px phone the signed-in Topbar stacks into two rows, so every control,
// including "Sign out", stays inside the viewport and the page does not scroll sideways.
import { test, expect } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 } });

test("signed-in Topbar fits a 390 px phone", async ({ page }) => {
  await page.goto("/");

  for (const control of [
    page.getByRole("link", { name: "Dashboard" }),
    page.getByRole("link", { name: "Practice", exact: true }),
    page.getByRole("link", { name: "Results" }),
    page.getByRole("button", { name: "Sign out" }),
  ]) {
    await expect(control).toBeVisible();
    const box = await control.boundingBox();
    if (!box) throw new Error("control has no bounding box");
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
  }

  const scrollsSideways = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(scrollsSideways).toBe(false);
});
