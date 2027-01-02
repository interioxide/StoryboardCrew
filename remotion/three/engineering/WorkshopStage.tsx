/** A small motorcycle repair shop round the engine, in real metres: painted brick, a bench and tools, hanging lamps. */
import React, { useMemo } from "react";
import { GLOWS } from "../finish/lights";
import * as THREE from "three";
import { getSurfacePbrSet } from "../textures";

type V3 = [number, number, number];

const WALL_Z = -2.5;
const STEEL = "#4A525C";
const LAMPS: [number, number][] = [[-1.35, -1.35], [0.35, -1.55], [2.1, -1.35]];

const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/** The same scatter in every browser tab. */
const scatter = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

/** Worn sealed concrete: poured slabs, soft stains and a few cracks. */
const concrete = () => canvas(1024, 1024, g => {
  g.fillStyle = "#6A6762";
  g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 130; i++) {
    const [x, y, r] = [scatter(i, 1) * 1024, scatter(i, 2) * 1024, 25 + scatter(i, 3) * 130];
    const stain = g.createRadialGradient(x, y, 0, x, y, r);
    const shade = scatter(i, 4) > 0.42 ? "22,20,18" : "150,146,138";
    stain.addColorStop(0, `rgba(${shade},${0.05 + scatter(i, 5) * 0.14})`);
    stain.addColorStop(1, `rgba(${shade},0)`);
    g.fillStyle = stain;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.strokeStyle = "rgba(20,18,16,0.7)";
  g.lineWidth = 5;
  g.strokeRect(0, 0, 1024, 1024);
});

const slats = () => canvas(16, 64, g => {
  const s = g.createLinearGradient(0, 0, 0, 64);
  for (const [at, c] of [[0, "#14181D"], [0.12, "#5D6771"], [0.5, "#434C55"], [0.9, "#262C33"], [1, "#0D1013"]] as const) s.addColorStop(at, c);
  g.fillStyle = s;
  g.fillRect(0, 0, 16, 64);
});

const beam = () => canvas(8, 128, g => {
  const s = g.createLinearGradient(0, 0, 0, 128);
  s.addColorStop(0, "rgba(255,255,255,0.75)");
  s.addColorStop(0.35, "rgba(255,255,255,0.22)");
  s.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = s;
  g.fillRect(0, 0, 8, 128);
});

const Box: React.FC<{ at: V3; size: V3; color: string; rough?: number; metal?: number; turn?: V3 }> = ({ at, size, color, rough = 0.6, metal = 0.2, turn }) => (
  <mesh position={at} rotation={turn ?? [0, 0, 0]} castShadow receiveShadow>
    <boxGeometry args={size} />
    <meshStandardMaterial color={color} roughness={rough} metalness={metal} />
  </mesh>
);

const Can: React.FC<{ at: V3; r: number; h: number; color: string; metal?: number; turn?: V3 }> = ({ at, r, h, color, metal = 0.3, turn }) => (
  <mesh position={at} rotation={turn ?? [0, 0, 0]} castShadow receiveShadow>
    <cylinderGeometry args={[r, r, h, 24]} />
    <meshStandardMaterial color={color} roughness={0.42} metalness={metal} />
  </mesh>
);

const Tyre: React.FC<{ at: V3; turn?: V3 }> = ({ at, turn }) => (
  <mesh position={at} rotation={turn ?? [Math.PI / 2, 0, 0]} castShadow receiveShadow>
    <torusGeometry args={[0.235, 0.05, 14, 40]} />
    <meshStandardMaterial color="#1B1C1E" roughness={0.88} />
  </mesh>
);

