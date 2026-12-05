import { expect, test } from "@playwright/test";

const user = { id: "learner-1", displayName: "Amani Demo", roles: ["LEARNER"], mustChangePassword: false };
const curriculum = {
  grades: [
    {
      id: "g1",
      level: 1,
      name: "Grade 1",
      curriculumVersion: { id: "v1", version: "0.1.0", sourceNote: "DEMO" },
      learningAreas: [
        {
          id: "a1",
          name: "Environmental Activities",
          strands: [{ id: "s1", subStrands: [{ id: "ss1", outcomes: [{ id: "o1", lessons: [{ id: "lesson-1", title: "Cleaning My Body" }] }] }] }],
        },
      ],
    },
  ],
};

// With 3D switched off, or with no WebGL at all, every lesson is still one plain link away.
for (const mode of ["switched off", "without WebGL"]) {
  test(`learner dashboard lists lessons with 3D ${mode}`, async ({ page }) => {
    await page.addInitScript((off) => {
      if (off) localStorage.setItem("jq-3d", "off");
      else HTMLCanvasElement.prototype.getContext = () => null;
    }, mode === "switched off");
    await page.route("**/api/v1/**", (route) => route.fulfill({ status: 501, json: { error: { message: "No fixture" } } }));
    await page.route("**/api/v1/auth/me", (route) => route.fulfill({ status: 200, json: { user, csrfToken: "t" } }));
    await page.route("**/api/v1/learner/curriculum", (route) => route.fulfill({ status: 200, json: curriculum }));

    await page.goto("/learner/dashboard");
    const world = page.getByRole("region", { name: "Your quest world" });
    await expect(world.getByRole("link", { name: /Cleaning My Body/ })).toHaveAttribute("href", "/learner/lessons/lesson-1");
    await expect(world.locator("canvas")).toHaveCount(0);
  });
}

test("the clean-up game works with buttons and sends nothing to the server", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("jq-3d", "off"));
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") writes.push(request.url());
  });
  await page.route("**/api/v1/**", (route) => route.fulfill({ status: 501, json: { error: { message: "No fixture" } } }));
  await page.route("**/api/v1/auth/me", (route) => route.fulfill({ status: 200, json: { user, csrfToken: "t" } }));
  await page.route("**/api/v1/learner/lessons/lesson-1", (route) =>
    route.fulfill({
      status: 200,
      json: {
        lesson: { id: "lesson-1", title: "Cleaning My Body", content: "Wash.", activities: [], assessmentAvailable: true },
      },
    }),
  );

  await page.goto("/learner/lessons/lesson-1");
  const game = page.getByRole("region", { name: "Clean-up game" });
  await game.getByRole("button", { name: "Ball" }).click();
  await expect(game.getByRole("status")).toContainText("does not clean us");
  for (const name of ["Soap", "Toothbrush", "Towel", "Comb"]) await game.getByRole("button", { name }).click();
  await expect(game.getByRole("status")).toContainText("You found them all");
  expect(writes).toEqual([]);
});
