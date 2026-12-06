import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { useEffect, useRef, useState } from "react";
import type { Group } from "three";
import { Mascot } from "./Mascot";

export type Stop = { id: string; title: string; state: "completed" | "next" | "open" };
export type Island = { id: string; name: string; stops: Stop[] };

const STOP_COLOUR = { completed: "#2a7f52", next: "#ffb703", open: "#1565a8" } as const;
/** More stops than this stay reachable from the list below the world. */
export const MAX_STOPS = 6;
export const MAX_ISLANDS = 6;

function Tree({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0.3, z]}>
      <mesh position={[0, 0.14, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.07, 0.28, 8]} />
        <meshStandardMaterial color="#9c6b43" />
      </mesh>
      <mesh position={[0, 0.46, 0]} castShadow>
        <coneGeometry args={[0.24, 0.48, 10]} />
        <meshStandardMaterial color="#3f9c68" flatShading />
      </mesh>
    </group>
  );
}

function LessonStop({
  stop,
  position,
  still,
  onOpen,
}: {
  stop: Stop;
  position: [number, number, number];
  still: boolean;
  onOpen: (id: string) => void;
}) {
  const star = useRef<Group>(null);
  const [hover, setHover] = useState(false);
  useFrame(({ clock }) => {
    if (!star.current || still) return;
    star.current.rotation.y = clock.elapsedTime * 1.6;
    star.current.position.y = 0.55 + Math.sin(clock.elapsedTime * 3) * 0.08;
  });
  useEffect(() => () => void (document.body.style.cursor = ""), []);
  return (
    <group
      position={position}
      scale={hover ? 1.18 : 1}
      onClick={(event) => {
        event.stopPropagation();
        // A drag that ends on a stop is someone looking around, not choosing.
        if (event.delta < 6) onOpen(stop.id);
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHover(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHover(false);
        document.body.style.cursor = "";
      }}
    >
      <mesh castShadow>
        <cylinderGeometry args={[0.23, 0.27, 0.18, 24]} />
        <meshStandardMaterial color={STOP_COLOUR[stop.state]} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.11, 0]}>
        <cylinderGeometry args={[0.15, 0.15, 0.05, 24]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      {stop.state !== "open" && (
        <group ref={star} position={[0, 0.55, 0]}>
          <mesh>
            <octahedronGeometry args={[0.16]} />
            <meshStandardMaterial
              color={STOP_COLOUR[stop.state]}
              emissive={STOP_COLOUR[stop.state]}
              emissiveIntensity={0.35}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}

function IslandModel({
  island,
  position,
  active,
  still,
  fur,
  onOpen,
}: {
  fur?: string;
  island: Island;
  position: [number, number, number];
  active: boolean;
  still: boolean;
  onOpen: (id: string) => void;
}) {
  const stops = island.stops.slice(0, MAX_STOPS);
  // Mascot waits beside the next lesson on the first island that has one.
  const target = stops.findIndex((stop) => stop.state === "next");
  const at = (index: number): [number, number, number] => {
    const angle = Math.PI * (0.92 - (stops.length > 1 ? index / (stops.length - 1) : 0.5) * 0.84);
    return [Math.cos(angle) * 1.05, 0.4, Math.sin(angle) * 0.95 - 0.1];
  };
  return (
    <group position={position}>
      <mesh position={[0, 0.2, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.55, 1.5, 0.22, 40]} />
        <meshStandardMaterial color="#9fdcae" roughness={0.9} />
      </mesh>
      <mesh position={[0, -0.46, 0]} castShadow>
        <coneGeometry args={[1.5, 1.1, 9]} />
        <meshStandardMaterial color="#c98f5a" flatShading />
      </mesh>
      <mesh position={[0, -0.46, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[1.5, 1.1, 9]} />
        <meshStandardMaterial color="#b57d4c" flatShading />
      </mesh>
      <Tree x={-0.9} z={-0.7} />
      <Tree x={0.95} z={-0.6} />
      <Tree x={0.55} z={-1.05} />
      {stops.map((stop, index) => (
        <LessonStop key={stop.id} stop={stop} position={at(index)} still={still} onOpen={onOpen} />
      ))}
      {active && (
        <group position={target >= 0 ? [at(target)[0] * 0.35, 0.3, -0.25] : [0, 0.3, -0.2]} scale={0.72}>
          <Mascot still={still} fur={fur} />
        </group>
      )}
      <Html position={[0, -0.75, 1.3]} center zIndexRange={[5, 0]}>
        <span className="island-label">{island.name}</span>
      </Html>
    </group>
  );
}

function Camera({ width, depth }: { width: number; depth: number }) {
  const { camera, size } = useThree();
  useEffect(() => {
    // Keep every island in frame on narrow phones as well as wide screens.
    const aspect = size.width / Math.max(size.height, 1);
    const distance = Math.max(7, (width / aspect) * 1.6, depth * 0.85 + 4);
    camera.position.set(0, distance * 0.52, distance * 0.85);
    camera.lookAt(0, 0, 0);
  }, [camera, size, width, depth]);
  return null;
}

export default function QuestWorld({
  islands,
  still,
  fur,
  onOpen,
}: {
  fur?: string;
  islands: Island[];
  still: boolean;
  onOpen: (id: string) => void;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [size] = useState(() => ({ narrow: window.innerWidth < 640 }));
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(Boolean(entry?.isIntersecting)));
    if (holder.current) observer.observe(holder.current);
    return () => observer.disconnect();
  }, []);

  const shown = islands.slice(0, MAX_ISLANDS);
  // Two islands per row on a phone, three on wider screens.
  const perRow = size.narrow ? 2 : 3;
  const columns = Math.min(shown.length, perRow);
  const rows = Math.ceil(shown.length / perRow);
  const active = Math.max(
    0,
    shown.findIndex((island) => island.stops.some((stop) => stop.state === "next")),
  );
  return (
    <div
      ref={holder}
      className="world-canvas"
      data-rows={Math.ceil(Math.min(islands.length, MAX_ISLANDS) / (size.narrow ? 2 : 3))}
    >
      <Canvas
        shadows
        dpr={[1, 1.5]}
        // Draw only when needed if motion is reduced or the world is scrolled away.
        frameloop={still || !visible ? "demand" : "always"}
        camera={{ fov: 38, position: [0, 4, 7] }}
      >
        <hemisphereLight args={["#ffffff", "#b9d9e8", 1.6]} />
        <directionalLight position={[4, 7, 5]} intensity={1.8} castShadow />
        <Camera width={columns * 3.7} depth={rows * 4.2} />
        {shown.map((island, index) => (
          <IslandModel
            key={island.id}
            island={island}
            position={[
              ((index % perRow) - (columns - 1) / 2) * 3.7,
              index % 2 ? 0.25 : 0,
              (Math.floor(index / perRow) - (rows - 1) / 2) * 4.2,
            ]}
            active={index === active}
            still={still}
            fur={fur}
            onOpen={onOpen}
          />
        ))}
        <OrbitControls
          enablePan={false}
          enableZoom={false}
          minPolarAngle={0.6}
          maxPolarAngle={1.25}
          minAzimuthAngle={-0.7}
          maxAzimuthAngle={0.7}
        />
      </Canvas>
    </div>
  );
}