/** Spanners by size, screwdrivers and a hammer on the board above the bench. */
const Tools: React.FC = () => (
  <group position={[-0.95, 1.62, WALL_Z + 0.09]}>
    <Box at={[0, 0, -0.03]} size={[2.5, 1.0, 0.03]} color="#6B5236" rough={0.85} metal={0} />
    {Array.from({ length: 8 }, (_, i) => {
      const h = 0.17 + i * 0.028;
      return (
        <group key={i} position={[-1.1 + i * 0.12, 0.38 - h / 2, 0]}>
          <Box at={[0, 0, 0]} size={[0.022, h, 0.012]} color="#AEB7C0" metal={0.9} rough={0.28} />
          <mesh position={[0, h / 2 + 0.018, 0]}>
            <torusGeometry args={[0.026, 0.01, 8, 18]} />
            <meshStandardMaterial color="#AEB7C0" metalness={0.9} roughness={0.28} />
          </mesh>
          <Box at={[0, -h / 2, 0]} size={[0.05, 0.03, 0.012]} color="#AEB7C0" metal={0.9} rough={0.28} />
        </group>
      );
    })}
    {["#C62828", "#E0A21B", "#28506F", "#C62828", "#2C7A4B"].map((c, i) => (
      <group key={`d${i}`} position={[0.02 + i * 0.13, 0.22, 0.01]}>
        <Can at={[0, 0.1, 0]} r={0.018} h={0.12} color={c} metal={0} />
        <Can at={[0, -0.06, 0]} r={0.006} h={0.2} color="#B8C0C8" metal={0.9} />
      </group>
    ))}
    <Box at={[0.95, 0.12, 0.01]} size={[0.035, 0.42, 0.03]} color="#8A6238" metal={0} />
    <Box at={[0.95, 0.35, 0.01]} size={[0.17, 0.06, 0.05]} color="#59626C" metal={0.85} rough={0.35} />
    <mesh position={[-0.55, -0.27, 0.01]}>
      <torusGeometry args={[0.13, 0.014, 8, 32]} />
      <meshStandardMaterial color="#8B949D" metalness={0.8} roughness={0.4} />
    </mesh>
    <mesh position={[-0.15, -0.27, 0.01]}>
      <torusGeometry args={[0.1, 0.02, 8, 32]} />
      <meshStandardMaterial color="#1E2023" roughness={0.8} />
    </mesh>
  </group>
);

const Bench: React.FC = () => (
  <group position={[-0.95, 0, -2.05]}>
    <Box at={[0, 0.88, 0]} size={[2.7, 0.07, 0.72]} color="#80603C" rough={0.72} metal={0} />
    {[-1.25, 1.25].map(x => <Box key={x} at={[x, 0.43, 0]} size={[0.07, 0.86, 0.62]} color={STEEL} metal={0.7} />)}
    <Box at={[0, 0.2, 0]} size={[2.5, 0.04, 0.6]} color={STEEL} metal={0.7} />
    <Box at={[0.72, 0.68, 0.02]} size={[0.95, 0.3, 0.62]} color="#27323D" metal={0.45} />
    {[0.75, 0.61].map(y => <Box key={y} at={[0.72, y, 0.345]} size={[0.3, 0.02, 0.02]} color="#5C646C" metal={0.9} rough={0.4} />)}
    {/* Vise */}
    <Box at={[-0.95, 0.96, 0.22]} size={[0.2, 0.1, 0.24]} color="#2F5F8F" metal={0.5} />
    <Box at={[-0.95, 1.05, 0.15]} size={[0.2, 0.11, 0.06]} color="#2F5F8F" metal={0.5} />
    <Box at={[-0.95, 1.05, 0.3]} size={[0.2, 0.11, 0.06]} color="#2F5F8F" metal={0.5} />
    <Can at={[-0.95, 0.99, 0.43]} r={0.012} h={0.22} color="#B8C0C8" metal={0.9} turn={[0, 0, Math.PI / 2]} />
    {/* Oil, a parts tin and a small toolbox */}
    <Can at={[-0.45, 1.03, 0.05]} r={0.06} h={0.22} color="#9A6A1E" />
    <Can at={[-0.28, 1.0, 0.12]} r={0.05} h={0.17} color="#28506F" />
    <Can at={[0.02, 0.97, 0.16]} r={0.085} h={0.1} color="#7C858E" metal={0.85} />
    <Box at={[0.72, 1.01, 0.02]} size={[0.5, 0.2, 0.24]} color="#4E1212" metal={0} rough={0.9} />
    <Can at={[0.72, 1.14, 0.02]} r={0.014} h={0.3} color="#23272C" turn={[0, 0, Math.PI / 2]} />
    {/* Stored below */}
    <Box at={[-0.75, 0.36, 0]} size={[0.5, 0.28, 0.4]} color="#7A5A34" metal={0} rough={0.85} />
    <Can at={[-0.2, 0.4, 0.05]} r={0.14} h={0.36} color="#28506F" />
    <Can at={[0.2, 0.34, 0.08]} r={0.11} h={0.24} color="#8A3A22" />
  </group>
);

