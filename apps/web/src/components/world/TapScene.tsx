import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import { Mascot, type Mood } from "./Mascot";
import type { Item } from "./TapGame";

function Shape({ id }: { id: Item["id"] }) {
  const material = (color: string) => <meshStandardMaterial color={color} roughness={0.4} />;
  if (id === "soap")
    return (
      <mesh scale={[1.3, 0.55, 0.85]}>
        <sphereGeometry args={[0.3, 24, 18]} />
        {material("#f28cb1")}
      </mesh>
    );
  if (id === "toothbrush")
    return (
      <group rotation={[0, 0, 0.7]}>
        <mesh>
          <boxGeometry args={[0.12, 0.8, 0.08]} />
          {material("#2a7f52")}
        </mesh>
        <mesh position={[0, 0.3, 0.1]}>
          <boxGeometry args={[0.14, 0.24, 0.14]} />
          {material("#ffffff")}
        </mesh>
      </group>
    );
  if (id === "towel")
    return (
      <group>
        <mesh>
          <boxGeometry args={[0.6, 0.5, 0.18]} />
          {material("#ffd166")}
        </mesh>
        <mesh position={[0, -0.12, 0.1]}>
          <boxGeometry args={[0.6, 0.08, 0.01]} />
          {material("#d95d39")}
        </mesh>
      </group>
    );
  if (id === "comb")
    return (
      <group>
        <mesh position={[0, 0.12, 0]}>
          <boxGeometry args={[0.72, 0.14, 0.1]} />
          {material("#7b4fb3")}
        </mesh>
        {[-3, -2, -1, 0, 1, 2, 3].map((n) => (
          <mesh key={n} position={[n * 0.1, -0.08, 0]}>
            <boxGeometry args={[0.04, 0.28, 0.08]} />
            {material("#7b4fb3")}
          </mesh>
        ))}
      </group>
    );
  if (id === "ball")
    return (
      <mesh>
        <sphereGeometry args={[0.3, 24, 18]} />
        {material("#d95d39")}
      </mesh>
    );
  return (
    <mesh scale={[1.2, 0.8, 1]}>
      <dodecahedronGeometry args={[0.3]} />
      <meshStandardMaterial color="#8b949b" flatShading />
    </mesh>
  );
}

function Prop({
  item,
  index,
  found,
  still,
  onPick,
}: {
  item: Item;
  index: number;
  found: boolean;
  still: boolean;
  onPick: (item: Item) => void;
}) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current || still) return;
    ref.current.rotation.y = Math.sin(clock.elapsedTime * 1.4 + index) * 0.5;
  });
  const x = ((index % 3) - 1) * 1.05;
  const y = index < 3 ? 0.95 : 0.1;
  return (
    <group position={[x, y, 0.4]} onClick={() => onPick(item)}>
      <group ref={ref} scale={found ? 1.15 : 1}>
        <Shape id={item.id} />
      </group>
      <mesh position={[0, -0.36, 0]}>
        <cylinderGeometry args={[0.38, 0.42, 0.08, 24]} />
        <meshStandardMaterial color={found ? "#2a7f52" : "#7cc4e2"} />
      </mesh>
    </group>
  );
}

export default function TapScene({
  items,
  found,
  mood,
  still,
  onPick,
}: {
  items: Item[];
  found: Set<string>;
  mood: Mood;
  still: boolean;
  onPick: (item: Item) => void;
}) {
  return (
    <div className="tap-canvas" aria-hidden="true">
      <Canvas dpr={[1, 1.5]} frameloop={still ? "demand" : "always"} camera={{ position: [0, 1, 6.2], fov: 38 }}>
        <hemisphereLight args={["#ffffff", "#b9d9e8", 1.8]} />
        <directionalLight position={[3, 5, 4]} intensity={1.6} />
        <group position={[0, -0.85, 0]}>
          <group position={[0, 1.35, -0.9]} scale={0.8}>
            <Mascot mood={mood} still={still} />
          </group>
          {items.map((item, index) => (
            <Prop key={item.id} item={item} index={index} found={found.has(item.id)} still={still} onPick={onPick} />
          ))}
        </group>
      </Canvas>
    </div>
  );
}
