import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { toonGradient } from "./toon";
import { useThree } from "@react-three/fiber";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Scene3dSpec } from "../../src/script/scriptJson.js";
import {
  getFacadeTexture,
  getGroundTextures,
  getSkyGradientTexture,
  getWallPanelTexture,
  type GroundKind,
} from "./textures";
import { moodFor } from "../lib/lighting";
import { Inked } from "./Inked";
import { Water3D } from "./Water3D";

const INK = "#1D1D1F";

let cachedSunHaloTex: THREE.CanvasTexture | null = null;
function getSunHaloTexture(): THREE.CanvasTexture {
  if (cachedSunHaloTex) return cachedSunHaloTex;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
    g.addColorStop(0.0, "rgba(255,252,230,0.95)");
    g.addColorStop(0.24, "rgba(255,232,155,0.52)");
    g.addColorStop(0.55, "rgba(255,196,95,0.18)");
    g.addColorStop(1.0, "rgba(255,180,80,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  cachedSunHaloTex = new THREE.CanvasTexture(c);
  cachedSunHaloTex.colorSpace = THREE.SRGBColorSpace;
  return cachedSunHaloTex;
}

let cachedMoonTex: THREE.CanvasTexture | null = null;
function getMoonTexture(): THREE.CanvasTexture {
  if (cachedMoonTex) return cachedMoonTex;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    ctx.save();
    ctx.beginPath();
    ctx.arc(128, 128, 108, 0, Math.PI * 2);
    ctx.clip();
    // Soft luminous lunar gradient (bright upper-left rim, gentle cool shadow lower-right)
    const g = ctx.createRadialGradient(96, 92, 14, 128, 128, 120);
    g.addColorStop(0, "#FFFDF5");
    g.addColorStop(0.55, "#ECEFF6");
    g.addColorStop(1, "#B8C4D8");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    // Illustrated lunar maria & craters
    const craters: Array<[number, number, number, number]> = [
      [92, 88, 26, 0.16],
      [152, 102, 20, 0.14],
      [118, 152, 30, 0.13],
      [168, 148, 14, 0.15],
      [82, 144, 13, 0.12],
      [134, 72, 11, 0.12],
    ];
    for (const [cx, cy, r, a] of craters) {
      ctx.fillStyle = `rgba(100, 116, 139, ${a})`;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 255, 255, ${a * 0.6})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx - r * 0.12, cy - r * 0.12, r * 0.85, Math.PI * 0.9, Math.PI * 1.75);
      ctx.stroke();
    }
    ctx.restore();
    // Subtle crisp illustrated rim
    ctx.strokeStyle = "rgba(255, 253, 240, 0.65)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(128, 128, 108, 0, Math.PI * 2);
    ctx.stroke();
  }
  cachedMoonTex = new THREE.CanvasTexture(c);
  cachedMoonTex.colorSpace = THREE.SRGBColorSpace;
  return cachedMoonTex;
}

const NIGHT_STARS: Array<[number, number, number, number]> = Array.from({ length: 24 }, (_, i) => {
  const x = (((i * 7.31 + 3.1) % 34) - 17);
  const y = 9.2 + ((i * 2.77) % 8.4);
  const z = -29 - (i % 3) * 1.5;
  const size = 0.08 + (i % 3) * 0.035;
  return [x, y, z, size];
});

/** Illustrated 3D sun (day/golden) or cratered moon + twinkling stars (night/noir) for outdoor skies. */
const CelestialSky: React.FC<{ lighting: Scene3dSpec["lighting"]; frame: number }> = ({ lighting, frame }) => {
  if (lighting === "day" || lighting === "golden") {
    const isGolden = lighting === "golden";
    const pos: [number, number, number] = isGolden ? [9.2, 10.4, -27] : [10.4, 13.6, -27];
    const discRadius = isGolden ? 1.7 : 1.4;
    const haloSize = isGolden ? 9.4 : 7.6;
    const discColor = isGolden ? "#FFE49E" : "#FFFBE6";
    const haloColor = isGolden ? "#FFB347" : "#FFE082";
    return (
      <group position={pos}>
        {/* Crisp glowing 3D sun disc */}
        <mesh>
          <sphereGeometry args={[discRadius, 24, 18]} />
          <meshBasicMaterial color={discColor} fog={false} />
        </mesh>
        {/* Soft atmospheric solar corona */}
        <sprite scale={[haloSize, haloSize, 1]}>
          <spriteMaterial
            map={getSunHaloTexture()}
            color={haloColor}
            transparent
            opacity={isGolden ? 0.68 : 0.52}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            fog={false}
          />
        </sprite>
      </group>
    );
  }
  if (lighting === "night" || lighting === "noir") {
    return (
      <group>
        {/* Illustrated cratered moon + soft silver-blue halo */}
        <group position={[9.0, 13.0, -27]}>
          <sprite scale={[3.4, 3.4, 1]}>
            <spriteMaterial map={getMoonTexture()} transparent depthWrite={false} fog={false} />
          </sprite>
          <sprite scale={[6.8, 6.8, 1]} position={[0, 0, -0.1]}>
            <spriteMaterial
              map={getSunHaloTexture()}
              color="#CBD5E1"
              transparent
              opacity={0.28}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              fog={false}
            />
          </sprite>
        </group>
        {/* Subtle twinkling starfield */}
        {NIGHT_STARS.map(([sx, sy, sz, sr], i) => {
          const twinkle = 0.5 + 0.45 * Math.sin(frame * 0.08 + i * 1.7);
          return (
            <mesh key={i} position={[sx, sy, sz]}>
              <sphereGeometry args={[sr, 6, 6]} />
              <meshBasicMaterial color="#F8FAFC" transparent opacity={twinkle} fog={false} />
            </mesh>
          );
        })}
      </group>
    );
  }
  return null;
};

