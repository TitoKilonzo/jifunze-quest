import { Link, useParams } from "react-router-dom";
import type { LearnerReport } from "@jq/shared-types";
import { EmptyNote, ErrorNote, Loading, Title } from "@jq/ui";
import { useApi } from "../../hooks/useApi";
import { ReportView } from "../../components/ReportView";
import { PracticalEvidence } from "./PracticalEvidence";
import { RetakeControl } from "./RetakeControl";

interface Classroom {
  id: string;
  name: string;
  gradeLevel: number;
  members: { user: { id: string; displayName: string } }[];
}

export function TeacherDashboard() {
  const { data, error, reload } = useApi<{ classrooms: Classroom[] }>("/teacher/classrooms");
  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  return (
    <div className="space-y-4">
      <Title>My classrooms</Title>
      {!data.classrooms.length && (
        <EmptyNote title="No classrooms assigned yet">An administrator adds you to a classroom. Check back after that.</EmptyNote>
      )}
      {data.classrooms.length > 0 && (
        <p>
          <Link className="inline-flex min-h-11 items-center underline" to="/teacher/reports">
            View class reports →
          </Link>
        </p>
      )}
      {data.classrooms.map((c) => (
        <section key={c.id} className="card">
          <h2 className="card-head font-bold">
            {c.name} (Grade {c.gradeLevel})
          </h2>
          {!c.members.length && <p>No learners are enrolled in this classroom yet.</p>}
          <ul>
            {c.members.map((m) => (
              <li key={m.user.id}>
                <Link className="inline-flex min-h-11 items-center underline" to={`/teacher/learners/${m.user.id}`}>
                  {m.user.displayName}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function LearnerReportPage({ base }: { base: "/teacher/learners" | "/parent/children" }) {
  const { learnerId } = useParams();
  const { data, error, reload } = useApi<LearnerReport>(`${base}/${learnerId}/report`);
  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  return (
    <div className="space-y-4">
      <Title>{data.learner.displayName}</Title>
      <ReportView report={data} />
      {base === "/teacher/learners" && <PracticalEvidence learnerId={learnerId!} onSaved={reload} />}
      {base === "/teacher/learners" && <RetakeControl learnerId={learnerId!} onSaved={reload} />}
    </div>
  );
}
