import { useState, type FormEvent } from "react";
import type { AssignableActivity, PaginationMeta, TeacherAssignment } from "@jq/shared-types";
import {
  Button,
  Card,
  CardHead,
  EmptyNote,
  ErrorNote,
  Field,
  Loading,
  Pagination,
  SelectField,
  Title,
} from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";

interface Classroom {
  id: string;
  name: string;
  gradeLevel: number;
}

/** JQ-703 / B-07: teacher assigns published activities to their own classrooms. */
export function TeacherAssignments() {
  const [page, setPage] = useState(1);
  const {
    data: classData,
    error: classError,
    reload: reloadClasses,
  } = useApi<{ classrooms: Classroom[] }>("/teacher/classrooms?pageSize=50");
  const { data, error, reload } = useApi<{
    assignments: TeacherAssignment[];
    activities: AssignableActivity[];
    pagination?: PaginationMeta;
  }>(`/teacher/assignments?page=${page}&pageSize=10`);

  const [classroomId, setClassroomId] = useState("");
  const [activityId, setActivityId] = useState("");
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  if (classError) return <ErrorNote message={classError} onRetry={reloadClasses} />;
  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!classData || !data) return <Loading />;

  if (!classData.classrooms.length) {
    return (
      <>
        <Title>Assignments</Title>
        <EmptyNote title="No classrooms assigned yet">An administrator adds you to a classroom first.</EmptyNote>
      </>
    );
  }

  const selectedClassroom =
    classData.classrooms.find((c) => c.id === classroomId) ?? classData.classrooms[0];
  const gradeActivities = data.activities.filter((a) => a.gradeLevel === selectedClassroom.gradeLevel);
  const selectedActivityId =
    gradeActivities.some((a) => a.id === activityId) ? activityId : (gradeActivities[0]?.id ?? "");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedActivityId) return;
    setBusy(true);
    setMessage("");
    try {
      await api("/teacher/assignments", {
        method: "POST",
        body: {
          classroomId: selectedClassroom.id,
          activityId: selectedActivityId,
          title,
          instructions: instructions.trim() || undefined,
          dueAt: new Date(dueAt).toISOString(),
        },
      });
      setTitle("");
      setInstructions("");
      setDueAt("");
      setMessage("Assignment created and learners notified.");
      reload();
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Title>Assignments</Title>

      <Card>
        <CardHead>
          <h2 className="font-bold">Create a classroom assignment</h2>
        </CardHead>
        {!gradeActivities.length ? (
          <div className="space-y-3">
            <label className="block space-y-1 font-semibold">
              <span>Classroom</span>
              <SelectField
                value={selectedClassroom.id}
                onChange={(e) => {
                  setClassroomId(e.target.value);
                  setActivityId("");
                }}
              >
                {classData.classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (Grade {c.gradeLevel})
                  </option>
                ))}
              </SelectField>
            </label>
            <EmptyNote title="No published activities for this grade yet">
              Published activities for Grade {selectedClassroom.gradeLevel} will appear here when ready.
            </EmptyNote>
          </div>
        ) : (
          <form className="space-y-3" onSubmit={submit}>
            <label className="block space-y-1 font-semibold">
              <span>Classroom</span>
              <SelectField
                name="classroomId"
                value={selectedClassroom.id}
                onChange={(e) => {
                  setClassroomId(e.target.value);
                  setActivityId("");
                }}
              >
                {classData.classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (Grade {c.gradeLevel})
                  </option>
                ))}
              </SelectField>
            </label>
            <label className="block space-y-1 font-semibold">
              <span>Activity</span>
              <SelectField
                name="activityId"
                value={selectedActivityId}
                onChange={(e) => setActivityId(e.target.value)}
                required
              >
                {gradeActivities.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.subjectName} · {a.lessonTitle} — {a.title}
                  </option>
                ))}
              </SelectField>
            </label>
            <label className="block space-y-1 font-semibold">
              <span>Assignment title</span>
              <Field
                name="title"
                minLength={2}
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Week 3 Addition practice"
                required
              />
            </label>
            <label className="block space-y-1 font-semibold">
              <span>Instructions (optional)</span>
              <textarea
                className="field min-h-20 py-2"
                name="instructions"
                maxLength={500}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
              />
            </label>
            <label className="block space-y-1 font-semibold">
              <span>Due date</span>
              <Field
                name="dueAt"
                type="datetime-local"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
                required
              />
            </label>
            <Button type="submit" disabled={busy}>
              Create assignment
            </Button>
            {message && (
              <p role="status" className="text-sm font-semibold">
                {message}
              </p>
            )}
          </form>
        )}
      </Card>

      {!data.assignments.length ? (
        <EmptyNote title="No assignments yet">
          Assignments you set for your classes will appear here with completion progress.
        </EmptyNote>
      ) : (
        <div className="space-y-3">
          {data.assignments.map((a) => (
            <Card key={a.id}>
              <CardHead>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold">{a.title}</h3>
                  <span className="text-sm font-semibold">
                    {a.classroomName} (Grade {a.gradeLevel})
                  </span>
                </div>
              </CardHead>
              <p className="font-semibold">
                {a.lessonTitle} — {a.activityTitle}
              </p>
              {a.instructions && <p className="mt-1 text-sm">{a.instructions}</p>}
              <p className="mt-2 text-sm">
                Due {new Date(a.dueAt).toLocaleString()} · {a.completedCount} of {a.learnerCount} learners passed
              </p>
            </Card>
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
      )}
    </div>
  );
}
