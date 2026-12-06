import { expect, test } from "@playwright/test";

// A parent creates an account, adds a child, and the child signs in with the issued details.
test("parent adds a child who then signs in and sees lessons", async ({ page }) => {
  const email = `parent-${Date.now()}@example.test`;
  await page.goto("/auth/register");
  await page.getByLabel("Your name").fill("Mama Wanjiru");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a-long-family-pass-1");
  await page.getByLabel("I am an adult creating a parent or guardian account.").check();
  await page.getByRole("button", { name: /create/i }).click();

  await page.getByLabel("Email or school ID").fill(email);
  await page.getByLabel("Password").fill("a-long-family-pass-1");
  await page.getByRole("button", { name: "Sign in" }).click();

  const add = page.getByRole("region", { name: "Add your child to start learning" });
  await add.getByLabel("Child's first name or nickname").fill("Wanjiru");
  for (const name of ["Save my child's lesson progress and stars", "Save quiz answers and scores", "Let my child's teacher see progress"]) {
    await add.getByLabel(name).check();
  }
  await add.getByRole("button", { name: "Add child" }).click();

  const details = page.getByRole("status").filter({ hasText: "is ready to play" });
  await expect(details).toBeVisible();
  const id = (await details.locator("dd").nth(0).innerText()).trim();
  const password = (await details.locator("dd").nth(1).innerText()).trim();
  expect(id).toMatch(/^JQ-H-/);

  await page.getByRole("button", { name: /sign out/i }).click();
  await page.getByLabel("Email or school ID").fill(id);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("link", { name: /Cleaning My Body/ }).first()).toBeVisible();
  await expect(page.getByText(/demo/i)).toHaveCount(0);
  await expect(page.getByText(/3D/)).toHaveCount(0);
});
