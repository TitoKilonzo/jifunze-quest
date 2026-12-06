import { useState } from "react";
import type { ActivityView, SubmitResult } from "@jq/shared-types";
import { api } from "../../services/api";
import { ErrorNote } from "../../components/ui";
import { Reward } from "../../components/world/Reward";
import { isComplete, QuestionInput, type Answer } from "./QuestionInput";

export function ActivityCard({ activity, onDone }: { activity: ActivityView; onDone(): void }) {
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const graded = activity.attempts.filter((a) => a.result);
  const best = graded.length ? Math.max(...graded.map((a) => a.result!.score)) : null;
  const left = activity.maxAttempts - graded.length;

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const start = () =>
    run(async () => {
      const { attempt } = await api<{ attempt: { id: string } }>(`/learner/activities/${activity.id}/attempts`, {
        method: "POST",
      });
      setAnswers({});
      setResult(null);
      setAttemptId(attempt.id);
    });
  const submit = () =>
    run(async () => {
      const responses = activity.questions.map((q) => ({ questionId: q.id, answer: answers[q.id] }));
      setResult(
        await api<SubmitResult>(`/learner/attempts/${attemptId}/submit`, { method: "POST", body: { responses } }),
      );
      setAttemptId(null);
      onDone();
    });
  const ready = activity.questions.every((q) => isComplete(q, answers[q.id]));

  return (
    <section className="card space-y-4" aria-label={activity.title}>
      <div className="card-head">
        <h2 className="text-lg font-bold">{activity.title}</h2>
        <p className="text-sm">
          Pass mark {activity.passMark}% · {activity.xpReward} XP · {left} of {activity.maxAttempts} tries left
          {best !== null && ` · Best score ${best}%`}
        </p>
      </div>
      {error && <ErrorNote message={error} />}
      {result && (
        <div
          role="status"
          className={`space-y-2 rounded-xl border-2 p-3 ${result.passed ? "border-glacier bg-glacier-soft" : "border-dashed border-ink/50 bg-polar"}`}
        >
          <Reward passed={result.passed} />
          <p className="text-xl font-bold">{result.score}%</p>
          <p>{result.feedback}</p>
          {result.xpAwarded > 0 && <p className="text-lg font-bold text-racing">+{result.xpAwarded} XP</p>}
          {result.newBadges.map((b) => (
            <p key={b} className="font-bold">
              ★ New badge: {b}
            </p>
          ))}
          {result.newQuests.map((quest) => (
            <p key={quest} className="font-bold">
              ✦ Quest complete: {quest}
            </p>
          ))}
          {result.newChallenges.map((challenge) => (
            <p key={challenge} className="font-bold">
              ★ Class challenge complete: {challenge}
            </p>
          ))}
          {result.questions.length > 0 && (
            <ul className="flex flex-wrap gap-2 pt-1 text-xs font-semibold">
              {result.questions.map((q, index) => (
                <li
                  key={q.questionId}
                  className={`rounded-lg px-2 py-1 ${q.correct ? "bg-leaf/15 text-leaf" : "bg-sun/25 text-ink"}`}
                >
                  Q{index + 1}: {q.correct ? "Correct" : "Try again"}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {attemptId ? (
        <>
          {activity.questions.map((q) => (
            <QuestionInput
              key={q.id}
              question={q}
              value={answers[q.id]}
              onChange={(a) => setAnswers((all) => ({ ...all, [q.id]: a }))}
            />
          ))}
          <button className="btn" onClick={submit} disabled={!ready || busy}>
            {busy ? "Checking…" : "Check my answers"}
          </button>
        </>
      ) : left > 0 ? (
        <button className="btn" onClick={start} disabled={busy}>
          {graded.length ? "Try again" : "Start"}
        </button>
      ) : (
        <p>You have used all your tries.</p>
      )}
    </section>
  );
}
