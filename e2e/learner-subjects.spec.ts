import { expect, test } from "@playwright/test";

const password = process.env.SEED_PASSWORD || "ChangeMe!123";

// JQ-702: phone width, keyboard only. Read-only, so it does not use up the demo learner's tries.
test.use({ viewport: { width: 360, height: 740 } });

test("learner browses subjects at 360px and opens a lesson by keyboard", async ({ page }) => {
  await page.goto("/auth/sign-in");
  await page.getByLabel("Email").fill("learner@jifunze.test");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/dashboard");

  await page.goto("/learner/subjects");
  await expect(page.getByRole("heading", { level: 1, name: "My subjects" })).toBeVisible();
  const noSideScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  expect(await noSideScroll()).toBe(true);

  const tile = page.locator("a.subject-tile").first();
  await tile.focus();
  await page.keyboard.press("Enter");
  await page.waitForURL("**/learner/subjects/*");
  expect(await noSideScroll()).toBe(true);

  const row = page.locator("a.lesson-row").first();
  await expect(row).toContainText(/Not started|In progress|Completed/);
  await row.focus();
  await page.keyboard.press("Enter");
  await page.waitForURL("**/learner/lessons/*");
});
