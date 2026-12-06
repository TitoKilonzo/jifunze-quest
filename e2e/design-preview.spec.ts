import { expect, test } from "@playwright/test";

test("learner world preview keeps an accessible list when 3D is switched off", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/design-preview/learner-home");

  await expect(page.getByRole("heading", { name: "Your learning islands" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("button", { name: /Try the next lesson/ })).toBeEnabled();
  await page.getByRole("button", { name: "Turn 3D off" }).click();

  await expect(page.getByRole("status")).toContainText("3D is off");
  await expect(page.getByRole("button", { name: /Try the next lesson/ })).toBeVisible();
  await page.getByRole("button", { name: "Turn 3D on" }).click();

  await expect(page.getByRole("button", { name: "Turn 3D off" })).toBeVisible();
});
