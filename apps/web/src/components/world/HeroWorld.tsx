import { Suspense, lazy } from "react";
import { useNavigate } from "react-router-dom";
import { SafeScene } from "./SafeScene";
import { use3d, useReducedMotion } from "./support";
import type { Island } from "./QuestWorld";

const QuestWorld = lazy(() => import("./QuestWorld"));

// Decorative preview. It promises nothing beyond the demo content on this page.
const PREVIEW: Island[] = [
  {
    id: "preview",
    name: "Your quest island",
    stops: [
      { id: "one", title: "Done", state: "completed" },
      { id: "two", title: "Next", state: "next" },
      { id: "three", title: "Later", state: "open" },
    ],
  },
];

export function HeroWorld() {
  const navigate = useNavigate();
  const still = useReducedMotion();
  const { supported, enabled, toggle } = use3d();
  const picture = (
    <img
      className="home-hero-image"
      src="/learning-quest-world.svg"
      alt="A learning quest board with an open book, practice card and star milestones."
    />
  );
  return (
    <div className="home-hero-stage">
      {enabled ? (
        <div role="img" aria-label="Zuri the bush baby waves from a floating quest island.">
          <SafeScene fallback={picture}>
            <Suspense fallback={picture}>
              <QuestWorld islands={PREVIEW} still={still} onOpen={() => navigate("/home#practice")} />
            </Suspense>
          </SafeScene>
        </div>
      ) : (
        picture
      )}
      {supported && (
        <button type="button" className="world-switch mt-3" aria-pressed={enabled} onClick={toggle}>
          3D {enabled ? "on" : "off"}
        </button>
      )}
    </div>
  );
}
