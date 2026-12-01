import type { CSSProperties } from "react";
import { Link, useParams } from "react-router-dom";
import type { CurriculumGrade, LearnerReport } from "@jq/shared-types";
import { useApi } from "../../hooks/useApi";
import { ErrorNote, Loading, Title } from "../../components/ui";

type LearningArea = CurriculumGrade["learningAreas"][number];
type LessonState = "completed" | "started" | "new";

const STATE_LABEL: Record<LessonState, string> = {
  completed: "Completed",
  started: "In progress",
  new: "Not started",
};

/** Lesson id -> state, from the learner's own report. Missing means not started. */
function lessonStates(report: LearnerReport | undefined) {
  const map = new Map<string, LessonState>();
  report?.lessons.forEach((l) => map.set(l.id, l.status === "COMPLETED" ? "completed" : "started"));
  return (lessonId: string): LessonState => map.get(lessonId) ?? "new";
}

const lessonsOf = (area: LearningArea) =>
  area.strands.flatMap((s) => s.subStrands.flatMap((ss) => ss.outcomes.flatMap((o) => o.lessons)));

function useLearnerCurriculum() {
  const curriculum = useApi<{ grades: CurriculumGrade[] }>("/learner/curriculum");
  const progress = useApi<LearnerReport>("/learner/progress");
  return { curriculum, progress, stateOf: lessonStates(progress.data) };
}

/** /learner/subjects: one tile per learning area in the learner's own grade. */
export function LearnerSubjects() {
  const { curriculum, progress, stateOf } = useLearnerCurriculum();
  if (curriculum.error) return <ErrorNote message={curriculum.error} />;
  if (!curriculum.data) return <Loading />;
  const { grades } = curriculum.data;

  return (
    <>
      <Title>My subjects</Title>
      {progress.error && <ErrorNote message="Your progress could not be loaded, so lesson status is hidden." />}
      {!grades.length && <p>No published lessons for your grade yet.</p>}
      {grades.map((g) => (
        <section key={g.level} aria-labelledby={`grade-${g.level}`} className="mb-6">
          <h2 id={`grade-${g.level}`} className="mb-3 text-xl font-bold">
            Grade {g.level}
          </h2>
          {!g.learningAreas.length && <p>No subjects have lessons yet.</p>}
          <ul className="subject-grid">
            {g.learningAreas.map((area, i) => {
              const lessons = lessonsOf(area);
              const done = lessons.filter((l) => stateOf(l.id) === "completed").length;
              const percent = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
              return (
                <li key={area.id} className="enter" style={{ "--i": Math.min(i, 8) } as CSSProperties}>
                  <Link className="subject-tile card" to={`/learner/subjects/${area.id}`}>
                    <span className="card-head block text-lg font-bold">{area.name}</span>
                    <span className="block">
                      {lessons.length} lesson{lessons.length === 1 ? "" : "s"}
                      {!progress.error && ` · ${done} completed`}
                    </span>
                    {!progress.error && lessons.length > 0 && (
                      <span className="progress-track mt-3" aria-hidden="true">
                        <span className="progress-fill" style={{ transform: `scaleX(${percent / 100})` }} />
                      </span>
                    )}
                    <span className="mt-3 block font-semibold">Open {area.name} →</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}

/** /learner/subjects/:areaId: topics and lessons for one subject. */
export function LearnerSubject() {
  const { areaId } = useParams();
  const { curriculum, progress, stateOf } = useLearnerCurriculum();
  if (curriculum.error) return <ErrorNote message={curriculum.error} />;
  if (!curriculum.data) return <Loading />;

  const area = curriculum.data.grades.flatMap((g) => g.learningAreas).find((a) => a.id === areaId);
  if (!area) {
    return (
      <>
        <ErrorNote message="We could not find that subject for your grade." />
        <p className="mt-4">
          <Link className="underline" to="/learner/subjects">
            ← Back to my subjects
          </Link>
        </p>
      </>
    );
  }

  return (
    <>
      <p className="mb-2">
        <Link className="inline-flex min-h-11 items-center underline" to="/learner/subjects">
          ← My subjects
        </Link>
      </p>
      <Title>{area.name}</Title>
      {progress.error && <ErrorNote message="Your progress could not be loaded, so lesson status is hidden." />}
      {!lessonsOf(area).length && <p>No lessons in this subject yet.</p>}
      <div className="space-y-4">
        {area.strands.map((strand) =>
          strand.subStrands.map((sub) => {
            const lessons = sub.outcomes.flatMap((o) => o.lessons);
            if (!lessons.length) return null;
            return (
              <section key={sub.id} className="card enter" aria-labelledby={`sub-${sub.id}`}>
                <h2 id={`sub-${sub.id}`} className="card-head text-lg font-bold">
                  {strand.title} › {sub.title}
                </h2>
                <ul className="space-y-2">
                  {lessons.map((l) => {
                    const state = progress.error ? "new" : stateOf(l.id);
                    return (
                      <li key={l.id}>
                        <Link className="lesson-row" data-state={state} to={`/learner/lessons/${l.id}`}>
                          <span className="font-semibold">{l.title}</span>
                          {!progress.error && <span className="lesson-state">{STATE_LABEL[state]}</span>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          }),
        )}
      </div>
    </>
  );
}
