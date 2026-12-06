import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import type { LessonView } from "@jq/shared-types";
import { useApi } from "../../hooks/useApi";
import { BackButton, ErrorNote, Loading } from "../../components/ui";
import { TapGame } from "../../components/world/TapGame";
import { ActivityCard } from "../assessments/ActivityCard";
import { Tutor } from "../ai/Tutor";
import { ReportContent } from "./ReportContent";

export function LessonPlayer() {
  const { id } = useParams();
  const { data, error, reload } = useApi<{ lesson: LessonView }>(`/learner/lessons/${id}`);
  const { data: tutorStatus } = useApi<{ enabled: boolean }>("/learner/tutor-status");
  const [speaking, setSpeaking] = useState(false);

  const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [id]);

  function toggleReadAloud(title: string, content: string) {
    if (!canSpeak) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(`${title}. ${content}`);
    utterance.rate = 0.92;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const { lesson } = data;
  return (
    <div className="space-y-4">
      <BackButton fallbackTo="/learner/dashboard" label="Back" />
      <article className="card space-y-3">
        <div className="card-head flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">{lesson.title}</h1>
          {canSpeak && (
            <button
              type="button"
              className="inline-flex min-h-12 items-center rounded-xl border border-glacier bg-glacier-soft px-4 text-sm font-semibold text-ink hover:bg-glacier/40"
              onClick={() => toggleReadAloud(lesson.title, lesson.content)}
            >
              {speaking ? "Stop reading" : "Listen to lesson"}
            </button>
          )}
        </div>
        <p className="whitespace-pre-line text-lg leading-relaxed">{lesson.content}</p>
        <ReportContent contentId={lesson.id} />
      </article>
      {/* Demo lesson only until lessons can carry their own mini-game. */}
      {lesson.title.startsWith("Cleaning My Body") && <TapGame />}
      {lesson.assessmentAvailable ? (
        [...lesson.activities]
          .sort((a, b) => Number(b.activityType === "MATCHING") - Number(a.activityType === "MATCHING"))
          .map((a) => <ActivityCard key={a.id} activity={a} onDone={reload} />)
      ) : (
        <p role="status" className="card">
          Assessment activities are unavailable because guardian consent for assessment results is not active.
        </p>
      )}
      {tutorStatus?.enabled && <Tutor lessonId={lesson.id} />}
    </div>
  );
}