const Cabinet: React.FC = () => (
  <group position={[0.98, 0, -2.0]}>
    <Box at={[0, 0.58, 0]} size={[0.78, 0.98, 0.52]} color="#7E1717" metal={0.35} rough={0.32} />
    {[0.97, 0.83, 0.69, 0.5, 0.27].map((y, i) => (
      <group key={y}>
        <Box at={[0, y, 0.265]} size={[0.7, i < 3 ? 0.115 : 0.18, 0.02]} color="#8C1B1B" metal={0.35} rough={0.28} />
        <Box at={[0, y + 0.03, 0.285]} size={[0.6, 0.018, 0.022]} color="#6E767E" metal={0.95} rough={0.35} />
      </group>
    ))}
    <Box at={[0, 1.09, 0]} size={[0.8, 0.03, 0.54]} color="#1D2126" rough={0.8} />
    {[-0.3, 0.3].map(x => <Can key={x} at={[x, 0.05, 0.18]} r={0.05} h={0.04} color="#15171A" turn={[0, 0, Math.PI / 2]} />)}
    <Can at={[-0.2, 1.2, 0]} r={0.045} h={0.2} color="#D9DEE3" />
    <Can at={[0.0, 1.17, 0.08]} r={0.05} h={0.14} color="#2C7A4B" />
  </group>
);

/** The lamp over the machine: a warm pool of light that leaves the room behind it dim. */
export const WorkLamp: React.FC<{ metre: number; at: V3; reach: number }> = ({ metre, at, reach }) => {
  const target = useMemo(() => new THREE.Object3D(), []);
  const from: V3 = [at[0] - 1.05 * metre, at[1] + 1.75 * metre, 1.75 * metre];
  const away = Math.hypot(1.05, 1.75, 1.75) * metre;
  return (
    <>
      <primitive object={target} position={at} />
      <spotLight
        position={from} target={target} color="#FFE2BC" intensity={3.7} decay={0} distance={0}
        angle={Math.atan((reach * 1.5) / away)} penumbra={0.85} castShadow shadow-mapSize={[2048, 2048]}
        shadow-camera-near={0.8 * metre} shadow-camera-far={7 * metre} shadow-normalBias={0.03}
      />
    </>
  );
};