const ENV_GROUND: Record<Scene3dSpec["environment"], { color: string; kind: GroundKind }> = {
  city: { color: "#64748B", kind: "asphalt" },
  road: { color: "#475569", kind: "asphalt" },
  courtroom: { color: "#854D27", kind: "wood" },
  office: { color: "#CBD5E1", kind: "tile" },
  lab: { color: "#E2E8F0", kind: "tile" },
  harbor: { color: "#0B6E99", kind: "water" },
  diner: { color: "#991B1B", kind: "tile" },
  "map-ocean": { color: "#0284C7", kind: "water" },
  "historic-town": { color: "#D6B284", kind: "cobble" },
  "data-center": { color: "#1E293B", kind: "tile" },
  stage: { color: "#334155", kind: "asphalt" },
  beach: { color: "#D8B982", kind: "asphalt" },
  palace: { color: "#4D8B55", kind: "cobble" },
  "flooded-street": { color: "#1F3B47", kind: "water" },
  mountain: { color: "#4A7C59", kind: "asphalt" },
  fantasy: { color: "#312E81", kind: "cobble" },
  basilica: { color: "#B8A88E", kind: "cobble" },
  dungeon: { color: "#4A4642", kind: "cobble" },
  riverbank: { color: "#2D4C52", kind: "water" },
  "castle-hall": { color: "#8C7D6B", kind: "cobble" },
  cemetery: { color: "#3A4E38", kind: "asphalt" },
};

/** Helper: box mesh with optional procedural texture and a cartoon ink silhouette + crease lines. */
export const InkBox: React.FC<{
  size: [number, number, number];
  position?: [number, number, number];
  rotation?: [number, number, number];
  color: string;
  map?: THREE.Texture;
  castShadow?: boolean;
}> = ({ size, position = [0, 0, 0], rotation = [0, 0, 0], color, map, castShadow = true }) => (
  <group position={position} rotation={rotation}>
    <Inked>
      <mesh castShadow={castShadow} receiveShadow>
        <boxGeometry args={size} />
        <meshToonMaterial gradientMap={toonGradient(3)} color={map ? "#FFFFFF" : color} map={map} />
      </mesh>
    </Inked>
  </group>
);

/** Offline image-based light (PMREM of three's built-in RoomEnvironment) plus per-mood ACES exposure. */
const MoodEnvironment: React.FC<{ envIntensity: number; exposure: number }> = ({ envIntensity, exposure }) => {
  const { gl, scene } = useThree();
  const envTex = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const tex = pmrem.fromScene(room, 0.04).texture;
    pmrem.dispose();
    return tex;
  }, [gl]);
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = exposure;
  scene.environment = envTex;
  scene.environmentIntensity = envIntensity;
  useEffect(() => () => {
    if (scene.environment === envTex) scene.environment = null;
    envTex.dispose();
  }, [scene, envTex]);
  return null;
};

