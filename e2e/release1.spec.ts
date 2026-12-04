import { expect, test, type Browser } from "@playwright/test";

const password = process.env.SEED_PASSWORD || "Jifunze@123";

async function signIn(browser: Browser, email: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/auth/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/dashboard");
  return page;
}

// Needs a freshly migrated and seeded database: it uses up the demo learner's tries.
test("Release 1: learner completes a lesson and the teacher sees the result", async ({ browser }) => {
  const learner = await signIn(browser, "learner@jifunze.ac.ke");
  // The dashboard now offers the first lesson through "Start learning" (the seeded lesson is "Cleaning My Body").
  await learner.getByRole("link", { name: /Start learning/ }).click();
  await expect(learner.getByRole("heading", { name: "Cleaning My Body" })).toBeVisible();

  const matching = learner.getByRole("region", { name: "Match the cleaning item" });
  await matching.getByRole("button", { name: /Start|Try again/ }).click();
  const pairs = [
    ["Brush teeth", "Toothbrush"],
    ["Wash hands", "Soap and water"],
    ["Dry the body", "Towel"],
    ["Tidy hair", "Comb"],
  ];
  for (const [prompt, target] of pairs) {
    await matching
      .locator("label", { has: learner.locator("span", { hasText: prompt }) })
      .locator("select")
      .selectOption({ label: target });
  }
  await matching.getByRole("button", { name: "Check my answers" }).click();
  await expect(matching.getByText("100%", { exact: true })).toBeVisible();
  await expect(matching.getByText("Quest complete: First steps")).toBeVisible();

  await learner.getByRole("link", { name: "Progress" }).click();
  await expect(learner.getByRole("cell", { name: "Match the cleaning item" }).first()).toBeVisible();

  const teacher = await signIn(browser, "teacher@jifunze.ac.ke");
  await teacher.getByRole("link", { name: "Amani Demo" }).click();
  await expect(teacher.getByRole("cell", { name: "Match the cleaning item" }).first()).toBeVisible();
});
