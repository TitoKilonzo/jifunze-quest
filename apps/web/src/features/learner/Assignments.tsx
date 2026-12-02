import { Link } from "react-router-dom";
import type { LearnerAssignment } from "@jq/shared-types";
import { Card, CardHead, EmptyNote, ErrorNote, Loading, Title } from "@jq/ui";
import { useApi } from "../../hooks/useApi";

const statusLabels: Record<LearnerAssignment["status"], string> = {
  COMPLETED: "Completed",
  DUE: "Due",
  OVERDUE: "Past due",
};

/** JQ-703: learner view of classroom assignments set by their teachers. */
export function LearnerAssignments() {
  const { data, error, reload } = useApi<{ assignments: LearnerAssignment[] }>("/learner/assignments");
  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  return (
    <div className="space-y-4">
      <Title>Assignments</Title>
      {!data.assignments.length ? (
        <EmptyNote title="No assignments yet">
          When your teacher assigns an activity to your class, it appears here.
        </EmptyNote>
      ) : (
        <div className="space-y-3">
          {data.assignments.map((a) => (
            <Card key={a.id}>
              <CardHead>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-bold">{a.title}</h2>
                  <span
                    className={`rounded-lg px-2 py-0.5 text-xs font-bold ${
                      a.status === "COMPLETED"
                        ? "bg-surface text-ink"
                        : a.status === "OVERDUE"
                          ? "bg-racing text-white"
                          : "bg-glacier-soft text-ink"
                    }`}
                  >
                    {statusLabels[a.status]}
                  </span>
                </div>
              </CardHead>
              <p className="font-semibold">
                {a.classroomName} · {a.lessonTitle} — {a.activityTitle}
              </p>
              {a.instructions && <p className="mt-1 text-sm">{a.instructions}</p>}
              <p className="mt-2 text-sm">
                Due {new Date(a.dueAt).toLocaleDateString()}
                {a.bestScore !== null ? ` · Best score: ${a.bestScore}%` : ""}
              </p>
              <p className="mt-3">
                <Link className="btn" to={`/learner/lessons/${a.lessonId}`}>
                  {a.status === "COMPLETED" ? "Review lesson" : "Open lesson"}
                </Link>
              </p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