/** Illustrated 3D tropical coconut palm tree: curved ringed trunk, coconut cluster, and 7 arching fronds with gentle breeze sway. */
const CoconutPalm3D: React.FC<{ position: [number, number, number]; lean?: number; scale?: number; frame: number; phase?: number }> = ({
  position,
  lean = 1,
  scale = 1,
  frame,
  phase = 0,
}) => {
  const sway = Math.sin(frame * 0.045 + phase) * 0.04;
  // 7 curved trunk segments rising to the crown at [lean * 0.72, 4.45, 0]
  const segments = [
    { x: 0.0, y: 0.35, rb: 0.28, rt: 0.22, h: 0.72, rz: -0.06 * lean },
    { x: 0.05 * lean, y: 1.0, rb: 0.22, rt: 0.19, h: 0.72, rz: -0.1 * lean },
    { x: 0.14 * lean, y: 1.66, rb: 0.19, rt: 0.17, h: 0.72, rz: -0.14 * lean },
    { x: 0.26 * lean, y: 2.32, rb: 0.17, rt: 0.15, h: 0.72, rz: -0.17 * lean },
    { x: 0.4 * lean, y: 2.98, rb: 0.15, rt: 0.135, h: 0.72, rz: -0.2 * lean },
    { x: 0.56 * lean, y: 3.64, rb: 0.135, rt: 0.12, h: 0.72, rz: -0.22 * lean },
    { x: 0.72 * lean, y: 4.28, rb: 0.12, rt: 0.11, h: 0.66, rz: -0.18 * lean },
  ];
  const crownX = 0.78 * lean;
  const crownY = 4.62;
  const fronds = [0, 0.9, 1.8, 2.7, 3.6, 4.5, 5.4];

  return (
    <group position={position} scale={[scale, scale, scale]}>
      <Inked thickness={0.025}>
        {/* Flared coastal root mound */}
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.26, 0.42, 0.28, 10]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#6B4226" />
        </mesh>
        {/* Curved ringed trunk */}
        {segments.map((s, idx) => (
          <mesh key={idx} position={[s.x, s.y, 0]} rotation={[0, 0, s.rz]} castShadow receiveShadow>
            <cylinderGeometry args={[s.rt, s.rb, s.h, 10]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={idx % 2 === 0 ? "#8B5A2B" : "#73461E"} />
          </mesh>
        ))}
        {/* Crown + coconuts + 7 multi-segment arching fronds */}
        <group position={[crownX, crownY, 0]} rotation={[0, 0, sway]}>
          {/* Coconut cluster tucked beneath the fronds */}
          {[
            [0.16, -0.2, 0.12],
            [-0.14, -0.22, 0.14],
            [0.02, -0.24, -0.16],
          ].map(([cx, cy, cz], ci) => (
            <mesh key={ci} position={[cx!, cy!, cz!]} scale={[1, 1.15, 1]} castShadow>
              <sphereGeometry args={[0.15, 10, 8]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={ci === 1 ? "#6E3F1D" : "#542E14"} />
            </mesh>
          ))}
          {/* 7 gracefully arching, drooping tropical palm fronds */}
          {fronds.map((a, fi) => {
            const frondColor = fi % 2 === 0 ? "#16803C" : "#22A04E";
            const tipColor = fi % 2 === 0 ? "#22A04E" : "#34B864";
            return (
              <group key={fi} rotation={[0, a, 0]}>
                {/* Inner rising frond segment */}
                <mesh position={[0.48, 0.22, 0]} rotation={[0, 0, 0.34]} castShadow>
                  <boxGeometry args={[0.96, 0.08, 0.38]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={frondColor} />
                </mesh>
                {/* Mid arching frond segment */}
                <mesh position={[1.28, 0.16, 0]} rotation={[0, 0, -0.32]} castShadow>
                  <boxGeometry args={[0.92, 0.07, 0.44]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={frondColor} />
                </mesh>
                {/* Outer drooping pointed frond tip */}
                <mesh position={[1.92, -0.34, 0]} rotation={[0, 0, -1.02]} scale={[1, 1, 0.36]} castShadow>
                  <coneGeometry args={[0.24, 0.92, 6]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={tipColor} />
                </mesh>
              </group>
            );
          })}
        </group>
      </Inked>
    </group>
  );
};

/** Layered illustrated 3D alpine pine tree for mountain foothills. */
const PineTree3D: React.FC<{ position: [number, number, number]; scale?: number }> = ({ position, scale = 1 }) => (
  <group position={position} scale={[scale, scale, scale]}>
    <Inked thickness={0.025}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.14, 0.9, 8]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color="#6B4226" />
      </mesh>
      <mesh position={[0, 1.35, 0]} castShadow>
        <coneGeometry args={[0.82, 1.45, 7]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color="#14532D" />
      </mesh>
      <mesh position={[0, 2.05, 0]} castShadow>
        <coneGeometry args={[0.66, 1.25, 7]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color="#166534" />
      </mesh>
      <mesh position={[0, 2.68, 0]} castShadow>
        <coneGeometry args={[0.46, 1.0, 7]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color="#1E824C" />
      </mesh>
    </Inked>
  </group>
);

/** Illustrated 3D mountain range: distant atmospheric ridge, sculpted snow-capped hero peaks, rolling foothills & pine clusters. */
const MountainRange3D: React.FC = () => (
  <group>
    {/* 1. Far misty atmospheric ridge for horizon depth */}
    <group position={[0, 0, -24]}>
      {[
        [-14, 9.5, -2, "#64748B"],
        [-6.5, 11.2, -3, "#6E8199"],
        [2.5, 10.6, -2.5, "#64748B"],
        [10.5, 11.8, -3, "#6E8199"],
        [16.5, 8.8, -1.5, "#64748B"],
      ].map(([mx, mh, mz, col], i) => (
        <group key={i} position={[mx as number, 0, mz as number]}>
          <mesh position={[0, (mh as number) / 2, 0]} rotation={[0, i * 0.6, 0]}>
            <coneGeometry args={[(mh as number) * 0.68, mh as number, 6]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={col as string} />
          </mesh>
          <mesh position={[0, (mh as number) * 0.84, 0]} rotation={[0, i * 0.6, 0]}>
            <coneGeometry args={[(mh as number) * 0.22, (mh as number) * 0.32, 6]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#E2E8F0" />
          </mesh>
        </group>
      ))}
    </group>

    {/* 2. Hero sculpted snow-capped alpine peaks with craggy flanking shoulders */}
    <group position={[0, 0, -15]}>
      {[
        { x: -7.8, h: 9.2, z: -1.6, base: "#475569", ridge: "#5B6B82", rot: 0.35 },
        { x: 0.2, h: 12.6, z: -3.2, base: "#3E4C63", ridge: "#54657E", rot: 0.15 },
        { x: 8.2, h: 9.8, z: -1.8, base: "#475569", ridge: "#5B6B82", rot: -0.4 },
      ].map((m, i) => (
        <group key={i} position={[m.x, 0, m.z]}>
          <Inked thickness={0.055}>
            {/* Primary summit peak */}
            <mesh position={[0, m.h / 2, 0]} rotation={[0, m.rot, 0]} castShadow receiveShadow>
              <coneGeometry args={[m.h * 0.56, m.h, 6]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={m.base} />
            </mesh>
            {/* Left & right craggy shoulder ridges so silhouette is organic, never a plain cone */}
            <mesh position={[-m.h * 0.28, m.h * 0.31, 0.7]} rotation={[0, m.rot + 0.7, 0.12]} castShadow>
              <coneGeometry args={[m.h * 0.34, m.h * 0.64, 5]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={m.ridge} />
            </mesh>
            <mesh position={[m.h * 0.26, m.h * 0.27, 0.9]} rotation={[0, m.rot - 0.8, -0.14]} castShadow>
              <coneGeometry args={[m.h * 0.32, m.h * 0.56, 5]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={m.base} />
            </mesh>
            {/* Sculpted snowcap + secondary snow drift */}
            <mesh position={[0, m.h * 0.82, 0]} rotation={[0, m.rot, 0]}>
              <coneGeometry args={[m.h * 0.22, m.h * 0.38, 6]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#F8FAFC" />
            </mesh>
            <mesh position={[-m.h * 0.12, m.h * 0.68, 0.45]} rotation={[0, m.rot + 0.5, 0.16]}>
              <coneGeometry args={[m.h * 0.11, m.h * 0.2, 5]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#DBEAFE" />
            </mesh>
          </Inked>
        </group>
      ))}
    </group>

    {/* 3. Rolling emerald foothills anchoring the mountain range to the valley */}
    <group position={[0, -0.8, -11]}>
      {[
        [-8.5, 0, 0, 5.2, 2.6, "#2F6642"],
        [-2.2, 0, -0.8, 5.8, 2.2, "#3E7B52"],
        [4.2, 0, -0.4, 5.4, 2.5, "#2F6642"],
        [9.6, 0, 0.2, 4.8, 2.3, "#3E7B52"],
      ].map(([hx, hy, hz, rx, ry, col], i) => (
        <mesh key={i} position={[hx as number, hy as number, hz as number]} scale={[rx as number, ry as number, 2.8]} receiveShadow>
          <sphereGeometry args={[1, 16, 12]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={col as string} />
        </mesh>
      ))}
    </group>

    {/* 4. Evergreen pine clusters & rocky boulders framing left/right valley edges */}
    {[
      [-6.4, 0, -7.8, 1.18],
      [-5.1, 0, -6.2, 0.92],
      [-7.6, 0, -9.2, 1.32],
      [-3.8, 0, -8.8, 0.85],
      [4.2, 0, -8.6, 0.9],
      [5.4, 0, -6.4, 1.05],
      [6.8, 0, -8.0, 1.24],
      [7.9, 0, -9.5, 1.12],
    ].map(([tx, ty, tz, sc], i) => (
      <PineTree3D key={i} position={[tx!, ty!, tz!]} scale={sc!} />
    ))}

    {/* Foreground alpine boulders on outer edges (keeps center stage clear) */}
    <Inked thickness={0.03}>
      <mesh position={[-4.6, 0.32, -2.4]} scale={[1.1, 0.65, 0.85]} rotation={[0.1, 0.5, 0]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.62, 0]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color="#64748B" />
      </mesh>
      <mesh position={[4.8, 0.28, -2.8]} scale={[1.0, 0.58, 0.9]} rotation={[-0.1, -0.4, 0.1]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.56, 0]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color="#5B6B82" />
      </mesh>
    </Inked>
  </group>
);

export const Environment3D: React.FC<{
  environment: Scene3dSpec["environment"];
  lighting: Scene3dSpec["lighting"];
  era?: Scene3dSpec["era"];
  accentColor?: string;
  frame: number;
}> = ({ environment, lighting, era, accentColor, frame }) => {
  const mood = moodFor(lighting);
  const groundSpec = ENV_GROUND[environment];
  const cloudDrift = (frame * 0.012) % 18;
  const isPreModern = era === "ancient" || era === "medieval" || era === "renaissance";

  const skyTex = useMemo(
    () => getSkyGradientTexture(mood.skyZenith, mood.skyHorizon, groundSpec.color),
    [mood.skyZenith, mood.skyHorizon, groundSpec.color],
  );
  // Stage sits on a floor in the mood's fog colour instead of a dark void.
  const groundKind: GroundKind = environment === "stage" ? "tile" : groundSpec.kind;
  const groundColor = environment === "stage" ? mood.fog : groundSpec.color;
  const ground = useMemo(
    () => getGroundTextures(groundKind, groundColor, [96, 96]),
    [groundKind, groundColor],
  );
  const pierWood = useMemo(() => getGroundTextures("wood", "#9C7A54", [26, 8.8]), []);
  const bumpScale = groundKind === "wood" || groundKind === "cobble" ? 0.6 : 0.25;
  const cityFacadeA = useMemo(() => getFacadeTexture("#475569", mood.litWindows), [mood.litWindows]);
  const cityFacadeB = useMemo(() => getFacadeTexture("#334155", mood.litWindows), [mood.litWindows]);
  const townFacade = useMemo(() => getFacadeTexture("#D99B66", mood.litWindows, "#FEF08A"), [mood.litWindows]);
  const wallTex = useMemo(() => {
    const wallBase = environment === "courtroom" ? "#8A4319" : environment === "diner" ? "#FEF3C7" : environment === "lab" ? "#F1F5F9" : "#E2E8F0";
    const trim = environment === "courtroom" ? "#5C2A0E" : environment === "diner" ? "#DC2626" : accentColor ?? "#3B82F6";
    return getWallPanelTexture(wallBase, trim);
  }, [environment, accentColor]);

  const isOutdoor =
    environment === "city" || environment === "road" || environment === "harbor" ||
    environment === "riverbank" || environment === "cemetery" || environment === "historic-town" || environment === "map-ocean" ||
    environment === "beach" || environment === "palace" ||
    environment === "flooded-street" || environment === "mountain" || environment === "fantasy";

  return (
    <>
      <MoodEnvironment envIntensity={mood.envIntensity} exposure={mood.exposure} />
      <color attach="background" args={[mood.skyHorizon]} />
      <fog attach="fog" args={[mood.fog, 16, 46]} />

      {/* Smooth illustrated sky gradient dome */}
      <mesh scale={[-1, 1, 1]}>
        <sphereGeometry args={[55, 24, 16]} />
        <meshBasicMaterial map={skyTex} side={THREE.BackSide} depthWrite={false} fog={false} />
      </mesh>

      <hemisphereLight args={[mood.ambient, groundSpec.color, mood.ambientIntensity]} />
      <directionalLight
        position={mood.keyPos}
        intensity={mood.keyIntensity}
        color={mood.key}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-near={1}
        shadow-camera-far={48}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
      />
      <directionalLight position={[-10, 8, 4]} intensity={mood.fillIntensity} color={mood.fill} />
      <directionalLight position={[0, 7.5, -12]} intensity={mood.rimIntensity} color={mood.rim} />
      {accentColor && <pointLight position={[0, 5.5, 4]} intensity={0.85} distance={18} color={accentColor} />}

      {/* Ground plane or animated 3D rolling waves for water environments */}
      {groundSpec.kind === "water" ? (
        <Water3D
          baseY={environment === "harbor" || environment === "riverbank" ? -0.55 : environment === "flooded-street" ? 0.02 : 0}
          shallowColor={environment === "flooded-street" ? "#264653" : environment === "riverbank" ? "#3A5F5E" : environment === "harbor" ? "#1E88A8" : "#0EA5E9"}
          deepColor={environment === "flooded-street" ? "#172A33" : environment === "riverbank" ? "#1D3236" : lighting === "noir" || lighting === "night" ? "#0B2942" : "#035388"}
          frame={frame}
          amp={environment === "flooded-street" ? 0.035 : environment === "riverbank" ? 0.05 : 0.09}
          foamZ={environment === "harbor" || environment === "riverbank" ? -1.78 : undefined}
        />
      ) : (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, environment === "stage" ? -0.45 : 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[96, 96]} />
          <meshToonMaterial gradientMap={toonGradient(3)} map={ground.map} bumpMap={ground.bumpMap ?? undefined} bumpScale={bumpScale} />
        </mesh>
      )}

      {/* Illustrated 3D sun (day/golden) or cratered moon + stars (night/noir) */}
      {isOutdoor && <CelestialSky lighting={lighting} frame={frame} />}

      {/* Soft stylized illustrated clouds for outdoor sets */}
      {isOutdoor && (
        <group position={[-9 + cloudDrift, 10.2, -18]}>
          {[-7, 1.5, 9.5].map((cx, i) => (
            <group key={i} position={[cx, (i % 2) * 0.8, -i * 2]} scale={[1.25, 0.58, 0.7]}>
              <Inked thickness={0.05} creases={false}>
              <mesh><sphereGeometry args={[1.2, 12, 10]} /><meshBasicMaterial color={mood.cloudTint} transparent opacity={0.82} /></mesh>
              <mesh position={[1.15, -0.18, 0]}><sphereGeometry args={[0.92, 12, 10]} /><meshBasicMaterial color={mood.cloudTint} transparent opacity={0.78} /></mesh>
              <mesh position={[-1.08, -0.22, 0]}><sphereGeometry args={[0.88, 12, 10]} /><meshBasicMaterial color={mood.cloudTint} transparent opacity={0.78} /></mesh>
              </Inked>
            </group>
          ))}
        </group>
      )}

      {/* Environment backdrop architecture with procedural window/panel textures, crowns & spires */}
      {environment === "city" && (
        <group position={[0, 0, -11]}>
          {[-7.5, -4.5, -1.6, 1.8, 4.8, 7.6].map((x, i) => {
            const h = 5.2 + ((i * 2.3) % 5.8);
            const zOff = -(i % 3) * 1.6;
            const col = i % 2 ? "#475569" : "#334155";
            return (
              <group key={i} position={[x, 0, zOff]}>
                <InkBox
                  size={[2.3, h, 2.3]}
                  position={[0, h / 2, 0]}
                  color={col}
                  map={i % 2 ? cityFacadeA : cityFacadeB}
                />
                <InkBox size={[2.46, 0.22, 2.46]} position={[0, h + 0.11, 0]} color="#1E293B" />
                <InkBox size={[1.5, 0.65, 1.5]} position={[0, h + 0.54, 0]} color={col} />
                {i % 2 === 0 && (
                  <Inked>
                    <mesh position={[0, h + 1.4, 0]}>
                      <cylinderGeometry args={[0.03, 0.08, 1.1, 8]} />
                      <meshToonMaterial gradientMap={toonGradient(3)} color="#94A3B8" />
                    </mesh>
                  </Inked>
                )}
              </group>
            );
          })}
        </group>
      )}

      {environment === "historic-town" && (
        <group position={[0, 0, -10]}>
          {isPreModern ? (
            /* Pre-modern stone & stucco low-rise dwellings with Romanesque arches — never modern apartment grids */
            [-6.6, -3.5, -0.4, 2.8, 5.8].map((x, i) => {
              const h = 2.6 + (i % 3) * 0.65;
              const c = ["#BFA98B", "#B39B7D", "#A68E72", "#C4B094", "#AE9678"][i]!;
              return (
                <group key={i} position={[x, 0, -(i % 2) * 1.2]}>
                  <InkBox size={[2.5, h, 2.1]} position={[0, h / 2, 0]} color={c} />
                  {/* Small arched wooden doorway & single shuttered medieval window */}
                  <InkBox size={[0.62, 1.15, 0.08]} position={[0, 0.58, 1.07]} color="#4A372B" castShadow={false} />
                  <InkBox size={[0.42, 0.52, 0.08]} position={[0, h - 0.85, 1.07]} color={lighting === "night" || lighting === "noir" ? "#D99B38" : "#3E3228"} castShadow={false} />
                  <Inked>
                    <mesh position={[0, h + 0.55, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                      <coneGeometry args={[2.0, 1.15, 4]} />
                      <meshToonMaterial gradientMap={toonGradient(3)} color="#8C3B24" />
                    </mesh>
                  </Inked>
                </group>
              );
            })
          ) : (
            [-6.5, -3.6, -0.8, 2.4, 5.4].map((x, i) => {
              const h = 3.4 + (i % 3) * 1.1;
              const c = ["#E6B88A", "#D99B66", "#C87D55", "#E8C39E", "#D4966A"][i]!;
              return (
                <group key={i} position={[x, 0, -(i % 2) * 1.4]}>
                  <InkBox size={[2.4, h, 2.2]} position={[0, h / 2, 0]} color={c} map={townFacade} />
                  <Inked>
                    <mesh position={[0, h + 0.55, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                      <coneGeometry args={[1.95, 1.2, 4]} />
                      <meshToonMaterial gradientMap={toonGradient(3)} color="#9A3412" />
                    </mesh>
                  </Inked>
                </group>
              );
            })
          )}
        </group>
      )}

      {/* Historical Churchyard Cemetery / Burial Ground: stone perimeter wall, weathered headstones, crosses, cypress trees & stone chapel */}
      {environment === "cemetery" && (
        <group>
          {/* Low weathered stone churchyard perimeter wall */}
          <InkBox size={[28, 1.65, 0.65]} position={[0, 0.825, -8.8]} color="#6E665B" castShadow={false} />
          <InkBox size={[28.4, 0.22, 0.82]} position={[0, 1.72, -8.8]} color="#8A8073" castShadow={false} />
          {/* Distant medieval stone chapel silhouette behind the wall */}
          <group position={[-4.5, 0, -13.5]}>
            <InkBox size={[4.6, 3.8, 3.2]} position={[0, 1.9, 0]} color="#5C554B" castShadow={false} />
            <InkBox size={[1.6, 6.2, 1.6]} position={[2.2, 3.1, 0]} color="#6B6257" castShadow={false} />
            <mesh position={[2.2, 6.85, 0]} rotation={[0, Math.PI / 4, 0]}>
              <coneGeometry args={[1.25, 1.35, 4]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#4A372B" />
            </mesh>
          </group>
          {/* Tall dark Mediterranean cypress trees flanking the churchyard */}
          {([-7.2, -2.4, 3.8, 7.6] as const).map((tx, i) => (
            <group key={i} position={[tx, 0, -9.8 - (i % 2) * 1.4]}>
              <mesh position={[0, 0.6, 0]}>
                <cylinderGeometry args={[0.16, 0.22, 1.2, 8]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color="#3D2B1F" />
              </mesh>
              <mesh position={[0, 3.1, 0]} castShadow>
                <coneGeometry args={[0.85, 4.6, 10]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color={lighting === "night" || lighting === "noir" ? "#1F3329" : "#2D4F3E"} />
              </mesh>
            </group>
          ))}
          {/* Weathered stone gravestones & medieval crosses */}
          {([-5.6, -3.2, -0.8, 1.8, 4.8] as const).map((gx, i) => {
            const gz = -5.4 - (i % 3) * 1.1;
            const tilt = (i % 2 === 0 ? 1 : -1) * 0.06;
            return (
              <group key={i} position={[gx, 0, gz]} rotation={[0, 0, tilt]}>
                <InkBox size={[0.82, 1.25 + (i % 2) * 0.28, 0.24]} position={[0, 0.65, 0]} color="#8C8377" />
                {i % 2 === 1 && (
                  <>
                    <InkBox size={[0.18, 0.95, 0.16]} position={[0, 1.55, 0]} color="#7D7469" />
                    <InkBox size={[0.58, 0.16, 0.16]} position={[0, 1.72, 0]} color="#7D7469" />
                  </>
                )}
              </group>
            );
          })}
        </group>
      )}

      {environment === "data-center" && (
        <group position={[0, 0, -9]}>
          {[-6, -3.5, -1, 1.5, 4, 6.5].map((x, i) => (
            <group key={i} position={[x, 0, -1]}>
              <InkBox size={[1.7, 5.4, 1.5]} position={[0, 2.7, 0]} color="#1E293B" />
              <mesh position={[0, 3.8, 0.78]}>
                <boxGeometry args={[1.2, 0.16, 0.05]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color={accentColor ?? "#76B900"} emissive={accentColor ?? "#76B900"} emissiveIntensity={0.8} />
              </mesh>
              <mesh position={[0, 2.6, 0.78]}>
                <boxGeometry args={[1.2, 0.16, 0.05]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color="#38BDF8" emissive="#38BDF8" emissiveIntensity={0.7} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {(environment === "office" || environment === "lab" || environment === "diner") && (
        <group position={[0, 0, -8.5]}>
          <InkBox
            size={[22, 8.5, 0.6]}
            position={[0, 4.25, 0]}
            color="#E2E8F0"
            map={wallTex}
            castShadow={false}
          />
        </group>
      )}

      {environment === "map-ocean" && (
        <group position={[0, 0.05, -3]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[3.4, 3.6, 48]} />
            <meshBasicMaterial color="#E0F2FE" transparent opacity={0.45} />
          </mesh>
        </group>
      )}

      {environment === "stage" && (
        <group>
          <Inked creases={false}>
            <mesh position={[0, -0.225, 0]} receiveShadow>
              <cylinderGeometry args={[5.4, 5.8, 0.45, 32]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={accentColor ?? "#475569"} />
            </mesh>
          </Inked>
          <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <ringGeometry args={[5.15, 5.4, 32]} />
            <meshBasicMaterial color="#F4B942" />
          </mesh>
          {/* Neoclassical Civic Hall colonnade backdrop so stage scenes never float in a blank void */}
          <group position={[0, 0, -7.8]}>
            <InkBox size={[18, 6.2, 0.8]} position={[0, 3.1, -0.4]} color="#E6D8C0" castShadow={false} />
            <InkBox size={[18.8, 0.65, 1.4]} position={[0, 6.4, 0]} color="#D4C2A3" castShadow={false} />
            {[-6.4, -3.8, -1.2, 1.2, 3.8, 6.4].map((cx, i) => (
              <mesh key={i} position={[cx, 3.1, 0.25]} castShadow receiveShadow>
                <cylinderGeometry args={[0.32, 0.36, 6.0, 14]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color="#F7F4EC" />
              </mesh>
            ))}
          </group>
        </group>
      )}

      {environment === "road" && (
        <group>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
            <planeGeometry args={[6.4, 80]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#1E293B" />
          </mesh>
          {[-24, -18, -12, -6, 0, 6, 12, 18].map(z => (
            <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, z]}>
              <planeGeometry args={[0.24, 2.6]} />
              <meshBasicMaterial color="#FACC15" />
            </mesh>
          ))}
        </group>
      )}

      {environment === "courtroom" && (
        <group position={[0, 0, -8.5]}>
          <InkBox size={[22, 9, 0.6]} position={[0, 4.5, 0]} color="#92400E" map={wallTex} castShadow={false} />
          <InkBox size={[7.2, 2.6, 2.2]} position={[0, 1.3, 2.4]} color="#78350F" />
          <InkBox size={[7.6, 0.25, 2.5]} position={[0, 2.68, 2.4]} color="#B45309" />
        </group>
      )}

      {environment === "harbor" && (
        <group>
          {/* Pier deck top flush at y = 0.0; weathered timber/stone in pre-modern eras */}
          <InkBox
            size={[26, 0.55, 8.8]}
            position={[0, -0.275, 2.8]}
            color={isPreModern ? "#786652" : lighting === "noir" || lighting === "night" ? "#4B3B2B" : "#9C7A54"}
            map={isPreModern || lighting === "noir" || lighting === "night" ? undefined : pierWood.map}
            castShadow={false}
          />
          <InkBox size={[26, 0.14, 0.28]} position={[0, 0.05, -1.55]} color={isPreModern ? "#5C4D3E" : "#475569"} castShadow={false} />
          {/* Distant waterfront shoreline/seawall across the bay so skyline towers sit on land, never floating in ocean */}
          <InkBox size={[44, 0.9, 9.0]} position={[0, -0.45, -13.5]} color={isPreModern ? "#6B5E4E" : lighting === "noir" || lighting === "night" ? "#283544" : "#64748B"} castShadow={false} />
          {[-7, -3.5, 0, 3.5, 7].map((x, i) => (
            <InkBox key={i} size={[0.38, 0.72, 0.38]} position={[x, 0.36, -1.45]} color={isPreModern ? "#6B4E34" : "#334155"} />
          ))}
        </group>
      )}

      {/* Historical / Natural Riverbank (e.g. Tiber River in 897 Rome): stone embankment + low stone parapet + distant Romanesque arches */}
      {environment === "riverbank" && (
        <group>
          {/* Weathered travertine stone embankment flush at y = 0.0 */}
          <InkBox
            size={[28, 0.65, 8.8]}
            position={[0, -0.325, 2.8]}
            color={lighting === "noir" || lighting === "night" ? "#635A4E" : "#9A8B76"}
            castShadow={false}
          />
          {/* Low stone coping edge along the water */}
          <InkBox size={[28, 0.22, 0.45]} position={[0, 0.11, -1.55]} color="#7D6F5D" castShadow={false} />
          {/* Stone mooring posts */}
          {[-6.5, -2.5, 2.5, 6.5].map((x, i) => (
            <InkBox key={i} size={[0.42, 0.78, 0.42]} position={[x, 0.39, -1.5]} color="#6E6151" />
          ))}
          {/* Distant opposite riverbank and low Roman/medieval brick ruins */}
          <InkBox size={[44, 1.0, 9.0]} position={[0, -0.4, -14.5]} color={lighting === "noir" || lighting === "night" ? "#3A3734" : "#7B6E5C"} castShadow={false} />
          {[-6.0, -2.0, 2.0, 6.0].map((x, i) => (
            <InkBox key={i} size={[2.2, 2.4 + (i % 2) * 0.9, 1.8]} position={[x, 1.2 + (i % 2) * 0.45, -13.2]} color={lighting === "noir" || lighting === "night" ? "#4A433C" : "#B59C7E"} castShadow={false} />
          ))}
        </group>
      )}

      {/* Early-Medieval / Romanesque Basilica Interior (e.g. Lateran / St. Peter's 897 CE) */}
      {environment === "basilica" && (
        <group position={[0, 0, -8.5]}>
          {/* Travertine stone back wall */}
          <InkBox size={[24, 10, 0.7]} position={[0, 5, 0]} color="#9E8F79" castShadow={false} />
          {/* Stone dado / lower wainscot band */}
          <InkBox size={[24, 1.6, 0.85]} position={[0, 0.8, 0.08]} color="#7A6C59" castShadow={false} />
          {/* Gold/ochre Byzantine cornice */}
          <InkBox size={[24, 0.35, 0.95]} position={[0, 7.6, 0.15]} color={accentColor ?? "#C99A3B"} castShadow={false} />
          {/* Classical/Romanesque stone colonnade + recessed lancet arches */}
          {[-7.5, -4.5, -1.5, 1.5, 4.5, 7.5].map((cx, i) => (
            <group key={i} position={[cx, 0, 0.55]}>
              <InkBox size={[0.92, 0.45, 0.92]} position={[0, 0.225, 0]} color="#8C7E6A" />
              <mesh position={[0, 3.9, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.32, 0.38, 7.0, 12]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color="#C7B69B" />
              </mesh>
              <InkBox size={[0.96, 0.42, 0.96]} position={[0, 7.4, 0]} color="#A89880" />
            </group>
          ))}
          {/* High recessed lancet windows between columns */}
          {[-6.0, -3.0, 0, 3.0, 6.0].map((wx, i) => (
            <group key={i} position={[wx, 4.8, 0.38]}>
              <InkBox size={[1.15, 2.8, 0.14]} position={[0, 0, 0]} color="#4A3E32" castShadow={false} />
              <mesh position={[0, 0, 0.09]}>
                <planeGeometry args={[0.85, 2.4]} />
                <meshBasicMaterial color={lighting === "night" || lighting === "noir" ? "#1E293B" : lighting === "golden" ? "#F5D08A" : "#334155"} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* Medieval Stone Dungeon / Prison Cell: rough-hewn ashlar masonry, stone vault arches, iron-studded oak gate, wall torches, narrow stone grate */}
      {environment === "dungeon" && (
        <group position={[0, 0, -8.5]}>
          {/* Dark rough-hewn stone wall */}
          <InkBox size={[22, 9.5, 0.8]} position={[0, 4.75, 0]} color="#423D37" castShadow={false} />
          {/* Raised irregular ashlar stone masonry blocks across the back wall */}
          {[
            [-6.4, 2.1, 2.2, 0.95], [-3.1, 3.3, 2.4, 1.0], [1.4, 1.9, 2.3, 0.95], [5.2, 2.8, 2.5, 1.0],
            [-4.8, 5.4, 2.1, 0.9], [3.6, 5.2, 2.2, 0.95], [0.2, 3.6, 2.0, 0.9], [-1.8, 1.4, 2.1, 0.9],
          ].map(([bx, by, bw, bh], i) => (
            <InkBox key={i} size={[bw!, bh!, 0.14]} position={[bx!, by!, 0.42]} color={i % 2 === 0 ? "#4D4740" : "#38342F"} castShadow={false} />
          ))}
          {/* Heavy medieval stone vault piers & upper stone arch lintel */}
          {[-7.2, -3.2, 3.2, 7.2].map((px, i) => (
            <InkBox key={i} size={[1.15, 9.2, 1.25]} position={[px, 4.6, 0.45]} color="#35312C" castShadow={false} />
          ))}
          <InkBox size={[22, 1.05, 1.35]} position={[0, 8.4, 0.5]} color="#2F2B27" castShadow={false} />
          {/* Deeply recessed narrow medieval stone dungeon slit window (high up) */}
          <group position={[0, 6.1, 0.46]}>
            <InkBox size={[1.55, 1.95, 0.24]} position={[0, 0, 0]} color="#262320" castShadow={false} />
            <mesh position={[0, 0, 0.13]}>
              <planeGeometry args={[1.05, 1.45]} />
              <meshBasicMaterial color={lighting === "day" || lighting === "golden" ? "#7C8B9E" : "#182232"} />
            </mesh>
            {[-0.26, 0.26].map((bx, i) => (
              <InkBox key={i} size={[0.09, 1.5, 0.12]} position={[bx, 0, 0.17]} color="#1A1816" castShadow={false} />
            ))}
            <InkBox size={[1.1, 0.09, 0.12]} position={[0, 0, 0.17]} color="#1A1816" castShadow={false} />
          </group>
          {/* Heavy iron-banded medieval oak dungeon door recessed on left */}
          <group position={[-5.2, 0, 0.46]}>
            <InkBox size={[2.35, 3.85, 0.22]} position={[0, 1.92, 0]} color="#2E2A26" castShadow={false} />
            <InkBox size={[1.95, 3.55, 0.16]} position={[0, 1.78, 0.08]} color="#3D2B1F" castShadow={false} />
            {[0.8, 1.8, 2.8].map((hy, i) => (
              <InkBox key={i} size={[1.98, 0.14, 0.18]} position={[0, hy, 0.12]} color="#1F1D1B" castShadow={false} />
            ))}
            {/* Iron door ring */}
            <InkBox size={[0.24, 0.24, 0.12]} position={[0.58, 1.65, 0.2]} color="#2B2927" castShadow={false} />
          </group>
          {/* Mounted medieval wrought-iron wall torches with flickering flames */}
          {([-3.2, 3.2] as const).map((tx, i) => {
            const flicker = 1 + Math.sin(frame * 0.3 + i * 2.1) * 0.1;
            return (
              <group key={i} position={[tx, 4.1, 1.15]}>
                <InkBox size={[0.14, 0.65, 0.14]} position={[0, 0, 0]} color="#2A2623" castShadow={false} />
                <mesh position={[0, 0.45, 0]} scale={[flicker, flicker * 1.35, flicker]}>
                  <sphereGeometry args={[0.14, 8, 8]} />
                  <meshBasicMaterial color="#FF9E3D" />
                </mesh>
              </group>
            );
          })}
        </group>
      )}

      {/* Medieval Castle / Imperial Council Hall */}
      {environment === "castle-hall" && (
        <group position={[0, 0, -8.5]}>
          <InkBox size={[24, 9.5, 0.7]} position={[0, 4.75, 0]} color="#7D7265" castShadow={false} />
          <InkBox size={[24, 0.4, 1.0]} position={[0, 7.8, 0.15]} color="#5C5248" castShadow={false} />
          {/* Hanging crimson/gold medieval tapestries */}
          {[-5.2, 0, 5.2].map((tx, i) => (
            <group key={i} position={[tx, 4.6, 0.42]}>
              <InkBox size={[1.9, 4.2, 0.08]} position={[0, 0, 0]} color={i === 1 ? "#8F2424" : "#6E1E24"} castShadow={false} />
              <InkBox size={[1.4, 0.25, 0.1]} position={[0, -1.7, 0.03]} color={accentColor ?? "#E6B84C"} castShadow={false} />
              <InkBox size={[2.2, 0.16, 0.16]} position={[0, 2.15, 0.05]} color="#4A372B" castShadow={false} />
            </group>
          ))}
          {[-8.0, -2.6, 2.6, 8.0].map((cx, i) => (
            <InkBox key={i} size={[0.85, 8.2, 0.95]} position={[cx, 4.1, 0.45]} color="#948777" castShadow={false} />
          ))}
        </group>
      )}

      {/* Natural Coastal Beach (e.g. 1951 Punggol Beach): sandy shore + rolling ocean + leaning palm trees */}
      {environment === "beach" && (
        <group>
          <group position={[0, 0, -24]}>
            <Water3D
              baseY={-0.08}
              shallowColor="#1E88A8"
              deepColor={lighting === "noir" || lighting === "night" ? "#0B2942" : "#035388"}
              frame={frame}
              amp={0.08}
              foamZ={22.2}
              foamWidth={38}
            />
          </group>
          {/* Coastal tropical coconut palm trees framing the sandy shoreline */}
          <CoconutPalm3D position={[-5.2, 0, -2.4]} lean={1} scale={1.08} frame={frame} phase={0} />
          <CoconutPalm3D position={[5.4, 0, -2.6]} lean={-1} scale={1.02} frame={frame} phase={2.1} />
        </group>
      )}

      {/* Historical / Civic Palace: white neoclassical facade for modern/vintage, weathered limestone for pre-modern eras */}
      {environment === "palace" && (
        <group>
          {/* Central stone ceremonial walkway */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 2]} receiveShadow>
            <planeGeometry args={[5.2, 24]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={isPreModern ? "#BFA98B" : "#E2D9C8"} />
          </mesh>
          {/* Grand palace facade */}
          <group position={[0, 0, -9.2]}>
            <InkBox size={[14.0, 5.4, 3.0]} position={[0, 2.7, 0]} color={isPreModern ? "#C7B69B" : "#F7F4EC"} map={townFacade} />
            <InkBox size={[14.8, 0.55, 3.4]} position={[0, 5.6, 0]} color={isPreModern ? "#A89578" : "#E2D9C8"} />
            <mesh position={[0, 6.75, 0.6]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <coneGeometry args={[4.4, 1.8, 4]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={isPreModern ? "#9A3412" : "#D4C2A3"} />
            </mesh>
            {[-4.8, -2.8, -1.0, 1.0, 2.8, 4.8].map((cx, i) => (
              <mesh key={i} position={[cx, 2.7, 1.75]} castShadow>
                <cylinderGeometry args={[0.24, 0.28, 5.2, 12]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color={isPreModern ? "#D8C9B0" : "#F8FAFC"} />
              </mesh>
            ))}
          </group>
        </group>
      )}

      {/* Flooded Residential Street: full-bleed floodwater + neighborhood houses + falling rain streaks */}
      {environment === "flooded-street" && (
        <group>
          <group position={[0, 0, -9.5]}>
            {[-6.8, -3.6, 3.6, 6.8].map((x, i) => {
              const h = 2.6 + (i % 2) * 0.5;
              const wallCol = ["#CBD5E1", "#D6C7B2", "#B8C4CC", "#D8C3A5"][i]!;
              const roofCol = i % 2 === 0 ? "#9A3412" : "#7F1D1D";
              return (
                <group key={i} position={[x, 0, -(i % 2) * 0.8]}>
                  <InkBox size={[2.7, h, 2.3]} position={[0, h / 2, 0]} color={wallCol} map={townFacade} />
                  <Inked>
                    <mesh position={[0, h + 0.65, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                      <coneGeometry args={[2.25, 1.35, 4]} />
                      <meshToonMaterial gradientMap={toonGradient(3)} color={roofCol} />
                    </mesh>
                  </Inked>
                </group>
              );
            })}
          </group>
          {/* Gravity-driven angled rain streaks */}
          <group>
            {Array.from({ length: 18 }, (_, i) => {
              const rx = ((i * 1.73) % 10) - 5;
              const rz = ((i * 2.1) % 8) - 3;
              const ry = 7.5 - (((frame * 0.28 + i * 1.1) % 7.5));
              return (
                <mesh key={i} position={[rx, ry, rz]} rotation={[0, 0, 0.14]}>
                  <boxGeometry args={[0.025, 0.65, 0.025]} />
                  <meshBasicMaterial color="#BAE6FD" transparent opacity={0.45} />
                </mesh>
              );
            })}
          </group>
        </group>
      )}

      {/* Natural Mountain Landscape */}
      {environment === "mountain" && <MountainRange3D />}

      {/* Stylized Fantasy World: floating crystal islands */}
      {environment === "fantasy" && (
        <group position={[0, 0, -10]}>
          {[[-5.2, 4.2, "#38BDF8"], [0, 5.4, "#F4B942"], [5.2, 3.8, "#A855F7"]].map(([fx, fy, col], i) => (
            <group key={i} position={[fx as number, (fy as number) + Math.sin(frame * 0.05 + i) * 0.25, -2]}>
              <mesh>
                <octahedronGeometry args={[1.15, 0]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color={col as string} emissive={col as string} emissiveIntensity={0.45} />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </>
  );
};
