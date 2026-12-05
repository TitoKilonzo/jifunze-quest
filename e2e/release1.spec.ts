import { expect, test, type Page } from "@playwright/test";

const password = process.env.SEED_PASSWORD || "Jifunze@123";
const learner = { id: "learner-1", displayName: "Amani Demo", roles: ["LEARNER"], mustChangePassword: false };
const teacher = { id: "teacher-1", displayName: "Demo Teacher", roles: ["TEACHER"], mustChangePassword: false };
const lessonId = "lesson-1";
const activityId = "activity-1";
const attemptId = "attempt-1";
const questionId = "question-1";

function report(graded: boolean) {
  return {
    learner: { id: learner.id, displayName: learner.displayName },
    totalXp: graded ? 20 : 0,
    level: null,
    nextLevel: null,
    badges: [],
    lessons: [{ id: lessonId, title: "Cleaning My Body", status: graded ? "COMPLETED" : "IN_PROGRESS" }],
    mastery: [],
    results: graded
      ? [
          {
            attemptId,
            activity: "Match the cleaning item",
            attemptNumber: 1,
            score: 100,
            passed: true,
            submittedAt: "2026-01-01T00:00:00.000Z",
          },
        ]
      : [],
  };
}

async function signIn(page: Page, user: typeof learner | typeof teacher) {
  let signedIn = false;
  await page.route("**/api/v1/**", (route) =>
    route.fulfill({ status: 501, json: { error: { message: "Unexpected API request in E2E fixture" } } }),
  );
  await page.route("**/api/v1/auth/me", (route) =>
    signedIn
      ? route.fulfill({ status: 200, json: { user, csrfToken: "test-csrf" } })
      : route.fulfill({ status: 401, json: { error: { message: "Unauthenticated" } } }),
  );
  await page.route("**/api/v1/auth/sign-in", async (route) => {
    expect(route.request().postDataJSON()).toMatchObject({ password });
    signedIn = true;
    await route.fulfill({ status: 200, json: { user, csrfToken: "test-csrf" } });
  });
  await page.route("**/api/v1/public/config", (route) =>
    route.fulfill({ status: 200, json: { passwordResetEnabled: false } }),
  );

  await page.goto("/auth/sign-in");
  await page.getByLabel("Email").fill(user === learner ? "learner@example.test" : "teacher@example.test");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/dashboard");
}

test("Release 1: a consented learner completes a lesson and the teacher sees the result", async ({ browser }) => {
  let graded = false;
  const learnerPage = await browser.newPage();
  await signIn(learnerPage, learner);
  await learnerPage.route(`**/api/v1/learner/lessons/${lessonId}`, (route) =>
    route.fulfill({
      status: 200,
      json: {
        lesson: {
          id: lessonId,
          title: "Cleaning My Body",
          content: "We keep our bodies clean to stay healthy.",
          outcome: { code: "DEMO-ENV-G1-01", description: "Name items used to keep the body clean." },
          assessmentAvailable: true,
          activities: [
            {
              id: activityId,
              title: "Match the cleaning item",
              activityType: "MATCHING",
              passMark: 75,
              maxAttempts: 3,
              xpReward: 20,
              attempts: graded ? [{ id: attemptId, status: "GRADED", result: { score: 100, passed: true } }] : [],
              questions: [
                {
                  id: questionId,
                  questionType: "MATCHING",
                  content: "Match each job to the thing we use.",
                  options: [
                    { key: "prompt-1", side: "PROMPT", content: "Brush teeth" },
                    { key: "target-1", side: "TARGET", content: "Toothbrush" },
                    { key: "prompt-2", side: "PROMPT", content: "Wash hands" },
                    { key: "target-2", side: "TARGET", content: "Soap and water" },
                    { key: "prompt-3", side: "PROMPT", content: "Dry the body" },
                    { key: "target-3", side: "TARGET", content: "Towel" },
                    { key: "prompt-4", side: "PROMPT", content: "Tidy hair" },
                    { key: "target-4", side: "TARGET", content: "Comb" },
                  ],
                  media: null,
                },
              ],
            },
          ],
        },
      },
    }),
  );
  await learnerPage.route("**/api/v1/learner/tutor-status", (route) =>
    route.fulfill({ status: 200, json: { enabled: false } }),
  );
  await learnerPage.route(`**/api/v1/learner/activities/${activityId}/attempts`, (route) =>
    route.fulfill({ status: 201, json: { attempt: { id: attemptId } } }),
  );
  await learnerPage.route(`**/api/v1/learner/attempts/${attemptId}/submit`, async (route) => {
    graded = true;
    await route.fulfill({
      status: 200,
      json: {
        score: 100,
        passed: true,
        feedback: "Great work!",
        questions: [{ questionId, correct: true }],
        xpAwarded: 20,
        newBadges: [],
        newQuests: ["First steps"],
        newChallenges: [],
        duplicate: false,
      },
    });
  });
  await learnerPage.route("**/api/v1/learner/progress", (route) =>
    route.fulfill({ status: 200, json: report(graded) }),
  );

  await learnerPage.goto(`/learner/lessons/${lessonId}`);
  await expect(learnerPage.getByRole("heading", { name: "Cleaning My Body" })).toBeVisible();
  const matching = learnerPage.getByRole("region", { name: "Match the cleaning item" });
  await matching.getByRole("button", { name: "Start" }).click();
  const pairs = [
    ["Brush teeth", "Toothbrush"],
    ["Wash hands", "Soap and water"],
    ["Dry the body", "Towel"],
    ["Tidy hair", "Comb"],
  ];
  for (const [prompt, target] of pairs) {
    await matching
      .locator("label", { has: learnerPage.locator("span", { hasText: prompt }) })
      .locator("select")
      .selectOption({ label: target });
  }
  await matching.getByRole("button", { name: "Check my answers" }).click();
  await expect(matching.getByText("100%", { exact: true })).toBeVisible();
  await expect(matching.getByText("Quest complete: First steps")).toBeVisible();

  await learnerPage.goto("/learner/progress");
  await expect(learnerPage.getByRole("cell", { name: "Match the cleaning item" })).toBeVisible();
  await learnerPage.close();

  const teacherPage = await browser.newPage();
  await signIn(teacherPage, teacher);
  await teacherPage.route("**/api/v1/teacher/classrooms*", (route) =>
    route.fulfill({
      status: 200,
      json: {
        classrooms: [
          {
            id: "classroom-1",
            name: "Grade 1 Blue",
            gradeLevel: 1,
            members: [{ user: { id: learner.id, displayName: learner.displayName } }],
          },
        ],
        pagination: { total: 1, page: 1, pageSize: 10, totalPages: 1 },
      },
    }),
  );
  await teacherPage.route(`**/api/v1/teacher/learners/${learner.id}/report`, (route) =>
    route.fulfill({ status: 200, json: report(graded) }),
  );
  await teacherPage.goto("/teacher/reports");
  const resultRow = teacherPage.getByRole("row", { name: /Amani Demo/ });
  await expect(resultRow).toContainText("100% (Passed)");
  await teacherPage.close();
});
