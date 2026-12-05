import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { useLayoutEffect, useRef, useState } from "react";
import { PerspectiveCamera, type Group } from "three";
import "./learner-world-preview.css";

type Stop = {
  id: string;
  title: string;
  status: "completed" | "open" | "locked";
};

const stops: Stop[] = [
  { id: "stop-1", title: "Meet your subject", status: "completed" },
  { id: "stop-2", title: "Try the next lesson", status: "open" },
  { id: "stop-3", title: "A new discovery", status: "locked" },
];

function FloatingIsland({ position, title, stops: islandStops }: { position: [number, number, number]; title: string; stops: Stop[] }) {
  return (
    <group position={position}>
      <mesh position={[0, -0.08, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.25, 1.4, 0.48, 32]} />
        <meshStandardMaterial color="#7cc4e2" roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.2, 0]} receiveShadow>
        <cylinderGeometry args={[1.24, 1.24, 0.16, 32]} />
        <meshStandardMaterial color="#e3f2fa" roughness={0.9} />
      </mesh>
      <Html position={[0, 0.55, -0.12]} center distanceFactor={8}>
        <span className="world-island-label">{title}</span>
      </Html>
      {islandStops.map((stop, index) => (
        <group key={stop.id}>
          {index < islandStops.length - 1 && (
            <mesh position={[-0.275 + index * 0.55, 0.43, 0.36]}>
              <boxGeometry args={[0.46, 0.045, 0.06]} />
              <meshStandardMaterial color="#7cc4e2" roughness={0.6} />
            </mesh>
          )}
        <mesh position={[-0.55 + index * 0.55, 0.43, 0.36]} castShadow>
          <sphereGeometry args={[0.16, 20, 16]} />
          <meshStandardMaterial
            color={stop.status === "completed" ? "#2a7f52" : stop.status === "open" ? "#1565a8" : "#b8cbd5"}
            roughness={0.35}
          />
        </mesh>
        </group>
      ))}
    </group>
  );
}

function Mascot({ reducedMotion }: { reducedMotion: boolean }) {
  const mascot = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (mascot.current) mascot.current.position.y = reducedMotion ? 0.7 : 0.7 + Math.sin(clock.elapsedTime * 1.5) * 0.06;
  });

  return (
    <group ref={mascot} position={[0, 0.7, 0.1]} rotation={[0, -0.28, 0]}>
      <mesh position={[0, 0.06, 0]} castShadow>
        <sphereGeometry args={[0.48, 28, 24]} />
        <meshStandardMaterial color="#1565a8" roughness={0.42} />
      </mesh>
      <mesh position={[0, 0.64, 0]} castShadow>
        <sphereGeometry args={[0.38, 28, 24]} />
        <meshStandardMaterial color="#f4f9fc" roughness={0.38} />
      </mesh>
      <mesh position={[-0.16, 0.69, 0.32]}>
        <sphereGeometry args={[0.045, 12, 12]} />
        <meshStandardMaterial color="#102a3a" />
      </mesh>
      <mesh position={[0.16, 0.69, 0.32]}>
        <sphereGeometry args={[0.045, 12, 12]} />
        <meshStandardMaterial color="#102a3a" />
      </mesh>
      <mesh position={[0, 0.48, 0.34]}>
        <sphereGeometry args={[0.08, 14, 12]} />
        <meshStandardMaterial color="#7cc4e2" />
      </mesh>
      <mesh position={[-0.43, 0.76, 0]} rotation={[0, 0, -0.3]}>
        <sphereGeometry args={[0.13, 16, 12]} />
        <meshStandardMaterial color="#7cc4e2" />
      </mesh>
      <mesh position={[0.43, 0.76, 0]} rotation={[0, 0, 0.3]}>
        <sphereGeometry args={[0.13, 16, 12]} />
        <meshStandardMaterial color="#7cc4e2" />
      </mesh>
      <mesh position={[0.47, 0.28, 0]} rotation={[0, 0, -0.75]} castShadow>
        <capsuleGeometry args={[0.09, 0.38, 5, 10]} />
        <meshStandardMaterial color="#1565a8" roughness={0.42} />
      </mesh>
    </group>
  );
}

function WorldScene({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <Canvas
      camera={{ position: [0, 4.7, 7.5], fov: 34 }}
      dpr={[1, 1.25]}
      shadows
      fallback={<p className="world-canvas-fallback">3D is unavailable on this device. Use the lesson list below.</p>}
    >
      <color attach="background" args={["#e3f2fa"]} />
      <ambientLight intensity={1.5} />
      <directionalLight position={[4, 8, 5]} intensity={2} castShadow />
      <ResponsiveCamera />
      <group rotation={[-0.25, 0, 0]} scale={1.5}>
        <FloatingIsland position={[-2.25, 0, 0]} title="Hygiene demo" stops={stops} />
        <FloatingIsland position={[0, 0.12, -0.5]} title="Numbers demo" stops={stops} />
        <FloatingIsland position={[2.25, 0, 0]} title="English demo" stops={stops} />
        <Mascot reducedMotion={reducedMotion} />
      </group>
      <OrbitControls enablePan={false} minDistance={6} maxDistance={16} minPolarAngle={0.45} maxPolarAngle={1.25} />
    </Canvas>
  );
}

function ResponsiveCamera() {
  const { camera, size } = useThree();
  useLayoutEffect(() => {
    const narrow = size.width < 650;
    camera.position.set(0, narrow ? 8.5 : 4.7, narrow ? 11 : 7.5);
    camera.lookAt(0, 0, 0);
    if (camera instanceof PerspectiveCamera) {
      camera.fov = narrow ? 38 : 34;
      camera.updateProjectionMatrix();
    }
  }, [camera, size.width]);
  return null;
}

