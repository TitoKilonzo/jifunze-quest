import { useState } from "react";
import { Link } from "react-router-dom";
import type { AdminLessonReviewItem } from "@jq/shared-types";
import { EmptyNote, ErrorNote, Loading, Title } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";

type FilterStatus = "ALL" | "PENDING" | "APPROVED" | "REJECTED";

function badgeLabel(item: AdminLessonReviewItem): string {
  if (!item.latestReview) return "Pending review";
  return item.latestReview.decision === "APPROVED" ? "Approved" : "Rejected";
}

export function AdminContentApproval() {
  const { data, error, reload } = useApi<{ lessons: AdminLessonReviewItem[] }>("/admin/curriculum/lessons");
  const [filter, setFilter] = useState<FilterStatus>("ALL");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  async function submitReview(lessonId: string, decision: "APPROVED" | "REJECTED") {
    setBusyId(lessonId);
    setMessage("");
    try {
      const note = notes[lessonId]?.trim();
      await api(`/admin/curriculum/lessons/${lessonId}/review`, {
        method: "POST",
        body: note ? { decision, notes: note } : { decision },
      });
      setMessage(`Lesson ${decision.toLowerCase()}.`);
      reload();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const lessons = data.lessons.filter((lesson) => {
    if (filter === "ALL") return true;
    if (filter === "PENDING") return lesson.latestReview === null;
    return lesson.latestReview?.decision === filter;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Title>Content approval</Title>
        <Link className="underline font-semibold" to="/admin/curriculum">
          Back to curriculum versions
        </Link>
      </div>
      <p className="card">
        Review each lesson in a draft curriculum version before publishing. A draft cannot publish while any lesson is
        pending or rejected.
      </p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter lessons by review status">
        {(
          [
            ["ALL", "All"],
            ["PENDING", "Pending"],
            ["APPROVED", "Approved"],
            ["REJECTED", "Rejected"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={
              filter === value ? "btn" : "min-h-11 rounded-xl border-2 border-glacier px-4 font-semibold"
            }
            onClick={() => setFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {message && (
        <p role="status" className="card">
          {message}
        </p>
      )}
      {lessons.length === 0 ? (
        <EmptyNote title="No draft lessons match this filter">
          Import a draft curriculum version under Curriculum, or switch the filter above.
        </EmptyNote>
      ) : (
        lessons.map((lesson) => (
          <article key={lesson.id} className="card space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold">{lesson.title}</h2>
                <p className="text-sm">
                  {lesson.version.name} · v{lesson.version.version} · Grade {lesson.gradeLevel} · {lesson.learningArea}
                </p>
                <p className="text-sm">
                  {lesson.strand} › {lesson.subStrand} · Outcome {lesson.outcome.code} ({lesson.activityCount}{" "}
                  {lesson.activityCount === 1 ? "activity" : "activities"})
                </p>
              </div>
              <span className="rounded-full bg-glacier-soft px-3 py-1 text-sm font-semibold">
                {badgeLabel(lesson)}
              </span>
            </div>
            <p className="text-sm font-semibold">{lesson.outcome.description}</p>
            <p className="rounded-xl bg-glacier-soft p-3 whitespace-pre-line">{lesson.content}</p>
            {lesson.latestReview && (
              <p className="text-sm">
                Last reviewed by <strong>{lesson.latestReview.reviewer.displayName}</strong> on{" "}
                {new Date(lesson.latestReview.createdAt).toLocaleString()}
                {lesson.latestReview.notes ? ` — "${lesson.latestReview.notes}"` : ""}
              </p>
            )}
            <label className="block space-y-1 font-semibold">
              <span>Review note (optional)</span>
              <textarea
                className="field min-h-20"
                maxLength={1000}
                value={notes[lesson.id] ?? ""}
                onChange={(event) => setNotes((current) => ({ ...current, [lesson.id]: event.target.value }))}
              />
            </label>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className="btn"
                disabled={busyId === lesson.id}
                onClick={() => void submitReview(lesson.id, "APPROVED")}
              >
                Approve lesson
              </button>
              <button
                type="button"
                className="min-h-11 rounded-xl border-2 border-ink px-4 font-semibold"
                disabled={busyId === lesson.id}
                onClick={() => void submitReview(lesson.id, "REJECTED")}
              >
                Reject lesson
              </button>
            </div>
          </article>
        ))
      )}
    </div>
  );
}
