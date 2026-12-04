import { useState, type FormEvent } from "react";
import type { AdminLessonReviewItem, PaginationMeta } from "@jq/shared-types";
import { Button, ErrorNote, Field, Loading, Pagination, Title } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";

/** JQ-208 / N-01: per-lesson content approval and draft editing. */
export function AdminContentApproval() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [actionError, setActionError] = useState("");

  const params = new URLSearchParams({ page: String(page), pageSize: "10" });
  if (searchQuery) params.set("q", searchQuery);

  const { data, error, reload } = useApi<{ lessons: AdminLessonReviewItem[]; pagination: PaginationMeta }>(
    `/admin/curriculum/lessons?${params.toString()}`,
  );

  function applySearch(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  }

  async function review(lessonId: string, decision: "APPROVED" | "REJECTED") {
    setBusyId(lessonId);
    setStatusMessage("");
    setActionError("");
    try {
      await api(`/admin/curriculum/lessons/${lessonId}/review`, {
        method: "POST",
        body: {
          decision,
          ...(notes[lessonId]?.trim() ? { reviewNote: notes[lessonId].trim() } : {}),
        },
      });
      setStatusMessage(`Lesson ${decision.toLowerCase()}.`);
      reload();
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  function startEdit(item: AdminLessonReviewItem) {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditContent(item.content ?? "");
    setActionError("");
    setStatusMessage("");
  }

  async function saveDraft(lessonId: string, e: FormEvent) {
    e.preventDefault();
    setBusyId(lessonId);
    setStatusMessage("");
    setActionError("");
    try {
      await api(`/admin/curriculum/lessons/${lessonId}`, {
        method: "PATCH",
        body: { title: editTitle, content: editContent },
      });
      setEditingId(null);
      setStatusMessage("Draft lesson updated.");
      reload();
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  return (
    <div className="space-y-4">
      <Title>Content approval</Title>
      <p className="card text-sm">
        Review individual lessons before publishing a curriculum version. Rejected lessons block publishing until
        approved or updated in a draft version.
      </p>

      <form onSubmit={applySearch} className="card flex flex-wrap items-end gap-3">
        <label className="block min-w-52 flex-1 space-y-1 text-sm font-semibold">
          <span>Search lessons by title, outcome code, or learning area</span>
          <Field
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="e.g. Counting, MAT, English…"
            maxLength={100}
          />
        </label>
        <Button type="submit">Search</Button>
      </form>

      {actionError && <ErrorNote message={actionError} />}
      {statusMessage && (
        <p role="status" className="card">
          {statusMessage}
        </p>
      )}

      {!data.lessons.length ? (
        <p className="card">No matching lessons found.</p>
      ) : (
        <div className="space-y-4">
          {data.lessons.map((item) => (
            <article key={item.id} className="card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold">{item.title}</h2>
                  <p className="text-xs text-ink-soft">
                    Grade {item.gradeLevel} · {item.learningArea} · Outcome {item.outcomeCode} · {item.versionName} v
                    {item.versionNumber} ({item.versionStatus})
                  </p>
                </div>
                <span className="rounded-lg bg-glacier-soft px-3 py-1 text-xs font-bold">{item.status}</span>
              </div>

              {item.reviewNote && (
                <p className="rounded-xl bg-glacier-soft p-3 text-sm">
                  <strong>Latest review:</strong> {item.reviewNote}
                  {item.reviewedAt ? ` (${new Date(item.reviewedAt).toLocaleDateString()})` : ""}
                </p>
              )}

              {editingId === item.id ? (
                <form onSubmit={(e) => void saveDraft(item.id, e)} className="space-y-3 rounded-xl border border-ink p-3">
                  <label className="block space-y-1 text-sm font-semibold">
                    <span>Lesson title</span>
                    <Field
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      minLength={2}
                      maxLength={160}
                      required
                    />
                  </label>
                  <label className="block space-y-1 text-sm font-semibold">
                    <span>Lesson content</span>
                    <textarea
                      className="field min-h-36 py-2"
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      minLength={10}
                      maxLength={20000}
                      required
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" disabled={busyId === item.id}>
                      Save draft changes
                    </Button>
                    <button
                      type="button"
                      className="min-h-12 rounded-xl border border-glacier px-4 text-sm font-semibold"
                      disabled={busyId === item.id}
                      onClick={() => setEditingId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <label className="block space-y-1 text-sm font-semibold">
                    <span>Review note (optional)</span>
                    <Field
                      value={notes[item.id] ?? ""}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                      maxLength={500}
                      placeholder="Add guidance for authors or confirm alignment…"
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="min-h-12 rounded-xl bg-leaf px-4 text-sm font-semibold text-white"
                      disabled={busyId === item.id}
                      onClick={() => void review(item.id, "APPROVED")}
                    >
                      Approve lesson
                    </button>
                    <button
                      type="button"
                      className="min-h-12 rounded-xl bg-crimson px-4 text-sm font-semibold text-white"
                      disabled={busyId === item.id}
                      onClick={() => void review(item.id, "REJECTED")}
                    >
                      Reject lesson
                    </button>
                    {item.versionStatus === "DRAFT" && (
                      <button
                        type="button"
                        className="min-h-12 rounded-xl border border-glacier px-4 text-sm font-semibold"
                        onClick={() => startEdit(item)}
                      >
                        Edit draft
                      </button>
                    )}
                  </div>
                </>
              )}
            </article>
          ))}
        </div>
      )}

      <Pagination
        page={data.pagination.page}
        totalPages={data.pagination.totalPages}
        total={data.pagination.total}
        onPageChange={setPage}
      />
    </div>
  );
}
