import { Link, useParams } from "react-router-dom";
import type { LearnerReport } from "@jq/shared-types";
import { useApi } from "../../hooks/useApi";
import { ErrorNote, Loading, Title } from "../../components/ui";
import { ReportView } from "../../components/ReportView";
import { PracticalEvidence } from "./PracticalEvidence";

interface Classroom {
  id: string;
  name: string;
  gradeLevel: number;
  members: { user: { id: string; displayName: string } }[];
}

export function TeacherDashboard() {
  const { data, error } = useApi<{ classrooms: Classroom[] }>("/teacher/classrooms");
  if (error) return <ErrorNote message={error} />;
  if (!data) return <Loading />;
  return (
    <div className="space-y-4">
      <Title>My classrooms</Title>
      {!data.classrooms.length && <p>No classrooms assigned.</p>}
      {data.classrooms.map((c) => (
        <section key={c.id} className="card">
          <h2 className="card-head font-bold">
            {c.name} (Grade {c.gradeLevel})
          </h2>
          <ul>
            {c.members.map((m) => (
              <li key={m.user.id} className="py-1">
                <Link className="underline" to={`/teacher/learners/${m.user.id}`}>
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
  if (error) return <ErrorNote message={error} />;
  if (!data) return <Loading />;
  return (
    <>
      <Title>{data.learner.displayName}</Title>
      <ReportView report={data} />
      {base === "/teacher/learners" && <PracticalEvidence learnerId={learnerId!} onSaved={reload} />}
    </>
  );
}
