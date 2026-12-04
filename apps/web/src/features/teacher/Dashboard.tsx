import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import type { LearnerReport, PaginationMeta } from "@jq/shared-types";
import { BackButton, Button, EmptyNote, ErrorNote, Field, Loading, Pagination, Title } from "../../components/ui";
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
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const params = new URLSearchParams({ page: String(page), pageSize: "10" });
  if (searchQuery) params.set("q", searchQuery);

  const { data, error, reload } = useApi<{ classrooms: Classroom[]; pagination?: PaginationMeta }>(
    `/teacher/classrooms?${params.toString()}`,
  );

  function applySearch(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  }

  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  return (
    <div className="space-y-4">
      <Title>My classrooms</Title>
      <form onSubmit={applySearch} className="card flex flex-wrap items-end gap-3">
        <label className="block min-w-52 flex-1 space-y-1 text-sm font-semibold">
          <span>Search classrooms</span>
          <Field
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Classroom name…"
            maxLength={100}
          />
        </label>
        <Button type="submit">Search</Button>
      </form>
      {!data.classrooms.length && (
        <EmptyNote title={searchQuery ? "No matching classrooms" : "No classrooms assigned yet"}>
          {searchQuery
            ? "Try clearing your search filter."
            : "An administrator adds you to a classroom. Check back after that."}
        </EmptyNote>
      )}
      {data.classrooms.length > 0 && (
        <p>
          <Link className="inline-flex min-h-12 items-center underline" to="/teacher/reports">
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
                <Link className="inline-flex min-h-12 items-center underline" to={`/teacher/learners/${m.user.id}`}>
                  {m.user.displayName}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {data.pagination && (
        <Pagination
          page={data.pagination.page}
          totalPages={data.pagination.totalPages}
          total={data.pagination.total}
          onPageChange={setPage}
        />
      )}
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
      <BackButton fallbackTo={base === "/teacher/learners" ? "/teacher/dashboard" : "/parent/dashboard"} />
      <Title>{data.learner.displayName}</Title>
      <ReportView report={data} />
      {base === "/teacher/learners" && <PracticalEvidence learnerId={learnerId!} onSaved={reload} />}
      {base === "/teacher/learners" && <RetakeControl learnerId={learnerId!} onSaved={reload} />}
    </div>
  );
}
