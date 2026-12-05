import { Suspense, lazy, useState } from "react";
import { SafeScene } from "./SafeScene";
import { use3d, useReducedMotion } from "./support";
import type { Mood } from "./Mascot";

const TapScene = lazy(() => import("./TapScene"));

export type Item = {
  id: "soap" | "toothbrush" | "towel" | "comb" | "ball" | "stone";
  name: string;
  cleans: boolean;
};

// DEMO practice content, UNVERIFIED by a teacher. It follows the demo hygiene lesson's own list.
const ITEMS: Item[] = [
  { id: "soap", name: "Soap", cleans: true },
  { id: "ball", name: "Ball", cleans: false },
  { id: "toothbrush", name: "Toothbrush", cleans: true },
  { id: "towel", name: "Towel", cleans: true },
  { id: "stone", name: "Stone", cleans: false },
  { id: "comb", name: "Comb", cleans: true },
];

/** Practice only: nothing is sent to the server and no XP or score is given. */
export function TapGame() {
  const still = useReducedMotion();
  const { enabled } = use3d();
  const [found, setFound] = useState(new Set<string>());
  const [mood, setMood] = useState<Mood>("idle");
  const [message, setMessage] = useState("Tap the things that help us keep clean.");
  const total = ITEMS.filter((item) => item.cleans).length;

  function pick(item: Item) {
    if (!item.cleans) {
      setMood("encourage");
      setMessage(`${item.name} does not clean us. Try another one!`);
      return;
    }
    const next = new Set(found).add(item.id);
    setFound(next);
    setMood("cheer");
    setMessage(next.size === total ? "You found them all. Great job!" : `Yes! ${item.name} helps us keep clean.`);
  }

  return (
    <section className="card" aria-labelledby="tap-game-title">
      <div className="card-head">
        <h2 id="tap-game-title" className="text-xl font-bold">
          Clean-up game
        </h2>
        <p>Practice only, no score</p>
      </div>
      {enabled && (
        <SafeScene fallback={null}>
          <Suspense fallback={<p role="status">Getting the game ready…</p>}>
            <TapScene items={ITEMS} found={found} mood={mood} still={still} onPick={pick} />
          </Suspense>
        </SafeScene>
      )}
      <p role="status" className="my-3 text-lg font-bold">
        {message}
      </p>
      <div className="tap-buttons">
        {ITEMS.map((item) => (
          <button key={item.id} type="button" aria-pressed={found.has(item.id)} onClick={() => pick(item)}>
            {found.has(item.id) ? "✓ " : ""}
            {item.name}
          </button>
        ))}
      </div>
      <p className="mt-3 font-semibold">
        {found.size} of {total} found{" "}
        {found.size > 0 && (
          <button
            type="button"
            className="ml-3 min-h-12 underline"
            onClick={() => {
              setFound(new Set());
              setMood("idle");
              setMessage("Tap the things that help us keep clean.");
            }}
          >
            Play again
          </button>
        )}
      </p>
    </section>
  );
}
