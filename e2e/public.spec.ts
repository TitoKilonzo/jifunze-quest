import { expect, test } from "@playwright/test";

test("a visitor can move between public pages and use the dropdowns", async ({ page }) => {
  await page.goto("/home");
  await page.getByLabel("Grade").selectOption("1");
  await page.getByLabel("Subject").selectOption("Environmental Activities");
  await expect(page.getByText("Social Environment › Cleaning My Body")).toBeVisible();
  await page.getByLabel("Grade").selectOption("5");
  // Every grade from 1 to 9 now has lessons, so Grade 5 lists its own subjects.
  await page.getByLabel("Subject").selectOption("Science and Technology");
  await expect(page.getByText("Solids, Liquids and Gases")).toBeVisible();

  await page.getByLabel("Topic").selectOption("Numbers");
  await page.getByLabel("What is 4 + 3?").selectOption({ label: "7" });
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByText("★ Correct. Well done!")).toBeVisible();

  const nav = page.getByRole("navigation", { name: "Main" });
  await nav.getByRole("link", { name: "FAQ" }).click();
  await expect(page).toHaveURL(/\/faq$/);
  await page.getByText("Can a child create their own account?").click();
  await expect(page.getByText(/Children cannot self-register/)).toBeVisible();

  await nav.getByRole("link", { name: "About" }).click();
  await expect(page).toHaveURL(/\/about$/);
  await page.getByLabel("I am a…").selectOption("Teacher");
  await expect(page.getByText("Manage assigned classrooms and track learner progress")).toBeVisible();

  await nav.getByRole("link", { name: "Contact" }).click();
  await expect(page).toHaveURL(/\/contact$/);
  await expect(page.getByLabel("Name")).toBeVisible();
  await expect(page.getByLabel("Phone")).toBeVisible();
  await expect(page.getByLabel("Message")).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy message" })).toHaveCount(0);

  await page.getByRole("link", { name: "Privacy", exact: true }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await page.getByRole("link", { name: "Terms", exact: true }).click();
  await expect(page).toHaveURL(/\/terms$/);

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Home" }).click();
  await expect(page).toHaveURL(/\/home$/);
});

