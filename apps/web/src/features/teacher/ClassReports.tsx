import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { LearnerReport } from "@jq/shared-types";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";
import { BackButton, EmptyNote, ErrorNote, Loading, Title } from "../../components/ui";

interface Classroom {
  id: string;
  name: string;
  gradeLevel: number;
  members: { user: { id: string; displayName: string } }[];
}
type Row = { report: LearnerReport } | { error: string };

/**
 * One request per learner, to the existing teacher endpoint. The API checks that each learner is in
 * the teacher's own classroom, and the list of ids comes from /teacher/classrooms, so a teacher only
 * ever sees own classes. A single class-report endpoint would be a contract change (ask first).
 */
function useLearnerRows(ids: string[]) {
  const key = ids.join(",");
  const [state, setState] = useState<{ key: string; rows: Record<string, Row> }>({ key: "", rows: {} });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let active = true;
    const list = key ? key.split(",") : [];
    Promise.allSettled(list.map((id) => api<LearnerReport>(`/teacher/learners/${id}/report`))).then((results) => {
      if (!active) return;
      const rows: Record<string, Row> = {};
      results.forEach((r, i) => {
        rows[list[i]!] =
          r.status === "fulfilled" ? { report: r.value } : { error: (r.reason as Error).message || "Could not load" };
      });
      setState({ key, rows });
    });
    return () => {
      active = false;
    };
  }, [key, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { rows: state.rows, loading: state.key !== key, reload };
}

function latestResult(report: LearnerReport) {
  const last = [...report.results].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))[0];
  return last ? `${last.score}% (${last.passed ? "Passed" : "Not yet"})` : "No results yet";
}

export function ClassReports() {
  const classes = useApi<{ classrooms: Classroom[] }>("/teacher/classrooms");
  const ids = [...new Set((classes.data?.classrooms ?? []).flatMap((c) => c.members.map((m) => m.user.id)))];
  const { rows, loading, reload } = useLearnerRows(ids);

  if (classes.error) return <ErrorNote message={classes.error} onRetry={classes.reload} />;
  if (!classes.data || loading) return <Loading />;
  if (!classes.data.classrooms.length) {
    return (
      <div className="space-y-4">
        <BackButton fallbackTo="/teacher/dashboard" />
        <Title>Class reports</Title>
        <EmptyNote title="No classrooms assigned yet">Reports appear here once an administrator adds you to a classroom.</EmptyNote>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <BackButton fallbackTo="/teacher/dashboard" />
      <Title>Class reports</Title>
      {classes.data.classrooms.map((c) => {
        const reports = c.members.flatMap((m) => {
          const row = rows[m.user.id];
          return row && "report" in row ? [row.report] : [];
        });
        const started = reports.filter((r) => r.lessons.some((l) => l.status === "COMPLETED")).length;
        const failed = c.members.filter((m) => rows[m.user.id] && "error" in rows[m.user.id]!).length;
        return (
          <section key={c.id} className="card overflow-x-auto" aria-labelledby={`class-${c.id}`}>
            <h2 id={`class-${c.id}`} className="card-head font-bold">
              {c.name} (Grade {c.gradeLevel})
            </h2>
            {!c.members.length ? (
              <p>No learners are enrolled in this classroom yet.</p>
            ) : (
              <>
                <p className="mb-3">
                  {c.members.length} learner{c.members.length === 1 ? "" : "s"} · {started} with at least one completed
                  lesson
                </p>
                {failed > 0 && (
                  <div className="mb-3">
                    <ErrorNote
                      message={`${failed} learner report${failed === 1 ? "" : "s"} could not be loaded.`}
                      onRetry={reload}
                    />
                  </div>
                )}
                <table className="w-full min-w-[34rem] text-left">
                  <caption className="sr-only">Progress for {c.name}</caption>
                  <thead>
                    <tr>
                      <th scope="col" className="py-2 pr-3">Learner</th>
                      <th scope="col" className="py-2 pr-3">XP</th>
                      <th scope="col" className="py-2 pr-3">Lessons completed</th>
                      <th scope="col" className="py-2 pr-3">Outcomes with enough evidence</th>
                      <th scope="col" className="py-2">Latest result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.members.map((m) => {
                      const row = rows[m.user.id];
                      const name = (
                        <Link className="inline-flex min-h-11 items-center underline" to={`/teacher/learners/${m.user.id}`}>
                          {m.user.displayName}
                        </Link>
                      );
                      if (!row || "error" in row) {
                        return (
                          <tr key={m.user.id} className="border-t border-glacier">
                            <th scope="row" className="py-1 pr-3 font-normal">{name}</th>
                            <td colSpan={4}>
                              <span aria-hidden="true">⚠ </span>
                              Report not available.
                            </td>
                          </tr>
                        );
                      }
                      const r = row.report;
                      const done = r.lessons.filter((l) => l.status === "COMPLETED").length;
                      const enough = r.mastery.filter((x) => x.level !== "NOT_ENOUGH_EVIDENCE").length;
                      return (
                        <tr key={m.user.id} className="border-t border-glacier">
                          <th scope="row" className="py-1 pr-3 font-normal">{name}</th>
                          <td className="pr-3">{r.totalXp}</td>
                          <td className="pr-3">{done}</td>
                          <td className="pr-3">
                            {enough} of {r.mastery.length}
                          </td>
                          <td>{latestResult(r)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}
