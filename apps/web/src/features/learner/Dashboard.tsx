import { Link } from "react-router-dom";
import type { CurriculumGrade, LearnerReport } from "@jq/shared-types";
import { useApi } from "../../hooks/useApi";
import { ErrorNote, Loading, Title } from "../../components/ui";
import { ReportView } from "../../components/ReportView";

export function LearnerDashboard() {
  const { data, error } = useApi<{ grades: CurriculumGrade[] }>("/learner/curriculum");
  if (error) return <ErrorNote message={error} />;
  if (!data) return <Loading />;
  return (
    <>
      <Title>Choose your quest</Title>
      {!data.grades.length && <p>No published lessons for your grade yet.</p>}
      {data.grades.map((g) => (
        <section key={g.level} className="space-y-4">
          <h2 className="text-xl font-bold">Grade {g.level}</h2>
          {g.curriculumVersion.sourceNote.startsWith("DEMO") && (
            <p className="rounded-xl bg-glacier-soft p-3 text-sm">{g.curriculumVersion.sourceNote}</p>
          )}
          {g.learningAreas.map((a) => (
            <article key={a.id} className="card">
              <h3 className="card-head text-lg font-bold">{a.name}</h3>
              <Link className="inline-flex min-h-11 items-center underline" to={`/learner/subjects/${a.id}`}>
                See all {a.name} lessons
              </Link>
              {a.strands.map((s) =>
                s.subStrands.map((ss) => (
                  <div key={ss.id} className="mt-3">
                    <p className="text-sm">
                      {s.title} › {ss.title}
                    </p>
                    {ss.outcomes
                      .flatMap((o) => o.lessons)
                      .map((l) => (
                        <Link key={l.id} className="btn mt-2 mr-2" to={`/learner/lessons/${l.id}`}>
                          {l.title} →
                        </Link>
                      ))}
                  </div>
                )),
              )}
            </article>
          ))}
        </section>
      ))}
    </>
  );
}

export function LearnerProgress() {
  const { data, error } = useApi<LearnerReport>("/learner/progress");
  if (error) return <ErrorNote message={error} />;
  if (!data) return <Loading />;
  return (
    <>
      <Title>My progress</Title>
      <ReportView report={data} />
    </>
  );
}
