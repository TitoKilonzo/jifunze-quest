import { Suspense, lazy } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { CurriculumGrade, LearnerReport } from "@jq/shared-types";
import { SafeScene } from "./SafeScene";
import { use3d, useReducedMotion } from "./support";
import type { Island, Stop } from "./QuestWorld";

const QuestWorld = lazy(() => import("./QuestWorld"));

const LABEL: Record<Stop["state"], string> = { completed: "Done", next: "Play next", open: "Ready" };

/** One island per learning area. "next" is the first lesson not yet completed. */
export function toIslands(grades: CurriculumGrade[], report?: LearnerReport): Island[] {
  const done = new Set(report?.lessons.filter((l) => l.status === "COMPLETED").map((l) => l.id));
  let nextGiven = false;
  return grades.flatMap((grade) =>
    grade.learningAreas.map((area) => ({
      id: area.id,
      name: area.name,
      stops: area.strands
        .flatMap((s) => s.subStrands.flatMap((ss) => ss.outcomes.flatMap((o) => o.lessons)))
        .map((lesson): Stop => {
          let state: Stop["state"] = done.has(lesson.id) ? "completed" : "open";
          if (state === "open" && !nextGiven) {
            state = "next";
            nextGiven = true;
          }
          return { id: lesson.id, title: lesson.title, state };
        }),
    })),
  );
}

export function WorldPanel({ grades, report }: { grades: CurriculumGrade[]; report?: LearnerReport }) {
  const navigate = useNavigate();
  const still = useReducedMotion();
  const { supported, enabled, toggle } = use3d();
  const islands = toIslands(grades, report).filter((island) => island.stops.length);
  if (!islands.length) return null;
  const open = (id: string) => navigate(`/learner/lessons/${id}`);
  const unavailable = <p className="world-off">3D is not available on this device. Pick a lesson below.</p>;

  return (
    <section className="world-panel" aria-labelledby="world-heading">
      <div className="world-head">
        <div>
          <h2 id="world-heading">Your quest world</h2>
          <p>{enabled ? "Tap a stop to play. Drag to look around." : "Pick a lesson to play."}</p>
        </div>
        {supported && (
          <button type="button" className="world-switch" aria-pressed={enabled} onClick={toggle}>
            3D {enabled ? "on" : "off"}
          </button>
        )}
      </div>
      {enabled && (
        <SafeScene fallback={unavailable}>
          <Suspense
            fallback={
              <p className="world-off" role="status">
                Building your world…
              </p>
            }
          >
            <QuestWorld islands={islands} still={still} onOpen={open} />
          </Suspense>
        </SafeScene>
      )}
      <div className="world-paths">
        {islands.map((island) => (
          <div key={island.id}>
            <h3>{island.name}</h3>
            <ol>
              {island.stops.map((stop, index) => (
                <li key={stop.id}>
                  <Link className={`quest-stop quest-stop--${stop.state}`} to={`/learner/lessons/${stop.id}`}>
                    <span aria-hidden="true">{stop.state === "completed" ? "✓" : index + 1}</span>
                    <strong>{stop.title}</strong>
                    <small>{LABEL[stop.state]}</small>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}
