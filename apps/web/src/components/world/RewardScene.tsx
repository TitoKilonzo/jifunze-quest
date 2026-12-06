import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import { Mascot } from "./Mascot";

function Stars({ still }: { still: boolean }) {
  const ring = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!ring.current || still) return;
    ring.current.rotation.y = clock.elapsedTime * 1.4;
    ring.current.scale.setScalar(Math.min(1, clock.elapsedTime * 1.8));
  });
  return (
    <group ref={ring} position={[0, 0.9, 0]}>
      {Array.from({ length: 8 }, (_, index) => {
        const angle = (index / 8) * Math.PI * 2;
        return (
          <mesh key={index} position={[Math.cos(angle) * 1.25, index % 2 ? 0.35 : -0.15, Math.sin(angle) * 1.25]}>
            <octahedronGeometry args={[0.15]} />
            <meshStandardMaterial color="#ffb703" emissive="#ffb703" emissiveIntensity={0.4} />
          </mesh>
        );
      })}
    </group>
  );
}

export default function RewardScene({ passed, still, fur }: { passed: boolean; still: boolean; fur?: string }) {
  return (
    <div className="reward-canvas" aria-hidden="true">
      <Canvas
        dpr={[1, 1.5]}
        frameloop={still ? "demand" : "always"}
        camera={{ position: [0, 1.4, 4.2], fov: 38 }}
        onCreated={({ camera }) => camera.lookAt(0, 0.8, 0)}
      >
        <hemisphereLight args={["#ffffff", "#b9d9e8", 1.8]} />
        <directionalLight position={[3, 5, 4]} intensity={1.6} />
        <Mascot mood={passed ? "cheer" : "encourage"} still={still} fur={fur} />
        {passed && <Stars still={still} />}
      </Canvas>
    </div>
  );
}
