import { useState } from "react";
import type { AttemptResultView, LearnerReport } from "@jq/shared-types";
import { api } from "../services/api";

const MASTERY_LABEL = {
  NOT_ENOUGH_EVIDENCE: "Not enough evidence yet",
  DEVELOPING: "Developing",
  PROFICIENT: "Proficient",
  MASTERED: "Mastered",
};

function formatLearnerResponse(
  q: AttemptResultView["questions"][number],
): string {
  const byKey = new Map(q.options.map((o) => [o.key, o.content]));
  const raw = q.response as { choice?: string; pairs?: Record<string, string>; order?: string[] } | null;
  if (!raw) return "No answer recorded";
  if (raw.choice) return byKey.get(raw.choice) ?? raw.choice;
  if (raw.pairs) {
    return Object.entries(raw.pairs)
      .map(([promptKey, targetKey]) => `${byKey.get(promptKey) ?? promptKey} → ${byKey.get(targetKey) ?? targetKey}`)
      .join("; ");
  }
  if (Array.isArray(raw.order)) {
    return raw.order.map((key, idx) => `${idx + 1}. ${byKey.get(key) ?? key}`).join(" · ");
  }
  return "Submitted";
}

export function ReportView({
  report,
  canReviewAnswers = false,
}: {
  report: LearnerReport;
  canReviewAnswers?: boolean;
}) {
  const [openAttemptId, setOpenAttemptId] = useState<string | null>(null);
  const [reviews, setReviews] = useState<Record<string, AttemptResultView>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState("");

  async function toggleAttemptReview(attemptId: string) {
    if (openAttemptId === attemptId) {
      setOpenAttemptId(null);
      return;
    }
    setOpenAttemptId(attemptId);
    if (reviews[attemptId]) return;
    setLoadingId(attemptId);
    setReviewError("");
    try {
      const detail = await api<AttemptResultView>(`/learner/attempts/${attemptId}/result`);
      setReviews((prev) => ({ ...prev, [attemptId]: detail }));
    } catch (e) {
      setReviewError((e as Error).message);
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className="rounded-2xl bg-racing p-5 text-white shadow-sm md:col-span-2">
        <p className="text-3xl font-bold">{report.totalXp} XP</p>
        <p>
          Level: <strong>{report.level ?? "-"}</strong>
          {report.nextLevel && ` · ${report.nextLevel.xpThreshold - report.totalXp} XP to ${report.nextLevel.name}`}
        </p>
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Badges">
          {report.badges.map((b) => (
            <li key={b.code} className="rounded-full bg-polar text-ink px-3 py-1 font-semibold">
              ★ {b.name}
            </li>
          ))}
          {!report.badges.length && <li>No badges yet.</li>}
        </ul>
      </section>
      <section className="card">
        <h2 className="card-head font-bold">Lessons</h2>
        {!report.lessons.length && <p>No lessons started.</p>}
        <ul>
          {report.lessons.map((l) => (
            <li key={l.id}>
              {l.title}: {l.status === "COMPLETED" ? "Completed" : "In progress"}
            </li>
          ))}
        </ul>
      </section>
      <section className="card">
        <h2 className="card-head font-bold">Mastery</h2>
        <p className="mb-3 text-sm">
          3+ pieces of evidence required · Developing: &lt;60% · Proficient: 60–79% · Mastered: 80%+
        </p>
        {!report.mastery.length && <p>No evidence yet.</p>}
        <ul className="space-y-2">
          {report.mastery.map((m) => (
            <li key={m.code}>
              {m.description}
              <br />
              <strong>{MASTERY_LABEL[m.level]}</strong> ({m.evidenceCount} piece{m.evidenceCount === 1 ? "" : "s"} of
              evidence)
            </li>
          ))}
        </ul>
      </section>
      <section className="card overflow-x-auto md:col-span-2">
        <h2 className="card-head font-bold">Assessment results</h2>
        {reviewError && <p className="mb-3 text-sm font-semibold text-crimson">{reviewError}</p>}
        {!report.results.length ? (
          <p>No results yet.</p>
        ) : (
          <div className="space-y-4">
            <table className="w-full text-left">
              <thead>
                <tr>
                  <th>Activity</th>
                  <th>Try</th>
                  <th>Score</th>
                  <th>Result</th>
                  {canReviewAnswers && <th>Answers</th>}
                </tr>
              </thead>
              <tbody>
                {report.results.map((r) => (
                  <tr key={r.attemptId} className="border-t border-glacier">
                    <td className="py-2">{r.activity}</td>
                    <td>{r.attemptNumber}</td>
                    <td>{r.score}%</td>
                    <td>{r.passed ? "Passed" : "Not yet"}</td>
                    {canReviewAnswers && (
                      <td className="py-2">
                        <button
                          type="button"
                          className="inline-flex min-h-12 items-center rounded-xl border border-glacier px-3 text-sm font-semibold text-ink hover:bg-glacier-soft"
                          onClick={() => void toggleAttemptReview(r.attemptId)}
                        >
                          {openAttemptId === r.attemptId ? "Hide answers" : "View answers"}
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>

            {canReviewAnswers && openAttemptId && (
              <div className="rounded-xl border border-glacier bg-glacier-soft p-4">
                {loadingId === openAttemptId ? (
                  <p className="text-sm font-semibold">Loading your answers…</p>
                ) : reviews[openAttemptId] ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-bold">
                        {reviews[openAttemptId].activityTitle} · Try {reviews[openAttemptId].attemptNumber} (
                        {reviews[openAttemptId].score}%)
                      </h3>
                      <span className="text-sm font-semibold">{reviews[openAttemptId].feedback}</span>
                    </div>
                    <ol className="space-y-2">
                      {reviews[openAttemptId].questions.map((q, idx) => (
                        <li key={q.questionId} className="rounded-xl bg-surface p-3 text-sm">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-semibold">
                              Q{idx + 1}. {q.content}
                            </p>
                            <span
                              className={`rounded-lg px-2 py-0.5 text-xs font-bold ${
                                q.isCorrect ? "bg-leaf/15 text-leaf" : "bg-sun/25 text-ink"
                              }`}
                            >
                              {q.isCorrect ? "Correct" : "Try again"}
                            </span>
                          </div>
                          <p className="mt-1">
                            Your answer: <strong>{formatLearnerResponse(q)}</strong>
                          </p>
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
