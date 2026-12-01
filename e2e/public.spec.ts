import { expect, test } from "@playwright/test";

test("a visitor can move between public pages and use the dropdowns", async ({ page }) => {
  await page.goto("/home");
  await page.getByLabel("Grade").selectOption("1");
  await page.getByLabel("Subject").selectOption("Environmental Activities");
  await expect(page.getByText("Social Environment › Cleaning My Body")).toBeVisible();
  await page.getByLabel("Grade").selectOption("5");
  await expect(page.getByText("Lessons for Grade 5 have not been published yet.")).toBeVisible();

  await page.getByLabel("Topic").selectOption("Numbers");
  await page.getByLabel("What is 4 + 3?").selectOption({ label: "7" });
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByText("★ Correct. Well done!")).toBeVisible();

  await page.getByLabel("I am a…").selectOption("Teacher");
  await page.getByRole("link", { name: "Ask us a question" }).click();
  await expect(page).toHaveURL(/\/contact/);
  await expect(page.getByLabel("I am a…")).toHaveValue("Teacher");

  const nav = page.getByRole("navigation", { name: "Main" });
  await nav.getByRole("button", { name: "About" }).click();
  await page.keyboard.press("Escape");
  await expect(nav.getByRole("link", { name: "Common questions" })).toBeHidden();
  await nav.getByRole("button", { name: "About" }).click();
  await nav.getByRole("link", { name: "Common questions" }).click();
  await expect(page).toHaveURL(/\/about#faq$/);
  await page.getByText("Can a child create an account?").click();
  await expect(page.getByText(/Children cannot register themselves/)).toBeVisible();

  await page.getByRole("navigation", { name: "Explore Jifunze Quest" }).getByRole("link", { name: "Home" }).click();
  await expect(page).toHaveURL(/\/home$/);
});

test("the phone menu opens, navigates and closes", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/home");
  await page.getByRole("button", { name: "Menu" }).click();
  const nav = page.getByRole("navigation", { name: "Main" });
  await nav.getByRole("button", { name: "Explore" }).click();
  await nav.getByRole("link", { name: "Try a practice question" }).click();
  await expect(page).toHaveURL(/#practice$/);
  await expect(nav).toBeHidden();
  for (const path of ["/home", "/about", "/contact"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});
