import { useEffect, useState } from "react";
import type { AssignableActivity, LiveQuizSnapshot, TeacherLiveQuizListItem } from "@jq/shared-types";
import { EmptyNote, ErrorNote, Loading, Title } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";

interface Classroom {
  id: string;
  name: string;
  gradeLevel: number;
}

function QuizMonitor({ quizId }: { quizId: string }) {
  const { data, error, reload } = useApi<{ quiz: LiveQuizSnapshot }>(`/teacher/live-quizzes/${quizId}`);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!data || data.quiz.status === "FINISHED") return;
    const timer = window.setInterval(reload, 2500);
    return () => window.clearInterval(timer);
  }, [data, reload]);

  async function changeState(action: "start" | "finish") {
    setBusy(true);
    setMessage("");
    try {
      await api(`/teacher/live-quizzes/${quizId}/${action}`, { method: "POST" });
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
    <section className="card space-y-3">
      <div>
        <h2 className="card-head font-bold">{quiz.activityTitle}</h2>
        <p>
          {quiz.classroomName} ·{" "}
          {quiz.status === "LOBBY"
            ? "Waiting for the teacher to start"
            : quiz.status === "ACTIVE"
              ? "Game in progress"
              : "Game finished"}
        </p>
        <p className="text-sm">
          {quiz.participantCount} joined · {quiz.submittedCount} submitted
        </p>
      </div>
      {quiz.status === "LOBBY" && (
        <button
          className="btn"
          disabled={busy || quiz.participantCount === 0}
          onClick={() => void changeState("start")}
        >
          Start game
        </button>
      )}
      {quiz.status === "ACTIVE" && (
        <button className="btn" disabled={busy} onClick={() => void changeState("finish")}>
          Finish game
        </button>
      )}
      {quiz.status === "FINISHED" && (
        <ol className="space-y-1" aria-label="Final results">
          {(quiz.leaderboard ?? []).map((entry) => (
            <li key={entry.rank}>
              {entry.rank}. {entry.player} — {entry.score}%
            </li>
          ))}
          {!quiz.leaderboard?.length && <li>No learners submitted answers.</li>}
        </ol>
      )}
      {message && <p role="status">{message}</p>}
      <p className="text-xs">Practice scores are for this game only and do not award XP or change mastery.</p>
    </section>
  );
}

export function TeacherLiveQuiz() {
  const {
    data: classData,
    error: classError,
    reload: reloadClasses,
  } = useApi<{ classrooms: Classroom[] }>("/teacher/classrooms");
  const {
    data: assignmentData,
    error: activityError,
    reload: reloadActivities,
  } = useApi<{
    activities: AssignableActivity[];
  }>("/teacher/assignments");
  const {
    data: quizData,
    error: quizError,
    reload: reloadQuizzes,
  } = useApi<{ quizzes: TeacherLiveQuizListItem[] }>("/teacher/live-quizzes");
  const [classroomId, setClassroomId] = useState("");
  const [activityId, setActivityId] = useState("");
  const [selectedQuiz, setSelectedQuiz] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  if (classError) return <ErrorNote message={classError} onRetry={reloadClasses} />;
  if (activityError) return <ErrorNote message={activityError} onRetry={reloadActivities} />;
  if (quizError) return <ErrorNote message={quizError} onRetry={reloadQuizzes} />;
  if (!classData || !assignmentData || !quizData) return <Loading />;
  if (!classData.classrooms.length) {
    return (
      <>
        <Title>Live classroom game</Title>
        <EmptyNote title="No classrooms assigned yet">An administrator adds you to a classroom first.</EmptyNote>
      </>
    );
  }

  const classroom = classData.classrooms.find((item) => item.id === classroomId) ?? classData.classrooms[0]!;
  const activities = assignmentData.activities.filter((item) => item.gradeLevel === classroom.gradeLevel);
  const activity = activities.some((item) => item.id === activityId) ? activityId : (activities[0]?.id ?? "");

  async function createGame() {
    setBusy(true);
    setMessage("");
    try {
      const { quiz } = await api<{ quiz: { id: string } }>("/teacher/live-quizzes", {
        method: "POST",
        body: { classroomId: classroom.id, activityId: activity },
      });
      setSelectedQuiz(quiz.id);
      setMessage("Game lobby created. Learners can join from their Live game page.");
      reloadQuizzes();
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Title>Live classroom game</Title>
      <section className="card space-y-3">
        <h2 className="card-head font-bold">Create a practice game</h2>
        <label className="block">
          <span className="font-semibold">Classroom</span>
          <select className="field" value={classroom.id} onChange={(event) => setClassroomId(event.target.value)}>
            {classData.classrooms.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} (Grade {item.gradeLevel})
              </option>
            ))}
          </select>
        </label>
        {activities.length ? (
          <>
            <label className="block">
              <span className="font-semibold">Published activity</span>
              <select className="field" value={activity} onChange={(event) => setActivityId(event.target.value)}>
                {activities.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.subjectName} · {item.lessonTitle} — {item.title}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn" disabled={busy} onClick={() => void createGame()}>
              Create game lobby
            </button>
          </>
        ) : (
          <EmptyNote title="No published activities for this grade yet">
            A published activity is needed before you can start a game.
          </EmptyNote>
        )}
        {message && <p role="status">{message}</p>}
        <p className="text-xs">
          The server scores answers. Game results do not affect lesson attempts, XP, or mastery.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Recent games</h2>
        {!quizData.quizzes.length ? (
          <EmptyNote title="No open games">Create a lobby for a classroom to get started.</EmptyNote>
        ) : (
          quizData.quizzes.map((quiz) => (
            <button
              key={quiz.id}
              className="card w-full text-left"
              onClick={() => setSelectedQuiz(quiz.id)}
              aria-pressed={selectedQuiz === quiz.id}
            >
              <span className="font-bold">
                {quiz.classroomName} · {quiz.activityTitle}
              </span>
              <span className="block text-sm">
                {quiz.status === "LOBBY" ? "Lobby" : quiz.status === "ACTIVE" ? "Running" : "Finished"} ·{" "}
                {quiz.participantCount} joined
              </span>
            </button>
          ))
        )}
      </section>
      {selectedQuiz && <QuizMonitor key={selectedQuiz} quizId={selectedQuiz} />}
    </div>
  );
}
