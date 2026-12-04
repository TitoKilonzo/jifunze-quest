import { useEffect, useState } from "react";
import type { LiveQuizListItem, LiveQuizSnapshot } from "@jq/shared-types";
import { EmptyNote, ErrorNote, Loading, Title } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";
import { isComplete, QuestionInput, type Answer } from "../assessments/QuestionInput";

function LiveRoom({ quizId }: { quizId: string }) {
  const { data, error, reload } = useApi<{ quiz: LiveQuizSnapshot }>(`/learner/live-quizzes/${quizId}`);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!data || data.quiz.status === "FINISHED") return;
    const timer = window.setInterval(reload, 2500);
    return () => window.clearInterval(timer);
  }, [data, reload]);

  async function submit() {
    if (!data?.quiz.questions) return;
    setBusy(true);
    setMessage("");
    try {
      const result = await api<{ score: number; duplicate: boolean }>(`/learner/live-quizzes/${quizId}/submit`, {
        method: "POST",
        body: {
          responses: data.quiz.questions.map((question) => ({
            questionId: question.id,
            answer: answers[question.id],
          })),
        },
      });
      setMessage(result.duplicate ? "Your result was already saved." : `Your score: ${result.score}%`);
      reload();
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const quiz = data.quiz;

  return (
    <section className="card space-y-4">
      <div>
        <h2 className="card-head font-bold">
          {quiz.classroomName} · {quiz.activityTitle}
        </h2>
        <p>
          {quiz.status === "LOBBY"
            ? "You are in the lobby. Wait for your teacher to start."
            : quiz.status === "ACTIVE"
              ? "Game in progress"
              : "Game finished"}
          {" · "}
          {quiz.participantCount} players
        </p>
      </div>
      {quiz.status === "ACTIVE" && quiz.ownSubmittedAt && (
        <p role="status" className="rounded-xl bg-glacier-soft p-3 font-semibold">
          Your answer is saved{quiz.ownScore !== null ? ` — ${quiz.ownScore}%` : ""}. Waiting for the game to finish.
        </p>
      )}
      {quiz.status === "ACTIVE" && quiz.questions && !quiz.ownSubmittedAt && (
        <>
          {quiz.questions.map((question) => (
            <QuestionInput
              key={question.id}
              question={question}
              value={answers[question.id]}
              onChange={(answer) => setAnswers((previous) => ({ ...previous, [question.id]: answer }))}
            />
          ))}
          <button
            className="btn"
            disabled={busy || !quiz.questions.every((question) => isComplete(question, answers[question.id]))}
            onClick={() => void submit()}
          >
            {busy ? "Submitting…" : "Submit answers"}
          </button>
        </>
      )}
      {quiz.status === "FINISHED" && (
        <>
          <p className="font-bold">
            {quiz.ownScore === null ? "You did not submit answers." : `Your score: ${quiz.ownScore}%`}
          </p>
          <ol className="space-y-1" aria-label="Final results">
            {(quiz.leaderboard ?? []).map((entry) => (
              <li key={entry.rank}>
                {entry.rank}. {entry.player} — {entry.score}%
              </li>
            ))}
          </ol>
        </>
      )}
      {message && <p role="status">{message}</p>}
      <p className="text-xs">This is practice: scores do not change your lesson progress, XP, or mastery.</p>
    </section>
  );
}

export function LearnerLiveQuiz() {
  const { data, error, reload } = useApi<{ quizzes: LiveQuizListItem[] }>("/learner/live-quizzes");
  const [selectedQuiz, setSelectedQuiz] = useState("");
  const [joining, setJoining] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!data) return;
    const timer = window.setInterval(reload, 3000);
    return () => window.clearInterval(timer);
  }, [data, reload]);

  async function join(quizId: string) {
    setJoining(quizId);
    setMessage("");
    try {
      await api(`/learner/live-quizzes/${quizId}/join`, { method: "POST" });
      setSelectedQuiz(quizId);
      reload();
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setJoining("");
    }
  }

  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  return (
    <div className="space-y-4">
      <Title>Live classroom game</Title>
      {!data.quizzes.length && (
        <EmptyNote title="No open games">When your teacher starts a game, it appears here.</EmptyNote>
      )}
      {data.quizzes.map((quiz) => (
        <article className="card" key={quiz.id}>
          <h2 className="card-head font-bold">
            {quiz.classroomName} · {quiz.activityTitle}
          </h2>
          <p>
            {quiz.status === "LOBBY" ? "Lobby open" : quiz.status === "ACTIVE" ? "Game in progress" : "Game finished"} ·{" "}
            {quiz.participantCount} players
          </p>
          {quiz.joined ? (
            <button className="btn mt-2" onClick={() => setSelectedQuiz(quiz.id)}>
              Open game
            </button>
          ) : quiz.status === "LOBBY" ? (
            <button className="btn mt-2" disabled={joining === quiz.id} onClick={() => void join(quiz.id)}>
              {joining === quiz.id ? "Joining…" : "Join game"}
            </button>
          ) : (
            <p className="mt-2 text-sm">This game has already started and is not accepting players.</p>
          )}
        </article>
      ))}
      {message && <p role="status">{message}</p>}
      {selectedQuiz && <LiveRoom key={selectedQuiz} quizId={selectedQuiz} />}
    </div>
  );
}
