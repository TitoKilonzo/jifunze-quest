import { useState, type FormEvent } from "react";
import type { PaginationMeta } from "@jq/shared-types";
import { Button, ErrorNote, Field, Loading, Pagination, SelectField, Title } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";

interface Classroom {
  id: string;
  name: string;
  gradeLevel: number;
  members: { memberType: "LEARNER" | "TEACHER"; user: { id: string; displayName: string } }[];
}

interface School {
  id: string;
  name: string;
  code: string;
  classrooms: Classroom[];
}

export function AdminSchools() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const params = new URLSearchParams({ page: String(page), pageSize: "10" });
  if (searchQuery) params.set("q", searchQuery);

  const { data, error, reload } = useApi<{ schools: School[]; pagination?: PaginationMeta }>(
    `/admin/schools?${params.toString()}`,
  );
  const [message, setMessage] = useState("");

  async function run(work: () => Promise<unknown>, done: string) {
    try {
      await work();
      setMessage(done);
      reload();
    } catch (e) {
      setMessage((e as Error).message);
    }
  }

  function applySearch(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  }

  function createSchool(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    void run(
      () =>
        api("/admin/schools", {
          method: "POST",
          body: { name: form.get("name"), code: form.get("code") },
        }),
      "School created.",
    );
    e.currentTarget.reset();
  }

  function createClassroom(e: FormEvent<HTMLFormElement>, schoolId: string) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    void run(
      () =>
        api(`/admin/schools/${schoolId}/classrooms`, {
          method: "POST",
          body: { name: form.get("name"), gradeLevel: Number(form.get("gradeLevel")) },
        }),
      "Classroom created.",
    );
    e.currentTarget.reset();
  }

  function enrol(e: FormEvent<HTMLFormElement>, classroomId: string) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const identifier = String(form.get("identifier") ?? "").trim();
    const body = identifier.includes("@")
      ? { email: identifier, memberType: form.get("memberType") }
      : { schoolIssuedId: identifier, memberType: form.get("memberType") };
    void run(
      () =>
        api(`/admin/classrooms/${classroomId}/enrolments`, {
          method: "POST",
          body,
        }),
      "Member enrolled.",
    );
    e.currentTarget.reset();
  }

  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  return (
    <div className="space-y-4">
      <Title>Schools and classrooms</Title>
      <form className="card grid gap-3 sm:grid-cols-3" onSubmit={createSchool}>
        <label className="space-y-1 font-semibold">
          <span>School name</span>
          <input className="field" name="name" minLength={2} maxLength={120} required />
        </label>
        <label className="space-y-1 font-semibold">
          <span>School code</span>
          <input className="field" name="code" minLength={2} maxLength={32} required />
        </label>
        <button className="btn self-end">Create school</button>
      </form>

      <form onSubmit={applySearch} className="card flex flex-wrap items-end gap-3">
        <label className="block min-w-52 flex-1 space-y-1 text-sm font-semibold">
          <span>Search schools by name or code</span>
          <Field
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search schools…"
            maxLength={100}
          />
        </label>
        <Button type="submit">Search</Button>
      </form>

      {message && (
        <p role="status" className="card">
          {message}
        </p>
      )}
      {!data.schools.length && <p className="card">No matching schools found.</p>}
      {data.schools.map((school) => (
        <section key={school.id} className="card space-y-3">
          <h2 className="card-head font-bold">
            {school.name} <span className="text-sm font-normal">({school.code})</span>
          </h2>
          <form className="grid gap-3 sm:grid-cols-3" onSubmit={(e) => createClassroom(e, school.id)}>
            <label className="space-y-1 font-semibold">
              <span>Classroom name</span>
              <input className="field" name="name" maxLength={80} required />
            </label>
            <label className="space-y-1 font-semibold">
              <span>Grade level</span>
              <select className="field" name="gradeLevel" defaultValue="1">
                {Array.from({ length: 9 }, (_, i) => i + 1).map((grade) => (
                  <option key={grade} value={grade}>
                    Grade {grade}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn self-end">Add classroom</button>
          </form>
          {school.classrooms.map((classroom) => (
            <div key={classroom.id} className="rounded-xl border border-glacier p-3">
              <h3 className="font-bold">
                {classroom.name} · Grade {classroom.gradeLevel}
              </h3>
              <ul className="my-2 list-inside list-disc text-sm">
                {classroom.members.map(({ user, memberType }) => (
                  <li key={user.id} className="flex items-center justify-between gap-3">
                    <span>
                      {user.displayName} · {memberType.toLowerCase()}
                    </span>
                    <button
                      type="button"
                      className="inline-flex min-h-12 items-center font-semibold underline"
                      onClick={() => {
                        if (!window.confirm(`Remove ${user.displayName} from ${classroom.name}?`)) return;
                        void run(
                          () =>
                            api(`/admin/classrooms/${classroom.id}/enrolments/${user.id}`, {
                              method: "DELETE",
                            }),
                          "Member removed.",
                        );
                      }}
                    >
                      Remove
                    </button>
                  </li>
                ))}
                {classroom.members.length === 0 && <li>No members enrolled yet.</li>}
              </ul>
              <form className="grid gap-3 sm:grid-cols-3" onSubmit={(e) => enrol(e, classroom.id)}>
                <label className="space-y-1 font-semibold">
                  <span>User email or school ID</span>
                  <Field name="identifier" type="text" maxLength={200} required />
                </label>
                <label className="space-y-1 font-semibold">
                  <span>Membership type</span>
                  <SelectField name="memberType" defaultValue="LEARNER">
                    <option value="LEARNER">Learner</option>
                    <option value="TEACHER">Teacher</option>
                  </SelectField>
                </label>
                <Button type="submit" className="self-end">
                  Enrol member
                </Button>
              </form>
            </div>
          ))}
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
