import { Suspense, lazy } from "react";
import { SafeScene } from "./SafeScene";
import { use3d, useReducedMotion } from "./support";
import { useFur } from "./Companion";

const RewardScene = lazy(() => import("./RewardScene"));

/** Decoration only: the score and XP are always written out next to it. */
export function Reward({ passed }: { passed: boolean }) {
  const still = useReducedMotion();
  const { enabled } = use3d();
  const fur = useFur();
  if (!enabled) return null;
  return (
    <SafeScene fallback={null}>
      <Suspense fallback={null}>
        <RewardScene passed={passed} still={still} fur={fur} />
      </Suspense>
    </SafeScene>
  );
}
