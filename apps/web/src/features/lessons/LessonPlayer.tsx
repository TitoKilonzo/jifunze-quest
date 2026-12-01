import { Link, useParams } from "react-router-dom";
import type { LessonView } from "@jq/shared-types";
import { useApi } from "../../hooks/useApi";
import { ErrorNote, Loading } from "../../components/ui";
import { ActivityCard } from "../assessments/ActivityCard";
import { Tutor } from "../ai/Tutor";
import { ReportContent } from "./ReportContent";

export function LessonPlayer() {
  const { id } = useParams();
  const { data, error, reload } = useApi<{ lesson: LessonView }>(`/learner/lessons/${id}`);
  if (error) return <ErrorNote message={error} />;
  if (!data) return <Loading />;
  const { lesson } = data;
  return (
    <div className="space-y-4">
      <Link className="underline" to="/learner/dashboard">
        ← Back
      </Link>
      <article className="card">
        <div className="card-head">
          <h1 className="text-2xl font-bold">{lesson.title}</h1>
        </div>
        <p className="whitespace-pre-line text-lg leading-relaxed">{lesson.content}</p>
        <ReportContent contentId={lesson.id} />
      </article>
      {/* Matching first: it is the Release 1 scenario. Explicit activity ordering is JQ-309. */}
      {[...lesson.activities]
        .sort((a, b) => Number(b.activityType === "MATCHING") - Number(a.activityType === "MATCHING"))
        .map((a) => (
          <ActivityCard key={a.id} activity={a} onDone={reload} />
        ))}
      <Tutor lessonId={lesson.id} />
    </div>
  );
}
