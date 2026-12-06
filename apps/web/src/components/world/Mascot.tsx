import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";

export type Mood = "idle" | "cheer" | "encourage";

const BELLY = "#f4f9fc";
const EAR = "#7cc4e2";
const INK = "#102a3a";

function Ball({
  p,
  r,
  color,
  s,
}: {
  p: [number, number, number];
  r: number;
  color: string;
  s?: [number, number, number];
}) {
  return (
    <mesh position={p} scale={s} castShadow>
      <sphereGeometry args={[r, 24, 20]} />
      <meshStandardMaterial color={color} roughness={0.45} />
    </mesh>
  );
}

/** Zuri, an original bush-baby guide built from simple shapes (no external model files). */
export function Mascot({
  mood = "idle",
  still = false,
  fur = "#1565a8",
}: {
  mood?: Mood;
  still?: boolean;
  fur?: string;
}) {
  const body = useRef<Group>(null);
  const arm = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (still || !body.current || !arm.current) return;
    const t = clock.elapsedTime;
    body.current.position.y = mood === "cheer" ? Math.abs(Math.sin(t * 5)) * 0.35 : Math.sin(t * 2) * 0.04;
    body.current.rotation.z = mood === "encourage" ? Math.sin(t * 2) * 0.1 : 0;
    arm.current.rotation.z = mood === "cheer" ? 2.4 + Math.sin(t * 10) * 0.3 : 1.9 + Math.sin(t * 4) * 0.35;
  });
  return (
    <group ref={body}>
      <Ball p={[0, 0.42, 0]} r={0.4} color={fur} s={[1, 1.1, 0.9]} />
      <Ball p={[0, 0.36, 0.2]} r={0.28} color={BELLY} />
      <Ball p={[0, 1.05, 0]} r={0.46} color={fur} s={[1.1, 0.95, 0.95]} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Ball p={[side * 0.47, 1.45, -0.05]} r={0.23} color={fur} s={[0.9, 1.15, 0.45]} />
          <Ball p={[side * 0.47, 1.45, 0.04]} r={0.15} color={EAR} s={[0.9, 1.15, 0.35]} />
          <Ball p={[side * 0.19, 1.1, 0.38]} r={0.17} color={BELLY} />
          <Ball p={[side * 0.18, 1.1, 0.52]} r={0.09} color={INK} />
          <Ball p={[side * 0.15, 1.14, 0.6]} r={0.025} color="#ffffff" />
          <Ball p={[side * 0.2, 0.04, 0.15]} r={0.14} color={fur} s={[1, 0.6, 1.3]} />
        </group>
      ))}
      <Ball p={[0, 0.9, 0.45]} r={0.065} color="#ffd166" />
      <Ball p={[-0.4, 0.45, 0.08]} r={0.12} color={fur} s={[0.8, 1.8, 0.8]} />
      <group ref={arm} position={[0.34, 0.62, 0.08]} rotation={[0, 0, 1.9]}>
        <Ball p={[0, -0.24, 0]} r={0.12} color={fur} s={[0.8, 1.9, 0.8]} />
      </group>
    </group>
  );
}