test("the phone menu opens, navigates and closes", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/home");
  await page.getByRole("button", { name: "Menu" }).click();
  const nav = page.getByRole("navigation", { name: "Main" });
  await nav.getByRole("link", { name: "FAQ" }).click();
  await expect(page).toHaveURL(/\/faq$/);
  await expect(nav).toBeHidden();
  for (const path of ["/home", "/about", "/faq", "/contact", "/privacy", "/terms"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

test("learner dashboard shows real progress and keeps the mobile sidebar usable", async ({ page }) => {
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({
      status: 200,
      json: {
        user: { id: "learner-1", displayName: "Test Learner", roles: ["LEARNER"], mustChangePassword: false },
        csrfToken: "test-csrf",
      },
    }),
  );
  await page.route("**/api/v1/learner/curriculum", (route) =>
    route.fulfill({
      status: 200,
      json: {
        grades: [
          {
            level: 3,
            curriculumVersion: { name: "CBC", version: "1", sourceNote: "" },
            learningAreas: [
              {
                id: "area-1",
                name: "Mathematics",
                strands: [
                  {
                    title: "Numbers",
                    subStrands: [
                      {
                        title: "Counting",
                        outcomes: [
                          {
                            id: "outcome-1",
                            code: "M1",
                            description: "Count objects",
                            lessons: [{ id: "lesson-1", title: "Count together" }],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    }),
  );
  await page.route("**/api/v1/learner/progress", (route) =>
    route.fulfill({
      status: 200,
      json: {
        learner: { id: "learner-1", displayName: "Test Learner" },
        totalXp: 250,
        level: "Explorer",
        nextLevel: null,
        badges: [],
        lessons: [{ id: "lesson-1", title: "Count together", status: "COMPLETED" }],
        mastery: [],
        results: [],
      },
    }),
  );
  await page.route("**/api/v1/learner/quests", (route) =>
    route.fulfill({
      status: 200,
      json: {
        quests: [
          {
            id: "quest-1",
            title: "Daily practice",
            description: "Complete a learning activity.",
            status: "ASSIGNED",
            progress: { current: 1, target: 3, percent: 33 },
            rewardXp: 20,
          },
        ],
      },
    }),
  );

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/learner/dashboard");
  await expect(page.getByRole("heading", { name: "Welcome back, Test!" })).toBeVisible();
  await expect(page.getByText("250", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Current quest" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Leaderboard" })).toBeVisible();
  await page.getByText("Browse lessons", { exact: true }).click();
  await expect(page.getByRole("link", { name: "Count together", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Open navigation" }).click();
  const navigation = page.getByRole("navigation", { name: "Dashboard" });
  await navigation.getByRole("link", { name: "Subjects" }).click();
  await expect(page).toHaveURL(/\/learner\/subjects$/);
  await expect(page.getByRole("heading", { name: "My subjects" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open navigation" })).toHaveAttribute("aria-expanded", "false");
});

test("registration redirects to sign-in without signing the user in", async ({ page }) => {
  await page.route("**/api/v1/auth/register", async (route) => {
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ message: "Account created. Sign in to continue." }),
    });
  });
  await page.goto("/auth/register", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Your name").fill("Test Guardian");
  await page.getByLabel("Email").fill("guardian@example.test");
  await page.getByLabel("Password").fill("A secure test password");
  await page.getByLabel("I am an adult creating a parent or guardian account.").check();
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/auth\/sign-in\?registered=1$/);
  await expect(page.getByRole("status")).toHaveText("Your account has been created. Sign in, then add your child under My children.");
});

test("temporary-password accounts must change their password before continuing", async ({ page }) => {
  const user = { id: "temporary-user", displayName: "Temporary Teacher", roles: ["TEACHER"], mustChangePassword: true };
  await page.route("**/api/v1/auth/me", (route) => route.fulfill({ status: 401, json: { error: "Unauthenticated" } }));
  await page.route("**/api/v1/auth/sign-in", (route) =>
    route.fulfill({ status: 200, json: { user, csrfToken: "test-csrf" } }),
  );
  await page.route("**/api/v1/auth/change-password", async (route) => {
    expect(route.request().headers()["x-csrf-token"]).toBe("test-csrf");
    await route.fulfill({
      status: 200,
      json: { user: { ...user, mustChangePassword: false }, csrfToken: "next-csrf" },
    });
  });

  await page.goto("/auth/sign-in", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Email").fill("teacher@example.test");
  await page.getByLabel("Password").fill("Temporary Password 123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/auth\/change-password$/);
  await page.getByLabel("Temporary password").fill("Temporary Password 123!");
  await page.getByLabel("New password", { exact: true }).fill("A new secure password 456!");
  await page.getByLabel("Confirm new password").fill("A new secure password 456!");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page).toHaveURL(/\/teacher\/dashboard$/);
});

test("password reset request and reset form use the generic flow", async ({ page }) => {
  let resetRequest: { email: string } | undefined;
  await page.route("**/api/v1/auth/me", (route) => route.fulfill({ status: 401, json: { error: "Unauthenticated" } }));
  await page.route("**/api/v1/public/config", (route) =>
    route.fulfill({ status: 200, json: { passwordResetEnabled: true } }),
  );
  await page.route("**/api/v1/auth/forgot-password", async (route) => {
    resetRequest = route.request().postDataJSON();
    await route.fulfill({
      status: 202,
      json: { message: "If an account exists for that email, reset instructions will be sent." },
    });
  });
  await page.route("**/api/v1/auth/reset-password", async (route) => {
    expect(route.request().postDataJSON()).toEqual({
      token: "test-reset-token",
      newPassword: "A secure new password",
    });
    await route.fulfill({ status: 200, json: { message: "Password reset. Sign in with your new password." } });
  });

  await page.goto("/auth/forgot-password", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  await page.getByLabel("Email").fill("guardian@example.test");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toContainText("If an account exists");
  expect(resetRequest).toEqual({ email: "guardian@example.test" });

  await page.goto("/auth/reset-password?token=test-reset-token", { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(/\/auth\/reset-password$/);
  await page.getByLabel("New password", { exact: true }).fill("A secure new password");
  await page.getByLabel("Confirm new password").fill("A secure new password");
  await page.getByRole("button", { name: "Reset password" }).click();
  await expect(page).toHaveURL(/\/auth\/sign-in\?passwordReset=1$/);
  await expect(page.getByRole("status")).toContainText("Password reset");
});

test("lesson questions render ordering controls and accessible image/audio media", async ({ page }) => {
  const csrfToken = "test-csrf";
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({
      status: 200,
      json: {
        user: { id: "learner-1", displayName: "Test Learner", roles: ["LEARNER"], mustChangePassword: false },
        csrfToken,
      },
    }),
  );
  await page.route("**/api/v1/learner/lessons/media-test", (route) =>
    route.fulfill({
      status: 200,
      json: {
        lesson: {
          id: "media-test",
          title: "Media lesson",
          content: "Try each question.",
          outcome: { code: "M1", description: "Use media." },
          assessmentAvailable: true,
          activities: [
            {
              id: "activity-1",
              title: "Media activity",
              activityType: "MIXED",
              passMark: 70,
              maxAttempts: 3,
              xpReward: 10,
              attempts: [],
              questions: [
                {
                  id: "ordering-1",
                  questionType: "ORDERING",
                  content: "Put the steps in order.",
                  options: [
                    { key: "step-a", content: "Wash hands" },
                    { key: "step-b", content: "Dry hands" },
                  ],
                  media: null,
                },
                {
                  id: "image-1",
                  questionType: "IMAGE",
                  content: "What do you see?",
                  options: [
                    { key: "tree", content: "A tree" },
                    { key: "bird", content: "A bird" },
                  ],
                  media: {
                    mediaType: "IMAGE",
                    contentType: "image/png",
                    altText: "A red ball",
                    url: "data:image/png;base64,AA==",
                  },
                },
                {
                  id: "audio-1",
                  questionType: "AUDIO",
                  content: "Choose the spoken word.",
                  options: [
                    { key: "cat", content: "Cat" },
                    { key: "dog", content: "Dog" },
                  ],
                  media: {
                    mediaType: "AUDIO",
                    contentType: "audio/mpeg",
                    transcript: "Where is the cat?",
                    url: "data:audio/mpeg;base64,AA==",
                  },
                },
              ],
            },
          ],
        },
      },
    }),
  );
  await page.route("**/api/v1/learner/activities/activity-1/attempts", async (route) => {
    expect(route.request().headers()["x-csrf-token"]).toBe(csrfToken);
    await route.fulfill({ status: 201, json: { attempt: { id: "attempt-1" } } });
  });

  await page.goto("/learner/lessons/media-test", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByLabel("Position 1")).toBeVisible();
  await expect(page.getByRole("img", { name: "A red ball" })).toBeVisible();
  await expect(page.getByLabel("Audio question prompt")).toBeVisible();
  await expect(page.getByText("Where is the cat?")).toBeVisible();
});

test("admin media upload sends accessibility metadata and binary content", async ({ page }) => {
  const csrfToken = "admin-csrf";
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({
      status: 200,
      json: {
        user: { id: "admin-1", displayName: "Test Admin", roles: ["ADMIN"], mustChangePassword: false },
        csrfToken,
      },
    }),
  );
  await page.route("**/api/v1/admin/media/status", (route) =>
    route.fulfill({ status: 200, json: { configured: true } }),
  );
  await page.route("**/api/v1/admin/media*", (route) =>
    route.fulfill({
      status: 200,
      json: {
        assets: [],
        pagination: { total: 0, page: 1, pageSize: 10, totalPages: 1 },
        configured: true,
      },
    }),
  );
  await page.route("**/api/v1/admin/media/uploads", async (route) => {
    expect(route.request().postDataJSON()).toEqual({
      mediaType: "IMAGE",
      contentType: "image/png",
      sizeBytes: 8,
      altText: "A seedling growing in soil",
    });
    await route.fulfill({ status: 201, json: { asset: { id: "asset-1", mediaType: "IMAGE" } } });
  });
  await page.route("**/api/v1/admin/media/uploads/asset-1/content", async (route) => {
    expect(route.request().headers()["x-csrf-token"]).toBe(csrfToken);
    expect(route.request().headers()["content-type"]).toBe("image/png");
    expect(route.request().postDataBuffer()).toHaveLength(8);
    await route.fulfill({ status: 200, json: { asset: { id: "asset-1", status: "READY" } } });
  });

  await page.goto("/admin/media", { waitUntil: "domcontentloaded" });
  await page.getByLabel("File (maximum 5 MB; optimized toward 300 KB)").setInputFiles({
    name: "seedling.png",
    mimeType: "image/png",
    buffer: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  });
  await page.getByLabel("Alternative text").fill("A seedling growing in soil");
  await page.getByRole("button", { name: "Upload media" }).click();
  await expect(page.getByRole("status")).toContainText("asset-1");
});