function QuestMark() {
  return (
    <svg viewBox="0 0 64 64" role="img" aria-label="Mascot and quest flag icon concept">
      <rect x="2" y="2" width="60" height="60" rx="18" fill="#7cc4e2" />
      <path d="M8 48c7-8 15-10 24-10s17 2 24 10v8H8z" fill="#1565a8" />
      <path d="M48 13v20" stroke="#102a3a" strokeWidth="3" strokeLinecap="round" />
      <path d="M49 14h10l-4 5 4 5H49z" fill="#f4f9fc" />
      <path d="M19 33c0-9 5-15 13-15s13 6 13 15v7H19z" fill="#f4f9fc" />
      <circle cx="27" cy="31" r="2" fill="#102a3a" />
      <circle cx="37" cy="31" r="2" fill="#102a3a" />
      <path d="M28 37c2 2 6 2 8 0" fill="none" stroke="#1565a8" strokeWidth="2" strokeLinecap="round" />
      <circle cx="23" cy="19" r="4" fill="#f4f9fc" />
      <circle cx="41" cy="19" r="4" fill="#f4f9fc" />
    </svg>
  );
}

export function LearnerWorldPreview() {
  const [worldEnabled, setWorldEnabled] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [selectedStop, setSelectedStop] = useState("stop-2");

  return (
    <main className="world-preview">
      <header className="world-preview-header">
        <a className="world-preview-brand" href="/home" aria-label="Jifunze Quest home">
          Jifunze <strong>Quest</strong>
        </a>
        <span className="world-preview-tag">LEARNER HOME · DESIGN PREVIEW</span>
      </header>
      <section className="world-welcome">
        <div>
          <p className="world-eyebrow">YOUR NEXT ADVENTURE</p>
          <h1>Ready to explore?</h1>
          <p>Pick a stop. Your learning world is waiting.</p>
        </div>
        <div className="world-rewards" aria-label="Reward preview">
          <span aria-hidden="true">★</span>
          <strong>120 XP</strong>
        </div>
      </section>

      <section className="world-card" aria-labelledby="world-title">
        <div className="world-card-heading">
          <div>
            <p className="world-eyebrow">GRADE 1 · SAMPLE WORLD</p>
            <h2 id="world-title">Your learning islands</h2>
          </div>
          <div className="world-controls">
            <button type="button" className="world-toggle" onClick={() => setWorldEnabled((enabled) => !enabled)}>
              {worldEnabled ? "Turn 3D off" : "Turn 3D on"}
            </button>
            <span className="world-sound" aria-label="Sound is off">Sound off</span>
          </div>
        </div>
        <div className="world-stage" aria-label="Interactive 3D learning world; drag to look around">
          {worldEnabled ? (
            <WorldScene reducedMotion={reducedMotion} />
          ) : (
            <div className="world-stage-fallback" role="status">
              3D is off. Your lesson stops are still available below.
            </div>
          )}
        </div>
        <div className="world-caption">
          <p><strong>Drag</strong> to look around <span aria-hidden="true">·</span> <strong>Choose</strong> a stop to begin</p>
          <label className="world-motion-setting">
            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(event) => setReducedMotion(event.currentTarget.checked)}
            />
            Reduce motion
          </label>
        </div>
      </section>

      <section className="world-stops" aria-labelledby="stops-title">
        <div className="world-stops-heading">
          <div>
            <p className="world-eyebrow">YOUR PATH</p>
            <h2 id="stops-title">Choose a lesson stop</h2>
          </div>
          <span className="world-progress">1 of 3 explored</span>
        </div>
        <ol className="world-stop-list">
          {stops.map((stop, index) => (
            <li key={stop.id}>
              <button
                type="button"
                className={`world-stop ${selectedStop === stop.id ? "is-selected" : ""}`}
                disabled={stop.status === "locked"}
                aria-pressed={selectedStop === stop.id}
                onClick={() => setSelectedStop(stop.id)}
              >
                <span className={`world-stop-number world-stop-number--${stop.status}`} aria-hidden="true">
                  {stop.status === "completed" ? "✓" : index + 1}
                </span>
                <span className="world-stop-copy">
                  <strong>{stop.title}</strong>
                  <small>{stop.status === "completed" ? "Completed" : stop.status === "open" ? "Ready to play" : "Locked for now"}</small>
                </span>
                {stop.status === "locked" ? (
                  <svg className="world-stop-lock" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect x="5" y="10" width="14" height="11" rx="2" />
                    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                  </svg>
                ) : (
                  <span aria-hidden="true">→</span>
                )}
              </button>
            </li>
          ))}
        </ol>
        <p className="world-preview-note">Preview only: this visual sample does not save progress or award XP.</p>
      </section>
      <section className="world-icon-preview" aria-labelledby="icon-preview-title">
        <div>
          <p className="world-eyebrow">APP ICON CONCEPT</p>
          <h2 id="icon-preview-title">A tiny quest guide</h2>
        </div>
        <div className="world-icon-samples">
          {[16, 32, 48, 180, 192, 512].map((size) => (
            <div className="world-icon-sample" key={size}>
              <span className="world-icon-frame" style={{ width: Math.min(size, 96), height: Math.min(size, 96) }}>
                <QuestMark />
              </span>
              <small>{size}px</small>
            </div>
          ))}
        </div>
        <p className="world-preview-note">Concept only. Existing favicon and app icons have not been replaced.</p>
      </section>
    </main>
  );
}
