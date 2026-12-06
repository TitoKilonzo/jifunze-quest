import { Link } from "react-router-dom";
import type { CurriculumGrade, LearnerAssignment, LearnerReport, QuestSummary } from "@jq/shared-types";
import { BackButton, ErrorNote, Loading, Title } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { ReportView } from "../../components/ReportView";
import { useAuth } from "../auth/AuthContext";
import { WorldPanel } from "../../components/world/WorldPanel";

export function LearnerDashboard() {
  const { user } = useAuth();
  const { data, error } = useApi<{ grades: CurriculumGrade[] }>("/learner/curriculum");
  const { data: report, error: reportError } = useApi<LearnerReport>("/learner/progress");
  const { data: questData, error: questError } = useApi<{ quests: QuestSummary[] }>("/learner/quests");
  const { data: assignmentData } = useApi<{ assignments: LearnerAssignment[] }>("/learner/assignments");
  if (error) return <ErrorNote message={error} />;
  if (!data) return <Loading />;

  const featuredLesson = data.grades
    .flatMap((grade) =>
      grade.learningAreas.flatMap((area) =>
        area.strands.flatMap((strand) =>
          strand.subStrands.flatMap((subStrand) =>
            subStrand.outcomes.flatMap((outcome) =>
              outcome.lessons.map((lesson) => ({ grade: grade.level, area, lesson })),
            ),
          ),
        ),
      ),
    )
    .at(0);
  const learningAreaCount = data.grades.reduce((count, grade) => count + grade.learningAreas.length, 0);
  const completedLessons = report?.lessons.filter((lesson) => lesson.status === "COMPLETED").length ?? 0;
  const activeQuest = questData?.quests.find((quest) => quest.status === "ASSIGNED");
  const openAssignments = (assignmentData?.assignments ?? []).filter((a) => a.status !== "COMPLETED").slice(0, 2);

  return (
    <div className="learner-dashboard">
      <section className="learner-welcome">
        <div className="learner-welcome-copy">
          <p className="learner-eyebrow">YOUR LEARNING ADVENTURE</p>
          <Title>Welcome back, {user?.displayName.split(/\s+/)[0] ?? "learner"}!</Title>
          <p>Pick up where you left off or explore something new today.</p>
          <div className="learner-welcome-actions">
            {featuredLesson ? (
              <Link className="btn" to={`/learner/lessons/${featuredLesson.lesson.id}`}>
                Start learning <span aria-hidden="true">→</span>
              </Link>
            ) : (
              <Link className="btn" to="/learner/subjects">
                Explore subjects <span aria-hidden="true">→</span>
              </Link>
            )}
            <Link className="learner-secondary-action" to="/learner/progress">
              View my progress
            </Link>
          </div>
          {featuredLesson && (
            <p className="learner-featured-caption">
              A good place to start: Grade {featuredLesson.grade} · {featuredLesson.area.name}
            </p>
          )}
        </div>
        <div className="learner-welcome-art" aria-hidden="true">
          <div className="learner-art-orbit learner-art-orbit--outer" />
          <div className="learner-art-orbit learner-art-orbit--inner" />
          <div className="learner-art-book">
            <span>JQ</span>
            <i />
            <i />
            <i />
          </div>
          <span className="learner-art-star learner-art-star--one">✦</span>
          <span className="learner-art-star learner-art-star--two">★</span>
        </div>
      </section>

      <WorldPanel grades={data.grades} report={report} />

      <section className="learner-stat-grid" aria-label="Learning summary">
        <article className="learner-stat-card">
          <span className="learner-stat-icon" aria-hidden="true">
            ✦
          </span>
          <p className="learner-stat-label">Total XP</p>
          <strong>{report?.totalXp ?? "—"}</strong>
        </article>
        <article className="learner-stat-card">
          <span className="learner-stat-icon learner-stat-icon--red" aria-hidden="true">
            ★
          </span>
          <p className="learner-stat-label">Current level</p>
          <strong>{report?.level ?? "Getting started"}</strong>
        </article>
        <article className="learner-stat-card">
          <span className="learner-stat-icon" aria-hidden="true">
            ✓
          </span>
          <p className="learner-stat-label">Lessons completed</p>
          <strong>{report ? completedLessons : "—"}</strong>
        </article>
        <article className="learner-stat-card">
          <span className="learner-stat-icon learner-stat-icon--red" aria-hidden="true">
            ⌂
          </span>
          <p className="learner-stat-label">Learning areas</p>
          <strong>{learningAreaCount}</strong>
        </article>
      </section>
      {reportError && <ErrorNote message={`Progress summary could not be loaded: ${reportError}`} />}

      <div className="learner-dashboard-grid">
        <section className="learner-curriculum">
          <div className="learner-section-heading">
            <div>
              <p className="learner-eyebrow">READY WHEN YOU ARE</p>
              <h2>Explore your curriculum</h2>
            </div>
            <Link to="/learner/subjects">
              All subjects <span aria-hidden="true">→</span>
            </Link>
          </div>
          {!data.grades.length && <p className="learner-empty-state">No published lessons for your grade yet.</p>}
          {data.grades.map((grade) => (
            <section key={grade.level} className="learner-grade-section">
              <div className="learner-grade-heading">
                <h3>Grade {grade.level}</h3>
                <span>{grade.learningAreas.length} learning areas</span>
              </div>
              {grade.curriculumVersion.sourceNote.startsWith("DEMO") && (
                <p className="learner-demo-note">{grade.curriculumVersion.sourceNote}</p>
              )}
              <div className="learner-area-grid">
                {grade.learningAreas.map((area) => {
                  const lessons = area.strands.flatMap((strand) =>
                    strand.subStrands.flatMap((subStrand) => subStrand.outcomes.flatMap((outcome) => outcome.lessons)),
                  );
                  return (
                    <article key={area.id} className="learner-area-card">
                      <div className="learner-area-heading">
                        <span className="learner-area-mark" aria-hidden="true">
                          ✦
                        </span>
                        <h4>{area.name}</h4>
                      </div>
                      <p>
                        {lessons.length} {lessons.length === 1 ? "lesson" : "lessons"} to explore
                      </p>
                      <details>
                        <summary>Browse lessons</summary>
                        {lessons.length ? (
                          <ul className="learner-lesson-list">
                            {lessons.map((lesson) => (
                              <li key={lesson.id}>
                                <Link to={`/learner/lessons/${lesson.id}`}>{lesson.title}</Link>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="learner-lesson-empty">Lessons will appear here when published.</p>
                        )}
                      </details>
                      <Link className="learner-area-link" to={`/learner/subjects/${area.id}`}>
                        Open subject <span aria-hidden="true">→</span>
                      </Link>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </section>

        <aside className="learner-dashboard-rail" aria-label="Learning highlights">
          <section className="learner-rail-card">
            <div className="learner-rail-heading">
              <h2>Current quest</h2>
              <Link to="/learner/quests">View all</Link>
            </div>
            {questError ? (
              <ErrorNote message={`Quests could not be loaded: ${questError}`} />
            ) : activeQuest ? (
              <>
                <p className="learner-quest-title">{activeQuest.title}</p>
                <p className="learner-quest-description">{activeQuest.description}</p>
                <div
                  className="learner-quest-progress"
                  role="progressbar"
                  aria-label={`${activeQuest.title} progress`}
                  aria-valuemin={0}
                  aria-valuemax={activeQuest.progress.target}
                  aria-valuenow={activeQuest.progress.current}
                >
                  <span style={{ width: `${activeQuest.progress.percent}%` }} />
                </div>
                <p className="learner-quest-meta">
                  {activeQuest.progress.current} of {activeQuest.progress.target}
                  {activeQuest.rewardXp > 0 && ` · ${activeQuest.rewardXp} XP reward`}
                </p>
              </>
            ) : (
              <p className="learner-rail-empty">
                {questData ? "No active quests right now. Check back soon!" : "Loading your quests…"}
              </p>
            )}
          </section>

          <section className="learner-rail-card learner-schedule-card">
            <span className="learner-rail-illustration" aria-hidden="true">
              ◷
            </span>
            <h2>Assignments</h2>
            {openAssignments.length > 0 ? (
              <ul className="space-y-2 text-sm">
                {openAssignments.map((a) => (
                  <li key={a.id}>
                    <Link className="font-semibold underline" to={`/learner/lessons/${a.lessonId}`}>
                      {a.title}
                    </Link>{" "}
                    <span>
                      ({a.status === "OVERDUE" ? "Past due" : "Due"} {new Date(a.dueAt).toLocaleDateString()})
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Classroom assignments from your teacher appear here. Your published lessons are ready whenever you are.</p>
            )}
            <Link to="/learner/assignments">
              View assignments <span aria-hidden="true">→</span>
            </Link>
          </section>

          <section className="learner-rail-card learner-leaderboard-card">
            <h2>Leaderboard</h2>
            <p>
              Join with a nickname if you want to compare XP with classmates. Your real name and quiz scores stay
              private.
            </p>
            <Link to="/learner/leaderboard">
              Open leaderboard <span aria-hidden="true">→</span>
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}

export function LearnerProgress() {
  const { data, error, reload } = useApi<LearnerReport>("/learner/progress");
  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  return (
    <div className="space-y-4">
      <BackButton fallbackTo="/learner/dashboard" />
      <Title>My progress</Title>
      <ReportView report={data} canReviewAnswers />
    </div>
  );
}