export const WorkshopStage: React.FC<{ metre: number }> = ({ metre }) => {
  const maps = useMemo(() => {
    const floor = concrete();
    floor.wrapS = floor.wrapT = THREE.RepeatWrapping;
    floor.repeat.set(5, 5);
    const door = slats();
    door.wrapS = door.wrapT = THREE.RepeatWrapping;
    door.repeat.set(1, 26);
    const pbr = getSurfacePbrSet("brick", "aged");
    const tiled = (t: THREE.Texture) => {
      const c = t.clone();
      c.wrapS = c.wrapT = THREE.RepeatWrapping;
      c.repeat.set(13, 5);
      c.needsUpdate = true;
      return c;
    };
    return { floor, door, beam: beam(), brick: pbr && { map: tiled(pbr.map), normalMap: tiled(pbr.normalMap) } };
  }, []);

  return (
    <>
      <color attach="background" args={["#0C1016"]} />
      <group scale={metre}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[14, 14]} />
          <meshStandardMaterial map={maps.floor} color="#8C8A86" roughness={0.9} metalness={0} />
        </mesh>
        {/* Painted service bay */}
        {[-1.75, 1.75].map(x => (
          <mesh key={x} position={[x, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[0.07, 3.4]} />
            <meshStandardMaterial color="#B98A1C" roughness={0.75} />
          </mesh>
        ))}
        {/* Brick wall, painted dark to shoulder height */}
        <mesh position={[0, 2.2, WALL_Z]} receiveShadow>
          <planeGeometry args={[14, 4.6]} />
          <meshStandardMaterial color="#8A6A58" map={maps.brick?.map ?? null} normalMap={maps.brick?.normalMap ?? null} roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.52, WALL_Z + 0.004]} receiveShadow>
          <planeGeometry args={[14, 1.04]} />
          <meshStandardMaterial color="#2C5360" map={maps.brick?.map ?? null} normalMap={maps.brick?.normalMap ?? null} roughness={0.6} />
        </mesh>
        {/* Roller door */}
        <mesh position={[2.95, 1.3, WALL_Z + 0.03]} receiveShadow>
          <planeGeometry args={[2.5, 2.6]} />
          <meshStandardMaterial map={maps.door} roughness={0.5} metalness={0.55} />
        </mesh>
        {[1.66, 4.24].map(x => <Box key={x} at={[x, 1.32, WALL_Z + 0.05]} size={[0.1, 2.66, 0.1]} color="#B98A1C" />)}
        <Box at={[2.95, 2.72, WALL_Z + 0.12]} size={[2.7, 0.28, 0.26]} color="#333B44" metal={0.5} />
        <Tools />
        <Bench />
        <Cabinet />
        {[0.05, 0.15, 0.25].map(y => <Tyre key={y} at={[1.85, y, -1.85]} />)}
        <Tyre at={[1.95, 0.29, -1.45]} turn={[-0.22, 0.5, 0]} />
        {/* A tall shelf at the far left */}
        <group position={[-2.95, 0, -2.15]}>
          {[-0.55, 0.55].map(x => <Box key={x} at={[x, 1, 0]} size={[0.05, 2, 0.45]} color={STEEL} metal={0.7} />)}
          {[0.25, 0.8, 1.35, 1.9].map((y, r) => (
            <group key={y}>
              <Box at={[0, y, 0]} size={[1.1, 0.035, 0.45]} color={STEEL} metal={0.7} />
              {[-0.36, -0.08, 0.24].map((x, i) => (
                <Box key={x} at={[x, y + 0.13, 0]} size={[0.22, 0.2 + 0.04 * ((i + r) % 2), 0.3]} color={["#7A5A34", "#28506F", "#7A1C1C", "#59626C"][(i + r) % 4]!} metal={0.1} rough={0.75} />
              ))}
            </group>
          ))}
        </group>
        {/* Hanging lamps with a little dust in their light */}
        {LAMPS.map(([x, z]) => (
          <group key={x} position={[x, 2.35, z]}>
            <Can at={[0, 0.9, 0]} r={0.008} h={1.6} color="#111418" />
            <mesh castShadow={false}>
              <coneGeometry args={[0.24, 0.2, 32, 1, true]} />
              <meshStandardMaterial color="#1F4A45" roughness={0.4} metalness={0.5} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, -0.05, 0]} userData={GLOWS}>
              <sphereGeometry args={[0.055, 16, 12]} />
              <meshBasicMaterial color="#FFE3AE" toneMapped={false} />
            </mesh>
            <mesh position={[0, -1.2, 0]} renderOrder={5}>
              <cylinderGeometry args={[0.22, 1.0, 2.2, 40, 1, true]} />
              <meshBasicMaterial map={maps.beam} color="#FFCB85" transparent opacity={0.1} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} fog={false} />
            </mesh>
            <pointLight position={[0, -0.18, 0.1]} color="#FFC37A" intensity={1.5 * metre * metre} distance={3.6 * metre} decay={2} />
          </group>
        ))}
      </group>
    </>
  );
};
