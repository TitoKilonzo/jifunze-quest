import { expect, test } from "@playwright/test";

// JQ-803: keyboard navigation, labeled controls, 360px layout, and throttled network checks.
test("public and sign-in pages pass keyboard, label, and 360px layout checks", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });

  for (const path of ["/home", "/about", "/contact", "/auth/sign-in"]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    const noHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    );
    expect(noHorizontalOverflow, `overflow on ${path}`).toBe(true);
  }

  // Keyboard-only sign-in form reachability with Email or school ID label
  await page.goto("/auth/sign-in", { waitUntil: "domcontentloaded" });
  const idInput = page.getByLabel("Email or school ID");
  const pwInput = page.getByLabel("Password");
  await expect(idInput).toBeVisible();
  await expect(pwInput).toBeVisible();
  await idInput.focus();
  await page.keyboard.type("JQ-G1-001");
  await page.keyboard.press("Tab");
  await expect(pwInput).toBeFocused();
});

test("learner portal supports skip link and renders assignments under slow-network latency", async ({ page }) => {
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({
      status: 200,
      json: {
        user: { id: "learner-1", displayName: "Test Learner", roles: ["LEARNER"], mustChangePassword: false },
        csrfToken: "test-csrf",
      },
    }),
  );

  // Simulate slow 3G API response (~450ms) and verify loading status + accessible rendering
  await page.route("**/api/v1/learner/assignments*", async (route) => {
    await new Promise((r) => setTimeout(r, 450));
    await route.fulfill({
      status: 200,
      json: {
        assignments: [
          {
            id: "assign-1",
            classroomName: "Grade 1 Blue",
            title: "Number bonds 1 to 10",
            instructions: "Complete all 3 questions.",
            dueAt: new Date(Date.now() + 86_400_000).toISOString(),
            activityId: "act-1",
            activityTitle: "Adding numbers",
            lessonId: "lesson-1",
            lessonTitle: "Counting together",
            status: "DUE",
            bestScore: null,
          },
        ],
      },
    });
  });

  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/learner/assignments", { waitUntil: "domcontentloaded" });

  // The app loads in pieces, so wait until the page layout (and its skip link) exists.
  // Pressing Tab before that moves focus before the skip link is on the page.
  const skipLink = page.getByRole("link", { name: "Skip to content" });
  await expect(skipLink).toBeAttached();

  // Skip link should become focusable with keyboard Tab
  await page.keyboard.press("Tab");
  await expect(skipLink).toBeFocused();

  await expect(page.getByRole("heading", { name: "Number bonds 1 to 10" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open lesson" })).toBeVisible();
  const noOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
  );
  expect(noOverflow).toBe(true);
});
