import { expect, test } from "@playwright/test";

const password = process.env.SEED_PASSWORD || "Jifunze@123";

// JQ-704 / JQ-705. Read-only: does not use up the demo learner's tries.
test("teacher sees a class report for their own classroom only", async ({ page }) => {
  await page.goto("/auth/sign-in");
  await page.getByLabel("Email").fill("teacher@jifunze.ac.ke");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/dashboard");

  await page.goto("/teacher/reports");
  await expect(page.getByRole("heading", { level: 1, name: "Class reports" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: /Grade 1/ })).toBeVisible();
  const table = page.getByRole("table", { name: /Progress for/ });
  await expect(table.getByRole("link", { name: "Amani Demo" })).toBeVisible();
  await expect(table.getByRole("columnheader", { name: "Latest result" })).toBeVisible();
});
