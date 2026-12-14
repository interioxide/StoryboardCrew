import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import type { Scene3dSpec } from "../../src/script/scriptJson.js";
import {
  getFacadeTexture,
  getGroundTextures,
  getSkyGradientTexture,
  getWallPanelTexture,
  type GroundKind,
} from "./textures";
import { blendLightMood, moodFor, shadowFrustumFor, type LightMood } from "../lib/lighting";
import { WATER_LAYOUT_METRICS } from "../lib/worldPlacement";
import { aerialCommunityLayout, ROAD_HORIZON_SPAN, type AerialBuilding } from "../lib/aerialLayout";
import { Inked } from "./Inked";
import { useRenderStyle } from "./RenderStyleContext";
import { SurfaceMaterial } from "./materials";
import { SedanCar3D } from "./Vehicles3D";
import { Water3D } from "./Water3D";
import { getFluidDomeTexture, getTissueTexture } from "./bioMaterials";
import { getSpaceDomeTexture } from "./spaceMaterials";
import { getGodRayTexture, getUnderwaterDomeTexture } from "./underwaterMaterials";
import { AircraftInterior3D, BusInterior3D, CarInterior3D, Cockpit3D, TrainInterior3D } from "./VehicleInteriors3D";
import { InteriorWindows3D } from "./InteriorWindows3D";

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

const GROUND_TEXTURE_KIND: Record<NonNullable<Scene3dSpec["ground"]>["kind"], GroundKind> = {
  asphalt: "asphalt",
  cobble: "cobble",
  wood: "wood",
  tile: "tile",
  sand: "sand",
  grass: "grass",
  dirt: "dirt",
  tissue: "tissue",
  seabed: "seabed",
  none: "cobble",
};

const GROUND_DEFAULT_COLOR: Record<NonNullable<Scene3dSpec["ground"]>["kind"], string> = {
  asphalt: "#64748B",
  cobble: "#8C857B",
  wood: "#854D27",
  tile: "#CBD5E1",
  sand: "#D8B982",
  grass: "#4A7C59",
  dirt: "#7A5C3E",
  tissue: "#B84A5E",
  seabed: "#4B8699",
  none: "#0B1E33",
};

/** Volumetric-style sunlit ocean god-rays filtering down from the surface above. */
const UnderwaterGodRays3D: React.FC<{ frame: number; color: string }> = ({ frame, color }) => {
  const rayTex = useMemo(() => getGodRayTexture(color), [color]);
  if (!rayTex) return null;
  const shafts: Array<[number, number, number, number]> = [
    [-4.8, -5.5, 2.8, 0.22],
    [-1.6, -7.2, 3.6, 0.16],
    [1.8, -6.0, 3.1, 0.2],
    [4.9, -7.8, 2.9, 0.15],
  ];
  return (
    <group>
      {shafts.map(([sx, sz, sw, rotZ], i) => {
        const sway = Math.sin(frame * 0.025 + i * 1.6) * 0.35;
        const pulse = 0.24 + 0.1 * Math.sin(frame * 0.04 + i * 2.1);
        return (
          <mesh key={i} position={[sx + sway, 6.2, sz]} rotation={[0, 0, -rotZ]}>
            <planeGeometry args={[sw, 15]} />
            <meshBasicMaterial
              map={rayTex}
              transparent
              opacity={pulse}
              blending={THREE.AdditiveBlending}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        );
      })}
    </group>
  );
};

/** Rising translucent 3D air bubbles and drifting marine snow / plankton. */
const Bubbles3D: React.FC<{ frame: number; dense?: boolean }> = ({ frame, dense = false }) => {
  const count = dense ? 34 : 18;
  return (
    <group>
      {Array.from({ length: count }, (_, i) => {
        const baseX = (((i * 3.83 + 1.1) % 12) - 6);
        const baseZ = (((i * 4.21 + 1.7) % 14) - 11);
        const speed = 0.032 + (i % 5) * 0.014;
        const y = ((frame * speed + i * 0.95) % 8.4) - 0.2;
        const x = baseX + Math.sin(frame * 0.06 + i * 1.7) * 0.28;
        const r = 0.025 + (i % 5) * 0.016;
        const isBubble = i % 2 === 0;
        return (
          <mesh key={i} position={[x, y, baseZ]}>
            <sphereGeometry args={[r, 8, 6]} />
            <meshBasicMaterial
              color={isBubble ? "#E0F2FE" : "#BAE6FD"}
              transparent
              opacity={isBubble ? 0.45 : 0.26}
              depthWrite={false}
            />
          </mesh>
        );
      })}
    </group>
  );
};

/**
 * Organic tubular blood vessel / airway tunnel along the Z axis with soft muscular ridges
 * and a gentle deterministic heartbeat pulse.
 */
const VesselTunnel3D: React.FC<{
  radius: number;
  wallColor: string;
  trimColor: string;
  pulseRate: number;
  frame: number;
}> = ({ radius, wallColor, trimColor, pulseRate, frame }) => {
  const wallTex = useMemo(() => getTissueTexture(wallColor, [6, 10]), [wallColor]);
  // Double-beat systolic/diastolic cardiac pulse (~72 bpm at 30fps when pulseRate = 1)
  const beatPhase = (frame / 30) * 1.2 * pulseRate * Math.PI * 2;
  const pulse =
    pulseRate <= 0
      ? 1
      : 1 + 0.032 * Math.max(0, Math.sin(beatPhase)) + 0.016 * Math.max(0, Math.sin(beatPhase * 2 - 0.9));
  const r = radius * pulse;
  const ringZs = [-22, -16, -10, -4, 2, 8, 14];
  return (
    <group position={[0, 1.5, -2]}>
      {/* Main organic vessel lumen wall (BackSide shaded cylinder oriented along Z) */}
      <mesh rotation={[Math.PI / 2, 0, 0]} receiveShadow>
        <cylinderGeometry args={[r, r, 48, 28, 1, true]} />
        <SurfaceMaterial kind="matte"
          color={wallTex ? "#FFFFFF" : wallColor}
          map={wallTex ?? undefined}
          side={THREE.BackSide}
        />
      </mesh>
      {/* Subtle organic muscular ridges lining the interior wall */}
      {ringZs.map((rz, i) => {
        const localPulse =
          pulseRate <= 0 ? 1 : 1 + 0.025 * Math.sin(beatPhase - i * 0.45);
        return (
          <mesh key={i} position={[0, 0, rz]} scale={[localPulse, localPulse, 1]}>
            <torusGeometry args={[r * 0.965, 0.24, 10, 28]} />
            <SurfaceMaterial kind="matte" color={trimColor} />
          </mesh>
        );
      })}
      {/* Soft warm interior glow down the tunnel */}
      <pointLight position={[0, 0.4, -8]} intensity={0.9} distance={24} color="#FFD6D6" />
      <pointLight position={[0, 0.2, 4]} intensity={0.65} distance={18} color="#FFE8E0" />
    </group>
  );
};

/**
 * 360° twinkling 3D starfield & cosmic dust field for outer-space scenes.
 */
const SpaceStarfield3D: React.FC<{ frame: number }> = ({ frame }) => {
  return (
    <group>
      {Array.from({ length: 48 }, (_, i) => {
        const theta = ((i * 2.39996) % (Math.PI * 2));
        const phi = Math.acos(1 - 2 * (((i + 0.5) / 48)));
        const r = 22 + (i % 5) * 4.5;
        const x = r * Math.sin(phi) * Math.cos(theta);
        const y = r * Math.cos(phi);
        const z = r * Math.sin(phi) * Math.sin(theta);
        const twinkle = 0.45 + 0.5 * Math.sin(frame * (0.06 + (i % 4) * 0.02) + i * 1.9);
        const sr = 0.055 + (i % 3) * 0.03;
        const col = i % 7 === 0 ? "#BAE6FD" : i % 11 === 0 ? "#FEF08A" : i % 13 === 0 ? "#FBCFE8" : "#F8FAFC";
        return (
          <mesh key={i} position={[x, y, z]}>
            <sphereGeometry args={[sr, 6, 6]} />
            <meshBasicMaterial color={col} transparent opacity={twinkle} fog={false} />
          </mesh>
        );
      })}
    </group>
  );
};

/**
 * Drifting 3D cosmic dust & stardust streaks for outer-space depth parallax.
 */
const SpaceDust3D: React.FC<{ frame: number; accent: string }> = ({ frame, accent }) => {
  return (
    <group>
      {Array.from({ length: 34 }, (_, i) => {
        const baseX = (((i * 4.17 + 1.1) % 14) - 7);
        const baseY = (((i * 2.83 + 0.5) % 8) - 1.5);
        const baseZ = (((i * 3.91 + 2.3) % 16) - 14);
        const speed = 0.035 + (i % 4) * 0.015;
        const x = baseX + Math.sin(frame * speed + i * 1.3) * 0.45;
        const y = baseY + Math.cos(frame * speed * 0.75 + i * 2.1) * 0.35;
        // Keep cosmic dust comfortably in midground/background (z <= -0.8) so it never turns into giant near-lens polygons
        const z = ((((baseZ + frame * (0.04 + (i % 3) * 0.015)) + 16) % 15) - 16);
        const r = 0.014 + (i % 4) * 0.008;
        const col = i % 5 === 0 ? accent : i % 3 === 0 ? "#E0F2FE" : "#F8FAFC";
        return (
          <mesh key={i} position={[x, y, z]}>
            <sphereGeometry args={[r, 6, 6]} />
            <meshBasicMaterial color={col} transparent opacity={0.42 + (i % 3) * 0.16} depthWrite={false} />
          </mesh>
        );
      })}
    </group>
  );
};

/**
 * Suspended 3D microscopic particles (plasma motes, nutrients, bokeh bubbles)
 * drifting gently with deterministic flow.
 */
const MicroParticles3D: React.FC<{
  frame: number;
  color: string;
  accent: string;
  dense?: boolean;
  flowStream?: boolean;
}> = ({ frame, color, accent, dense = false, flowStream = false }) => {
  const count = dense ? 30 : 16;
  return (
    <group>
      {Array.from({ length: count }, (_, i) => {
        const baseX = (((i * 3.71 + 1.3) % 11) - 5.5);
        const baseY = (((i * 2.39 + 0.7) % 6.6) - 1.2);
        const baseZ = (((i * 4.13 + 2.1) % 18) - 12);
        const speed = 0.045 + (i % 4) * 0.02;
        const x = baseX + Math.sin(frame * speed + i * 1.4) * 0.65;
        const y = baseY + Math.cos(frame * speed * 0.85 + i * 2.1) * 0.5;
        const z = flowStream
          ? ((((baseZ + frame * (0.085 + (i % 3) * 0.025)) + 14) % 22) - 14)
          : baseZ + Math.sin(frame * speed * 0.6 + i) * 0.45;
        const r = 0.045 + (i % 5) * 0.025;
        const isRing = i % 5 === 0;
        const col = i % 3 === 0 ? accent : color;
        return (
          <mesh key={i} position={[x, y, z]} rotation={[frame * 0.01 + i, frame * 0.015, 0]}>
            {isRing ? (
              <torusGeometry args={[r * 1.5, r * 0.38, 6, 12]} />
            ) : (
              <sphereGeometry args={[r, 8, 6]} />
            )}
            <meshBasicMaterial color={col} transparent opacity={0.34 + (i % 3) * 0.12} depthWrite={false} />
          </mesh>
        );
      })}
    </group>
  );
};

/** Helper: box mesh with optional procedural texture and a cartoon ink silhouette + crease lines. */
export const InkBox: React.FC<{
  size: [number, number, number];
  position?: [number, number, number];
  rotation?: [number, number, number];
  color: string;
  map?: THREE.Texture;
  kind?: import("./materials").SurfaceMaterialKind;
  castShadow?: boolean;
}> = ({ size, position = [0, 0, 0], rotation = [0, 0, 0], color, map, kind = "matte", castShadow = true }) => (
  <group position={position} rotation={rotation}>
    <Inked>
      <mesh castShadow={castShadow} receiveShadow>
        <boxGeometry args={size} />
        <SurfaceMaterial color={color} kind={kind} map={map} proceduralMaps={!map} />
      </mesh>
    </Inked>
  </group>
);

type EnvRigKind = "outdoor" | "indoor" | "space" | "underwater";

const pmremCacheByGl = new WeakMap<THREE.WebGLRenderer, Map<string, THREE.Texture>>();

/**
 * Builds an offline, deterministic procedural environment scene tailored to the active lighting mood
 * and enclosure type, then bakes it to a PMREM cube map cached per WebGLRenderer.
 */
function getProceduralPmrem(
  gl: THREE.WebGLRenderer,
  cacheKey: string,
  kind: EnvRigKind,
  mood: LightMood,
  skyZenith: string,
  skyHorizon: string,
  groundColor: string,
): THREE.Texture {
  let cache = pmremCacheByGl.get(gl);
  if (!cache) {
    cache = new Map();
    pmremCacheByGl.set(gl, cache);
  }
  const hit = cache.get(cacheKey);
  if (hit) return hit;

  const envScene = new THREE.Scene();
  const disposables: Array<{ dispose(): void }> = [];
  const addCard = (
    pos: [number, number, number],
    size: [number, number],
    hex: string,
    mult: number,
  ) => {
    const geo = new THREE.PlaneGeometry(size[0], size[1]);
    const col = new THREE.Color(hex).multiplyScalar(mult);
    const mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
    disposables.push(geo, mat);
  };

  // Surround dome with mood sky/ground gradient
  const domeGeo = new THREE.SphereGeometry(20, 20, 14);
  const domeTex = getSkyGradientTexture(skyZenith, skyHorizon, groundColor);
  const domeMat = new THREE.MeshBasicMaterial({
    map: domeTex,
    side: THREE.BackSide,
    color: kind === "indoor" ? "#7A746C" : "#FFFFFF",
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));
  disposables.push(domeGeo, domeMat);

  const keyDir = new THREE.Vector3(...mood.keyPos).normalize();
  if (kind === "indoor") {
    // Warm ceiling bounce + window key cards + cool opposite fill bounce
    addCard([0, 9, 0], [12, 12], mood.ambient, 0.85);
    addCard([0, -6, 0], [14, 14], groundColor, 0.45);
    addCard([keyDir.x * 9, Math.max(2.5, keyDir.y * 7), keyDir.z * 9], [4.5, 5.5], mood.key, 2.3);
    addCard([-keyDir.x * 9, 3.2, -keyDir.z * 8], [5.5, 4.0], mood.fill, 0.95);
    addCard([0, 4.5, -10], [6.0, 3.2], mood.rim, 1.15);
  } else if (kind === "space") {
    addCard([keyDir.x * 11, keyDir.y * 11, keyDir.z * 11], [3.2, 3.2], mood.key, 3.0);
    addCard([-keyDir.x * 10, -2, -keyDir.z * 10], [7, 5], mood.fill, 0.7);
    addCard([0, 6, -11], [6, 3], mood.rim, 1.2);
  } else if (kind === "underwater") {
    addCard([0, 10, 0], [11, 11], "#7DD3FC", 2.0);
    addCard([keyDir.x * 9, 6, keyDir.z * 9], [5, 5], mood.key, 1.4);
    addCard([0, -8, 0], [14, 14], groundColor, 0.4);
  } else {
    // Outdoor: bright sun/moon key hotspot + opposite sky fill + back rim card + ground bounce
    addCard([keyDir.x * 11, Math.max(3, keyDir.y * 11), keyDir.z * 11], [4.2, 4.2], mood.key, 2.8);
    addCard([-keyDir.x * 10, 5.5, -keyDir.z * 8], [8, 5], mood.fill, 1.0);
    addCard([0, 5.5, -11], [7, 3.5], mood.rim, 1.35);
    addCard([0, -8, 0], [16, 16], groundColor, 0.55);
  }

  const pmrem = new THREE.PMREMGenerator(gl);
  const tex = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();
  for (const d of disposables) d.dispose();

  cache.set(cacheKey, tex);
  return tex;
}

/** Offline mood- & enclosure-aware image-based light (PMREM) plus per-mood ACES exposure. */
const MoodEnvironment: React.FC<{
  cacheKey: string;
  kind: EnvRigKind;
  mood: LightMood;
  skyZenith: string;
  skyHorizon: string;
  groundColor: string;
}> = ({ cacheKey, kind, mood, skyZenith, skyHorizon, groundColor }) => {
  const { gl, scene } = useThree();
  const envTex = useMemo(
    () => getProceduralPmrem(gl, cacheKey, kind, mood, skyZenith, skyHorizon, groundColor),
    // cacheKey captures quantized mood + kind + sky/ground colors deterministically
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gl, cacheKey],
  );
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = mood.exposure;
  scene.environment = envTex;
  scene.environmentIntensity = mood.envIntensity;
  useEffect(() => () => {
    if (scene.environment === envTex) scene.environment = null;
  }, [scene, envTex]);
  return null;
};

/**
 * Builds one continuous, gracefully arching 3D pinnate coconut palm frond with a V-folded cross-section
 * and serrated palm leaflets tapering from the crown [0,0,0] to a drooping pointed tip (zero floating parts).
 */
function makePalmFrondGeometry(len: number, maxW: number, archH: number, droop: number): THREE.BufferGeometry {
  const steps = 18;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = t * len;
    // Smooth botanical arch: rises out of the crownshaft, crests, then droops gracefully toward the tip
    const y = archH * Math.sin(Math.PI * Math.pow(t, 0.78)) - droop * Math.pow(t, 2.25);
    // Width envelope: narrow petiole stem at base, broad feathery canopy in the middle, tapered tip
    const env = t < 0.1 ? 0.08 + t * 2.2 : Math.sin(Math.PI * Math.pow((t - 0.06) / 0.94, 0.75));
    // Subtle serrated leaflet notches along the outer blade for realistic coconut frond silhouette
    const notch = i > 2 && i < steps ? (i % 2 === 0 ? 1.0 : 0.72) : 1.0;
    const halfW = Math.max(0.012, maxW * 0.5 * Math.max(0, env) * notch);
    // Natural V-fold droop on the left/right leaflets
    const sideDrop = halfW * 0.42;

    // 3 vertices per cross-section: left leaflet edge, central midrib spine, right leaflet edge
    positions.push(
      x, y - sideDrop, -halfW,
      x, y + 0.025, 0,
      x, y - sideDrop, halfW,
    );
  }

  for (let i = 0; i < steps; i++) {
    const row = i * 3;
    const next = (i + 1) * 3;
    // Left leaflet quad (2 triangles)
    indices.push(row, next, row + 1);
    indices.push(row + 1, next, next + 1);
    // Right leaflet quad (2 triangles)
    indices.push(row + 1, next + 1, row + 2);
    indices.push(row + 2, next + 1, next + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Smoothly curved, tapered coconut palm trunk mesh rising from root mound [0,0,0] to crown. */
function makePalmTrunkGeometry(lean: number): { geo: THREE.BufferGeometry; crown: [number, number, number] } {
  const segs = 16;
  const radial = 10;
  const positions: number[] = [];
  const indices: number[] = [];

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.08 * lean, 1.2, 0),
    new THREE.Vector3(0.32 * lean, 2.55, 0),
    new THREE.Vector3(0.62 * lean, 3.85, 0),
    new THREE.Vector3(0.84 * lean, 4.72, 0),
  ]);

  const pts = curve.getPoints(segs);
  const tangents = pts.map((_, i) => curve.getTangent(i / segs).normalize());

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = pts[i]!;
    const tan = tangents[i]!;
    // Flared coastal root base tapering smoothly to a slender neck beneath the crown
    const baseFlare = t < 0.15 ? 0.14 * Math.pow(1 - t / 0.15, 2) : 0;
    const ringRipple = Math.sin(t * Math.PI * 14) * 0.012;
    const r = 0.25 * (1 - 0.56 * t) + baseFlare + ringRipple;

    // Build orthonormal frame around tangent
    const up = new THREE.Vector3(0, 0, 1);
    const binorm = new THREE.Vector3().crossVectors(tan, up).normalize();
    const norm = new THREE.Vector3().crossVectors(binorm, tan).normalize();

    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const vx = p.x + (binorm.x * cos + norm.x * sin) * r;
      const vy = p.y + (binorm.y * cos + norm.y * sin) * r;
      const vz = p.z + (binorm.z * cos + norm.z * sin) * r;
      positions.push(vx, vy, vz);
    }
  }

  const stride = radial + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * stride + j;
      const b = a + stride;
      indices.push(a, b, a + 1);
      indices.push(a + 1, b, b + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const top = pts[segs]!;
  return { geo, crown: [top.x, top.y, top.z] };
}

/** Illustrated 3D tropical coconut palm tree: continuous curved tapered trunk, coconut cluster, and 2-tier arching pinnate fronds. */
const CoconutPalm3D: React.FC<{ position: [number, number, number]; lean?: number; scale?: number; frame: number; phase?: number }> = ({
  position,
  lean = 1,
  scale = 1,
  frame,
  phase = 0,
}) => {
  const sway = Math.sin(frame * 0.045 + phase) * 0.035;
  const trunk = useMemo(() => makePalmTrunkGeometry(lean), [lean]);
  const upperFrondGeo = useMemo(() => makePalmFrondGeometry(2.35, 0.72, 0.72, 0.95), []);
  const lowerFrondGeo = useMemo(() => makePalmFrondGeometry(2.55, 0.78, 0.36, 1.35), []);

  const upperFronds = [0.25, 1.5, 2.75, 4.0, 5.25];
  const lowerFronds = [0.88, 2.45, 4.02, 5.58];

  return (
    <group position={position} scale={[scale, scale, scale]}>
      <Inked thickness={0.022}>
        {/* Continuous curved, subtly ringed coconut trunk */}
        <mesh geometry={trunk.geo} castShadow receiveShadow>
          <SurfaceMaterial kind="matte" color="#7D5029" />
        </mesh>

        {/* Crownshaft + 5 coconuts + 9 continuous arching pinnate fronds */}
        <group position={trunk.crown} rotation={[0, 0, sway]}>
          {/* Fibrous crown heart anchoring all fronds seamlessly */}
          <mesh position={[0, 0.02, 0]} scale={[1, 0.9, 1]} castShadow>
            <sphereGeometry args={[0.22, 10, 8]} />
            <SurfaceMaterial kind="matte" color="#4E381E" />
          </mesh>

          {/* Realistic cluster of 5 coconuts nestled tightly under the fronds */}
          {[
            [0.18, -0.18, 0.12, "#5C3A1B"],
            [-0.17, -0.2, 0.14, "#6B4423"],
            [0.03, -0.22, -0.18, "#4A2E14"],
            [0.16, -0.16, -0.14, "#5E6B24"],
            [-0.15, -0.17, -0.12, "#6E4A24"],
          ].map(([cx, cy, cz, col], ci) => (
            <mesh key={ci} position={[cx as number, cy as number, cz as number]} scale={[0.92, 1.18, 0.92]} castShadow>
              <sphereGeometry args={[0.14, 10, 8]} />
              <SurfaceMaterial kind="matte" color={col as string} />
            </mesh>
          ))}

          {/* Upper tier: 5 sunlit arching fronds */}
          {upperFronds.map((a, fi) => (
            <group key={`u-${fi}`} rotation={[0, a, 0]}>
              <mesh geometry={upperFrondGeo} castShadow>
                <SurfaceMaterial kind="matte" color={fi % 2 === 0 ? "#249944" : "#2EB353"} side={THREE.DoubleSide} />
              </mesh>
            </group>
          ))}

          {/* Lower tier: 4 deeper-green drooping fronds */}
          {lowerFronds.map((a, fi) => (
            <group key={`l-${fi}`} position={[0, -0.05, 0]} rotation={[0, a, 0]}>
              <mesh geometry={lowerFrondGeo} castShadow>
                <SurfaceMaterial kind="matte" color={fi % 2 === 0 ? "#187332" : "#1E843B"} side={THREE.DoubleSide} />
              </mesh>
            </group>
          ))}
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
        <SurfaceMaterial kind="matte" color="#6B4226" />
      </mesh>
      <mesh position={[0, 1.35, 0]} castShadow>
        <coneGeometry args={[0.82, 1.45, 7]} />
        <SurfaceMaterial kind="matte" color="#14532D" />
      </mesh>
      <mesh position={[0, 2.05, 0]} castShadow>
        <coneGeometry args={[0.66, 1.25, 7]} />
        <SurfaceMaterial kind="matte" color="#166534" />
      </mesh>
      <mesh position={[0, 2.68, 0]} castShadow>
        <coneGeometry args={[0.46, 1.0, 7]} />
        <SurfaceMaterial kind="matte" color="#1E824C" />
      </mesh>
    </Inked>
  </group>
);

/** Broadleaf deciduous tree for temperate outdoor scenes. */
const DeciduousTree3D: React.FC<{ position: [number, number, number]; scale?: number }> = ({ position, scale = 1 }) => (
  <group position={position} scale={[scale, scale, scale]}>
    <Inked thickness={0.025}>
      <mesh position={[0, 0.85, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.22, 1.7, 8]} />
        <SurfaceMaterial kind="matte" color="#6B4423" />
      </mesh>
      <mesh position={[0, 2.25, 0]} scale={[1.15, 0.95, 1.0]} castShadow>
        <dodecahedronGeometry args={[0.92, 1]} />
        <SurfaceMaterial kind="matte" color="#2D6A4F" />
      </mesh>
      <mesh position={[-0.58, 1.95, 0.22]} scale={[0.9, 0.82, 0.85]} castShadow>
        <dodecahedronGeometry args={[0.68, 1]} />
        <SurfaceMaterial kind="matte" color="#40916C" />
      </mesh>
      <mesh position={[0.56, 2.05, -0.18]} scale={[0.88, 0.85, 0.88]} castShadow>
        <dodecahedronGeometry args={[0.7, 1]} />
        <SurfaceMaterial kind="matte" color="#52B788" />
      </mesh>
    </Inked>
  </group>
);

/** Illustrated saguaro cactus for arid / desert scenes. */
const Cactus3D: React.FC<{ position: [number, number, number]; scale?: number; rotY?: number }> = ({
  position,
  scale = 1,
  rotY = 0,
}) => (
  <group position={position} rotation={[0, rotY, 0]} scale={[scale, scale, scale]}>
    <Inked thickness={0.022}>
      {/* Main trunk + rounded cap */}
      <mesh position={[0, 1.15, 0]} castShadow>
        <cylinderGeometry args={[0.17, 0.2, 2.3, 8]} />
        <SurfaceMaterial kind="matte" color="#3D7A4D" />
      </mesh>
      <mesh position={[0, 2.3, 0]} castShadow>
        <sphereGeometry args={[0.17, 8, 6]} />
        <SurfaceMaterial kind="matte" color="#478C59" />
      </mesh>
      {/* Left arm */}
      <mesh position={[-0.3, 1.15, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.11, 0.12, 0.42, 7]} />
        <SurfaceMaterial kind="matte" color="#3D7A4D" />
      </mesh>
      <mesh position={[-0.48, 1.52, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.12, 0.78, 7]} />
        <SurfaceMaterial kind="matte" color="#3D7A4D" />
      </mesh>
      <mesh position={[-0.48, 1.91, 0]} castShadow>
        <sphereGeometry args={[0.11, 7, 6]} />
        <SurfaceMaterial kind="matte" color="#478C59" />
      </mesh>
      {/* Right arm */}
      <mesh position={[0.28, 1.42, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.1, 0.11, 0.36, 7]} />
        <SurfaceMaterial kind="matte" color="#3D7A4D" />
      </mesh>
      <mesh position={[0.44, 1.72, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.11, 0.62, 7]} />
        <SurfaceMaterial kind="matte" color="#3D7A4D" />
      </mesh>
      <mesh position={[0.44, 2.03, 0]} castShadow>
        <sphereGeometry args={[0.1, 7, 6]} />
        <SurfaceMaterial kind="matte" color="#478C59" />
      </mesh>
    </Inked>
  </group>
);

/** Illustrated 3D mountain range: regional silhouettes (forested rounded ridges for temperate/tropical, flat mesas for arid, snow-capped alpine peaks for pine/default). */
const MountainRange3D: React.FC<{ flora?: string }> = ({ flora }) => {
  if (flora === "temperate" || flora === "tropical") {
    const farCol = flora === "tropical" ? "#4F7A68" : "#5A7670";
    const midCol = flora === "tropical" ? "#3E6B52" : "#4A6B5D";
    const nearCol = flora === "tropical" ? "#2F5B42" : "#3B5C4E";
    return (
      <group>
        {/* Far misty forested ridges */}
        <group position={[0, 0, -23]}>
          {[
            [-13, 7.2, 7.8, -2],
            [-4.5, 9.0, 9.2, -3],
            [4.8, 8.4, 8.6, -2.5],
            [13.5, 7.6, 8.0, -2],
          ].map(([mx, mh, mw, mz], i) => (
            <mesh key={`fr-${i}`} position={[mx!, 0, mz!]} scale={[mw!, mh!, mw! * 0.55]}>
              <sphereGeometry args={[1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <SurfaceMaterial kind="matte" color={i % 2 === 0 ? farCol : "#63807A"} />
            </mesh>
          ))}
        </group>
        {/* Mid-ground rounded green Korean/tropical mountain slopes */}
        <group position={[0, 0, -15]}>
          {[
            [-8.4, 6.2, 6.8, -1.2],
            [0.2, 7.8, 7.6, -2.4],
            [8.6, 6.6, 7.0, -1.4],
          ].map(([mx, mh, mw, mz], i) => (
            <mesh key={`mr-${i}`} position={[mx!, 0, mz!]} scale={[mw!, mh!, mw! * 0.52]}>
              <sphereGeometry args={[1, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <SurfaceMaterial kind="matte" color={i === 1 ? nearCol : midCol} />
            </mesh>
          ))}
        </group>
      </group>
    );
  }
  return (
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
            <SurfaceMaterial kind="matte" color={col as string} />
          </mesh>
          <mesh position={[0, (mh as number) * 0.84, 0]} rotation={[0, i * 0.6, 0]}>
            <coneGeometry args={[(mh as number) * 0.22, (mh as number) * 0.32, 6]} />
            <SurfaceMaterial kind="matte" color="#E2E8F0" />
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
              <SurfaceMaterial kind="matte" color={m.base} />
            </mesh>
            {/* Left & right craggy shoulder ridges so silhouette is organic, never a plain cone */}
            <mesh position={[-m.h * 0.28, m.h * 0.31, 0.7]} rotation={[0, m.rot + 0.7, 0.12]} castShadow>
              <coneGeometry args={[m.h * 0.34, m.h * 0.64, 5]} />
              <SurfaceMaterial kind="matte" color={m.ridge} />
            </mesh>
            <mesh position={[m.h * 0.26, m.h * 0.27, 0.9]} rotation={[0, m.rot - 0.8, -0.14]} castShadow>
              <coneGeometry args={[m.h * 0.32, m.h * 0.56, 5]} />
              <SurfaceMaterial kind="matte" color={m.base} />
            </mesh>
            {/* Sculpted snowcap + secondary snow drift */}
            <mesh position={[0, m.h * 0.82, 0]} rotation={[0, m.rot, 0]}>
              <coneGeometry args={[m.h * 0.22, m.h * 0.38, 6]} />
              <SurfaceMaterial kind="matte" color="#F8FAFC" />
            </mesh>
            <mesh position={[-m.h * 0.12, m.h * 0.68, 0.45]} rotation={[0, m.rot + 0.5, 0.16]}>
              <coneGeometry args={[m.h * 0.11, m.h * 0.2, 5]} />
              <SurfaceMaterial kind="matte" color="#DBEAFE" />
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
          <SurfaceMaterial kind="matte" color={col as string} />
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
        <SurfaceMaterial kind="matte" color="#64748B" />
      </mesh>
      <mesh position={[4.8, 0.28, -2.8]} scale={[1.0, 0.58, 0.9]} rotation={[-0.1, -0.4, 0.1]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.56, 0]} />
        <SurfaceMaterial kind="matte" color="#5B6B82" />
      </mesh>
    </Inked>
  </group>
  );
};

/** Realistic procedural residential house with foundation plinth, overhanging eaves, framed windows, porch awning, and doorway. */
const DetailedHouse3D: React.FC<{
  b: AerialBuilding;
  winCol: string;
}> = ({ b, winCol }) => {
  const roofH = Math.max(0.85, b.w * 0.36);
  const cast = !b.isOuterRing;
  return (
    <group position={[b.x, 0, b.z]} rotation={[0, b.rotY, 0]}>
      {/* Concrete foundation plinth */}
      <InkBox size={[b.w + 0.16, 0.22, b.d + 0.16]} position={[0, 0.11, 0]} color="#64748B" castShadow={false} />
      {/* Main plastered/painted house body */}
      <InkBox size={[b.w, b.h, b.d]} position={[0, 0.22 + b.h / 2, 0]} color={b.wallColor} castShadow={cast} />
      {/* Overhanging roof eave soffit board */}
      <InkBox size={[b.w + 0.38, 0.12, b.d + 0.38]} position={[0, 0.22 + b.h + 0.04, 0]} color="#334155" castShadow={false} />
      {/* Pitched overhanging roof */}
      <Inked>
        <mesh position={[0, 0.22 + b.h + roofH / 2 + 0.06, 0]} rotation={[0, Math.PI / 4, 0]} castShadow={cast}>
          <coneGeometry args={[Math.max(b.w, b.d) * 0.84, roofH, 4]} />
          <SurfaceMaterial kind="matte" color={b.roofColor} />
        </mesh>
      </Inked>
      {/* Front entry doorway + porch awning + concrete doorstep */}
      <InkBox size={[0.56, 1.02, 0.08]} position={[0, 0.22 + 0.51, b.d / 2 + 0.04]} color="#4A372B" castShadow={false} />
      <InkBox size={[0.88, 0.1, 0.42]} position={[0, 0.22 + 1.12, b.d / 2 + 0.2]} rotation={[0.2, 0, 0]} color={b.roofColor} castShadow={false} />
      <InkBox size={[0.78, 0.12, 0.34]} position={[0, 0.06, b.d / 2 + 0.17]} color="#94A3B8" castShadow={false} />
      {/* Framed left & right front windows with sunlit sills */}
      {([-1, 1] as const).map(side => (
        <group key={side} position={[side * b.w * 0.3, 0.22 + Math.min(b.h * 0.62, 1.35), b.d / 2 + 0.04]}>
          <InkBox size={[0.56, 0.52, 0.07]} position={[0, 0, 0]} color="#334155" castShadow={false} />
          <mesh position={[0, 0, 0.042]}>
            <planeGeometry args={[0.46, 0.42]} />
            <meshBasicMaterial color={winCol} />
          </mesh>
          <InkBox size={[0.64, 0.07, 0.14]} position={[0, -0.28, 0.04]} color="#CBD5E1" castShadow={false} />
        </group>
      ))}
    </group>
  );
};

/** Realistic procedural commercial/civic city block with ground storefront, awning, parapet cornice, and rooftop mechanicals. */
const DetailedCityBlock3D: React.FC<{
  b: AerialBuilding;
  facade: THREE.CanvasTexture;
  winCol: string;
}> = ({ b, facade, winCol }) => {
  const cast = !b.isOuterRing;
  return (
    <group position={[b.x, 0, b.z]} rotation={[0, b.rotY, 0]}>
      {/* Main building tower with recessed-window facade texture */}
      <InkBox size={[b.w, b.h, b.d]} position={[0, b.h / 2, 0]} color={b.wallColor} map={facade} castShadow={cast} />
      {/* Roof parapet cornice */}
      <InkBox size={[b.w + 0.24, 0.26, b.d + 0.24]} position={[0, b.h + 0.13, 0]} color="#334155" castShadow={false} />
      {/* Ground-floor storefront awning & illuminated entry bay */}
      <InkBox size={[b.w * 0.86, 0.22, 0.44]} position={[0, 1.48, b.d / 2 + 0.2]} rotation={[0.24, 0, 0]} color={b.awningColor} castShadow={false} />
      <InkBox size={[Math.min(0.92, b.w * 0.28), 1.24, 0.08]} position={[0, 0.62, b.d / 2 + 0.04]} color={winCol} castShadow={false} />
      {/* Rooftop fixture: HVAC unit, cylindrical water tank, or elevator penthouse */}
      {b.rooftop === "hvac" && (
        <InkBox size={[b.w * 0.34, 0.58, b.d * 0.32]} position={[b.w * 0.18, b.h + 0.54, -b.d * 0.12]} color="#64748B" castShadow={false} />
      )}
      {b.rooftop === "tank" && (
        <mesh position={[-b.w * 0.18, b.h + 0.62, -b.d * 0.1]} castShadow={false}>
          <cylinderGeometry args={[0.38, 0.38, 0.72, 10]} />
          <SurfaceMaterial kind="matte" color="#94A3B8" />
        </mesh>
      )}
      {b.rooftop === "penthouse" && (
        <InkBox size={[b.w * 0.56, 0.96, b.d * 0.52]} position={[0, b.h + 0.72, 0]} color="#475569" castShadow={false} />
      )}
    </group>
  );
};

/**
 * Era-aware surrounding 3D community / village / colonial pueblo / city infrastructure
 * rendered automatically for outdoor drone & high-altitude aerial shots so wide frames
 * never expose empty ground voids or cut road edges.
 * Keeps the central hero stage (|x| < 5.6, z ∈ [-5.2, +4.8]) completely unobstructed.
 */
const AerialCommunity3D: React.FC<{
  era?: Scene3dSpec["era"];
  backdrop?: Scene3dSpec["backdrop"];
  groundKind?: string;
  lighting: Scene3dSpec["lighting"];
  waterLayout: string;
  flora?: string;
  cityFacadeA: THREE.CanvasTexture;
  cityFacadeB: THREE.CanvasTexture;
  hasGroundRoad?: boolean;
  frame: number;
}> = ({ era, backdrop, groundKind = "grass", lighting, waterLayout, flora, cityFacadeA, cityFacadeB, hasGroundRoad = false, frame }) => {
  if (waterLayout === "full") return null;
  const isNight = lighting === "night" || lighting === "noir";
  const winCol = isNight ? "#FDE68A" : "#334155";
  const isPreColonial = era === "ancient" || era === "medieval";
  const isColonial = era === "renaissance" || era === "early-modern";
  const isNaturalGround = groundKind === "dirt" || groundKind === "grass" || groundKind === "sand";
  const isWilderness =
    isNaturalGround &&
    (backdrop === "forest" ||
      backdrop === "palms" ||
      (backdrop === "mountains" && (flora === "tropical" || flora === "pine" || flora === "temperate")));
  const isProvincial = !isWilderness && !isPreColonial && !isColonial && (backdrop === "mountains" || backdrop === "forest" || backdrop === "palms");
  const hasFrontWater = waterLayout === "river-bank" || waterLayout === "ocean-front";

  // 0. Natural wilderness / jungle / forest / mountain terrain (dense foliage, palms/trees, mossy boulders, fallen logs — fills foreground & sides without spawning modern houses)
  if (isWilderness) {
    const isTropical = flora === "tropical" || backdrop === "palms";
    const flankTrees: Array<[number, number, number]> = [
      [-6.8, -11.5, 1.15], [-10.8, -9.2, 1.25], [-7.2, -5.8, 1.05], [-11.5, -3.5, 1.18],
      [-6.5, 0.8, 1.0], [-10.2, 3.8, 1.15], [-6.8, 6.2, 1.05], [-10.8, 8.8, 1.12],
      [6.8, -11.2, 1.18], [10.8, -8.8, 1.22], [7.2, -5.5, 1.08], [11.4, -3.2, 1.15],
      [6.6, 1.0, 1.02], [10.4, 4.0, 1.12], [6.8, 6.5, 1.05], [10.6, 9.0, 1.14],
      [-3.4, -12.6, 1.1], [0.2, -13.2, 1.15], [3.8, -12.4, 1.08],
    ];
    // Low foreground & midground bushes/boulders that fill empty ground in drone/high-angle views without blocking the hero clearing
    const bushes: Array<[number, number, number, string]> = [
      // Foreground belt (z = +3.8..+10.5) — low foliage so hero stays 100% clear
      [-4.6, 4.4, 1.15, "#2E6A36"], [-2.1, 5.2, 0.92, "#387B3E"], [0.4, 5.8, 0.88, "#2A5E31"], [2.6, 5.0, 0.95, "#3E8443"], [4.8, 4.3, 1.18, "#2F6C37"],
      [-5.8, 7.2, 1.32, "#275B2E"], [-3.1, 7.8, 1.08, "#3B7E40"], [-0.5, 8.2, 1.02, "#2E6A36"], [2.2, 7.6, 1.10, "#35763B"], [5.2, 7.0, 1.28, "#295E30"],
      [-4.2, 10.2, 1.25, "#2D6634"], [-1.2, 10.6, 1.12, "#387B3E"], [1.8, 10.4, 1.18, "#2C6333"], [4.6, 9.8, 1.30, "#34743A"],
      // Mid-side & rear undergrowth
      [-5.6, -2.4, 1.22, "#2E6A36"], [-8.4, -1.2, 1.35, "#25572C"], [-5.4, -7.8, 1.25, "#34743A"],
      [5.6, -2.2, 1.20, "#2D6634"], [8.6, -1.0, 1.32, "#275B2E"], [5.5, -7.6, 1.28, "#35763B"],
      [-1.8, -10.8, 1.22, "#2C6333"], [2.0, -10.6, 1.25, "#34743A"],
    ];
    const boulders: Array<[number, number, number]> = [
      [-3.6, 6.4, 0.82], [1.4, 6.8, 0.72], [3.9, 6.1, 0.88],
      [-2.4, 9.1, 0.92], [3.1, 8.9, 0.85], [-6.4, 3.2, 1.05], [6.2, 3.5, 0.98],
    ];
    return (
      <group>
        {flankTrees.map(([tx, tz, sc], i) => (
          isTropical && i % 2 === 0 ? (
            <CoconutPalm3D key={`wt${i}`} position={[tx, 0, tz]} lean={tx < 0 ? 1 : -1} scale={sc} frame={frame} phase={i * 0.9} />
          ) : (
            <DeciduousTree3D key={`wt${i}`} position={[tx, 0, tz]} scale={sc} />
          )
        ))}
        {!hasFrontWater && bushes.map(([bx, bz, sc, col], i) => (
          <group key={`wb${i}`} position={[bx, 0, bz]} scale={[sc, sc * 0.72, sc]}>
            <Inked>
              <mesh position={[0, 0.42, 0]} scale={[1.25, 0.78, 1.05]}>
                <dodecahedronGeometry args={[0.68, 1]} />
                <SurfaceMaterial kind="matte" color={col} />
              </mesh>
            </Inked>
            <mesh position={[0.42, 0.30, 0.18]} scale={[0.95, 0.72, 0.9]}>
              <dodecahedronGeometry args={[0.46, 0]} />
              <SurfaceMaterial kind="matte" color="#458F48" />
            </mesh>
          </group>
        ))}
        {!hasFrontWater && boulders.map(([rx, rz, sc], i) => (
          <group key={`wr${i}`} position={[rx, 0, rz]} rotation={[0, i * 1.1, 0]} scale={[sc, sc * 0.65, sc]}>
            <Inked>
              <mesh position={[0, 0.34, 0]} scale={[1.2, 0.75, 0.95]}>
                <dodecahedronGeometry args={[0.58, 0]} />
                <SurfaceMaterial kind="matte" color={i % 2 === 0 ? "#6C7268" : "#5D655B"} />
              </mesh>
            </Inked>
          </group>
        ))}
        {/* Fallen mossy logs breaking up foreground dirt */}
        {!hasFrontWater && (
          <>
            <group position={[-1.6, 0.18, 6.9]} rotation={[0, 0.35, Math.PI / 2]}>
              <Inked>
                <mesh>
                  <cylinderGeometry args={[0.16, 0.20, 2.2, 8]} />
                  <SurfaceMaterial kind="matte" color="#5C4430" />
                </mesh>
              </Inked>
            </group>
            <group position={[2.8, 0.16, 9.2]} rotation={[0, -0.42, Math.PI / 2]}>
              <Inked>
                <mesh>
                  <cylinderGeometry args={[0.14, 0.18, 1.9, 8]} />
                  <SurfaceMaterial kind="matte" color="#4F3B2A" />
                </mesh>
              </Inked>
            </group>
          </>
        )}
      </group>
    );
  }

  // 1. Pre-colonial / ancient coastal or riverine village community (stilt nipa huts, footpaths, palms)
  if (isPreColonial) {
    const huts: Array<[number, number, number, number]> = [
      [-8.4, -10.5, 0.3, 1.05],
      [-11.8, -7.2, 0.55, 0.95],
      [-8.2, -4.6, 0.18, 0.9],
      [-12.2, -1.8, 0.4, 1.0],
      [8.6, -10.8, -0.35, 1.0],
      [12.0, -7.4, -0.5, 0.95],
      [8.4, -4.4, -0.2, 0.92],
      [11.8, -1.6, -0.42, 0.98],
      [-4.2, -12.6, 0.12, 0.88],
      [4.5, -12.8, -0.15, 0.92],
      ...(hasFrontWater ? [] : [[-9.2, 2.2, 0.6, 0.88] as [number, number, number, number], [9.4, 2.0, -0.55, 0.9] as [number, number, number, number]]),
    ];
    return (
      <group>
        {/* Packed-earth village community footpaths (full ground span so drone shots never show cutoffs) */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, -7.8]} receiveShadow>
          <planeGeometry args={[96, 1.8]} />
          <SurfaceMaterial kind="matte" color="#A88254" />
        </mesh>
        {huts.map(([hx, hz, rotY, sc], i) => {
          const wallC = i % 2 === 0 ? "#C49E68" : "#B58E58";
          const roofC = i % 3 === 0 ? "#7C582B" : i % 3 === 1 ? "#8A663B" : "#6B4A22";
          return (
            <group key={i} position={[hx, 0, hz]} rotation={[0, rotY, 0]} scale={[sc, sc, sc]}>
              {[-0.85, 0.85].map((sx, si) => (
                <InkBox key={si} size={[0.14, 0.95, 0.14]} position={[sx, 0.48, 0.65]} color="#5C3D28" castShadow={false} />
              ))}
              <InkBox size={[2.2, 1.55, 1.8]} position={[0, 1.72, 0]} color={wallC} castShadow={false} />
              <InkBox size={[0.52, 0.9, 0.08]} position={[0, 1.4, 0.92]} color="#3E2A1A" castShadow={false} />
              <Inked>
                <mesh position={[0, 3.15, 0]} rotation={[0, Math.PI / 4, 0]}>
                  <coneGeometry args={[2.05, 1.55, 4]} />
                  <SurfaceMaterial kind="matte" color={roofC} />
                </mesh>
              </Inked>
            </group>
          );
        })}
        {/* Surrounding village palms / trees */}
        {([-10.2, -6.8, 6.8, 10.4, -13.6, 13.6] as const).map((tx, i) => (
          flora === "tropical" || backdrop === "palms" ? (
            <CoconutPalm3D key={i} position={[tx, 0, -9.2 + (i % 3) * 3.4]} lean={tx < 0 ? 1 : -1} scale={0.95 + (i % 2) * 0.14} frame={frame} phase={i * 1.1} />
          ) : (
            <DeciduousTree3D key={i} position={[tx, 0, -9.2 + (i % 3) * 3.4]} scale={1.0} />
          )
        ))}
      </group>
    );
  }

  // 2. Colonial / early-modern pueblo community (cobble avenues, bahay na bato blocks, church belfry)
  if (isColonial) {
    const blocks: Array<[number, number, number, number, string, string]> = [
      [-8.8, -10.8, 3.6, 3.8, "#D8C7A8", "#5C3A24"],
      [-13.0, -7.2, 3.4, 3.5, "#CBB898", "#543420"],
      [-8.8, -3.4, 3.2, 3.4, "#DFCEB0", "#5C3A24"],
      [-12.6, 1.2, 3.4, 3.2, "#D2C0A0", "#4E301E"],
      [8.8, -10.8, 3.6, 3.7, "#D4C2A2", "#5C3A24"],
      [13.0, -7.0, 3.5, 3.4, "#C9B696", "#4F311F"],
      [8.8, -3.2, 3.2, 3.5, "#DCD0B4", "#5C3A24"],
      [12.6, 1.4, 3.4, 3.3, "#CFBD9E", "#543420"],
      [-5.0, -14.8, 3.4, 3.6, "#D6C4A4", "#5C3A24"],
      [0.2, -15.2, 3.8, 3.8, "#CBB898", "#543420"],
      [5.4, -14.8, 3.4, 3.5, "#D8C7A8", "#5C3A24"],
    ];
    return (
      <group>
        {/* Colonial cobblestone cross-avenues (full ground span so drone shots never show cutoffs) */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, -9.0]} receiveShadow>
          <planeGeometry args={[96, 2.6]} />
          <SurfaceMaterial kind="matte" color="#847B70" />
        </mesh>
        {([-6.4, 6.4] as const).map((rx, i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[rx, 0.014, 0]} receiveShadow>
            <planeGeometry args={[2.2, 96]} />
            <SurfaceMaterial kind="matte" color="#847B70" />
          </mesh>
        ))}
        {/* Flanking colonial bahay na bato / stucco town houses */}
        {blocks.map(([bx, bz, bw, bh, stoneC, woodC], i) => (
          <group key={i} position={[bx, 0, bz]}>
            <InkBox size={[bw, bh * 0.48, 2.4]} position={[0, bh * 0.24, 0]} color={stoneC} castShadow={false} />
            <InkBox size={[bw + 0.24, bh * 0.52, 2.65]} position={[0, bh * 0.74, 0]} color={woodC} castShadow={false} />
            <InkBox size={[bw * 0.72, 0.75, 0.08]} position={[0, bh * 0.76, 1.35]} color="#EFE6D5" castShadow={false} />
            <Inked>
              <mesh position={[0, bh + 0.65, 0]} rotation={[0, Math.PI / 4, 0]}>
                <coneGeometry args={[bw * 0.82, 1.35, 4]} />
                <SurfaceMaterial kind="matte" color={i % 2 === 0 ? "#A44A36" : "#8F3D2B"} />
              </mesh>
            </Inked>
          </group>
        ))}
        {/* Historic pueblo church belfry silhouette on far left */}
        <group position={[-11.2, 0, -14.5]}>
          <InkBox size={[2.6, 6.4, 2.6]} position={[0, 3.2, 0]} color="#D8C7A8" castShadow={false} />
          <InkBox size={[2.2, 1.8, 2.2]} position={[0, 7.3, 0]} color="#C9B696" castShadow={false} />
          <InkBox size={[0.72, 1.05, 0.08]} position={[0, 7.25, 1.12]} color="#3B291E" castShadow={false} />
          <InkBox size={[2.42, 0.2, 2.42]} position={[0, 8.2, 0]} color="#B8A484" castShadow={false} />
          <Inked>
            <mesh position={[0, 8.26, 0]}>
              <sphereGeometry args={[1.08, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <SurfaceMaterial kind="matte" color="#A44A36" />
            </mesh>
          </Inked>
        </group>
        {([-6.6, 6.6, -10.8, 10.8] as const).map((tx, i) => (
          flora === "tropical" ? (
            <CoconutPalm3D key={i} position={[tx, 0, -6.5 + (i % 2) * 5.2]} lean={tx < 0 ? 1 : -1} scale={0.95} frame={frame} phase={i * 1.4} />
          ) : (
            <DeciduousTree3D key={i} position={[tx, 0, -6.5 + (i % 2) * 5.2]} scale={1.0} />
          )
        ))}
      </group>
    );
  }

  // 3 & 4. Multi-ring provincial barangay / colonial town / modern urban city community (horizon-continuous roads, zero empty voids)
  const communityMode = isProvincial ? "provincial" : "urban";
  const hasBackWater = waterLayout === "horizon";
  const plan = aerialCommunityLayout({ mode: communityMode, hasFrontWater, hasBackWater, hasGroundRoad });
  const dashCount = Math.floor((ROAD_HORIZON_SPAN - 8) / 3.6);
  return (
    <group>
      {/* Horizon-continuous roads & intersecting cross-avenues (span = ROAD_HORIZON_SPAN so cut ends never show) */}
      {plan.roads.map((rd, ri) => (
        <group key={`rd-${ri}`} position={rd.axis === "x" ? [rd.centerOffset ?? 0, 0.015, rd.pos] : [rd.pos, 0.014, rd.centerOffset ?? 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={rd.axis === "x" ? [rd.span, rd.width] : [rd.width, rd.span]} />
            <SurfaceMaterial kind="matte" color={communityMode === "urban" ? "#3D444E" : "#474E57"} />
          </mesh>
          {rd.dashed && rd.axis === "x" && Array.from({ length: dashCount }, (_, i) => -(rd.span / 2 - 4) + i * 3.6).map((dx, di) => (
            <mesh key={di} rotation={[-Math.PI / 2, 0, 0]} position={[dx, 0.006, 0]}>
              <planeGeometry args={[1.6, 0.14]} />
              <meshBasicMaterial color="#F2C94C" />
            </mesh>
          ))}
          {communityMode === "urban" && rd.axis === "z" && (
            <>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[rd.width / 2 + 0.35, 0.004, 0]} receiveShadow>
                <planeGeometry args={[0.7, rd.span]} />
                <SurfaceMaterial kind="matte" color="#B8BFC7" />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-(rd.width / 2 + 0.35), 0.004, 0]} receiveShadow>
                <planeGeometry args={[0.7, rd.span]} />
                <SurfaceMaterial kind="matte" color="#B8BFC7" />
              </mesh>
            </>
          )}
        </group>
      ))}
      {/* Multi-ring community houses or commercial/civic city blocks */}
      {plan.buildings.map((b, i) =>
        communityMode === "provincial" ? (
          <DetailedHouse3D key={`b-${i}`} b={b} winCol={winCol} />
        ) : (
          <DetailedCityBlock3D key={`b-${i}`} b={b} facade={i % 2 === 0 ? cityFacadeA : cityFacadeB} winCol={winCol} />
        ),
      )}
      {/* Community / avenue trees (urban trees sit in concrete sidewalk planter boxes) */}
      {plan.trees.map((tr, i) => (
        <group key={`tr-${i}`} position={[tr.x, 0, tr.z]}>
          {communityMode === "urban" && (
            <>
              <InkBox size={[0.88, 0.24, 0.88]} position={[0, 0.12, 0]} color="#94A3B8" castShadow={false} />
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.245, 0]}>
                <planeGeometry args={[0.72, 0.72]} />
                <meshBasicMaterial color="#4A372B" />
              </mesh>
            </>
          )}
          {flora === "tropical" ? (
            <CoconutPalm3D position={[0, communityMode === "urban" ? 0.2 : 0, 0]} lean={tr.lean} scale={tr.scale} frame={frame} phase={i * 1.1} />
          ) : (
            <DeciduousTree3D position={[0, communityMode === "urban" ? 0.2 : 0, 0]} scale={tr.scale} />
          )}
        </group>
      ))}
      {/* Roadside sculpted sedans along inner avenues (reuses cached SedanCar3D instead of box stubs) */}
      {plan.parkedCars.map((c, i) => (
        <group key={`pc-${i}`} position={[c.x, 0, c.z]} rotation={[0, c.rotY, 0]} scale={0.34}>
          <SedanCar3D color={c.color} />
        </group>
      ))}
    </group>
  );
};

export const Environment3D: React.FC<{
  ground?: Scene3dSpec["ground"];
  water?: Scene3dSpec["water"];
  enclosure?: Scene3dSpec["enclosure"];
  backdrop?: Scene3dSpec["backdrop"];
  weather?: Scene3dSpec["weather"];
  lighting: Scene3dSpec["lighting"];
  lightingTo?: Scene3dSpec["lighting"];
  lightingPct?: number;
  era?: Scene3dSpec["era"];
  accentColor?: string;
  envPalette?: Scene3dSpec["envPalette"];
  aerialInfrastructure?: boolean;
  isShowcaseShot?: boolean;
  focusPoint?: readonly [number, number, number];
  frame: number;
}> = ({ ground: groundSpec, water, enclosure, backdrop, weather, lighting, lightingTo, lightingPct = 0, era, accentColor, envPalette, aerialInfrastructure, isShowcaseShot = false, focusPoint, frame }) => {
  const { shadingMode } = useRenderStyle();
  const mood = lightingTo ? blendLightMood(lighting, lightingTo, lightingPct, shadingMode) : moodFor(lighting, shadingMode);
  const cloudDrift = (frame * 0.012) % 18;
  const isPreModern = era === "ancient" || era === "medieval" || era === "renaissance";
  const isRoom = enclosure?.type === "room" || (enclosure === undefined && Boolean(envPalette?.wallColor));
  const isFluid = enclosure?.type === "fluid";
  const isVessel = enclosure?.type === "vessel";
  const isSpace = enclosure?.type === "space";
  const isUnderwater = enclosure?.type === "underwater" || groundSpec?.kind === "seabed";
  const isCarInterior = enclosure?.type === "car-interior";
  const isAircraftInterior = enclosure?.type === "aircraft-interior";
  const isCockpit = enclosure?.type === "cockpit";
  const isTrainInterior = enclosure?.type === "train-interior";
  const isBusInterior = enclosure?.type === "bus-interior";
  const isVehicleInterior = isCarInterior || isAircraftInterior || isCockpit || isTrainInterior || isBusInterior;
  const isAbyss = isUnderwater && (lighting === "night" || lighting === "noir");
  // No ground means a microscopic world, unless the whole floor is open sea (`water.layout: "full"`).
  const isMicro = isFluid || isVessel || (groundSpec?.kind === "none" && water?.layout !== "full") || groundSpec?.kind === "tissue";
  const isOutdoor = !isRoom && !isFluid && !isVessel && !isSpace && !isUnderwater && !isVehicleInterior;

  const skyZenith = envPalette?.skyTop ?? (isSpace ? "#030712" : isUnderwater ? (isAbyss ? "#020A17" : "#1CA3C8") : isFluid ? "#0A1E36" : isVessel ? "#3A0A14" : mood.skyZenith);
  const skyHorizon = envPalette?.skyBottom ?? (isSpace ? "#0F172A" : isUnderwater ? (isAbyss ? "#031224" : "#0A4C6E") : isFluid ? "#133B5C" : isVessel ? "#5C1220" : mood.skyHorizon);
  const fogColor = envPalette?.fogColor ?? (isSpace ? "#050A18" : isUnderwater ? (isAbyss ? "#020B18" : "#083C5A") : isFluid ? "#102E4A" : isVessel ? "#4A0D1A" : mood.fog);

  const rawGroundKind = groundSpec?.kind ?? (isFluid || isVessel || isSpace || isVehicleInterior ? "none" : isUnderwater ? "seabed" : "cobble");
  // An open sea (`water.layout: "full"`) needs no ground under it: `ground.kind: "none"` still draws the water.
  const openSea = water?.layout === "full" && !isSpace && !isUnderwater;
  const hideGround = (rawGroundKind === "none" && !openSea) || isFluid || isVessel || isSpace || isVehicleInterior;
  const groundKind = GROUND_TEXTURE_KIND[rawGroundKind];
  const groundColor = envPalette?.groundColor ?? groundSpec?.color ?? (isAbyss && rawGroundKind === "seabed" ? "#1E293B" : GROUND_DEFAULT_COLOR[rawGroundKind]);
  const groundAccent = envPalette?.groundAccent ?? groundSpec?.accent ?? "#4A433B";
  const waterLayout = isMicro || isSpace || isUnderwater ? "none" : (water?.layout ?? (envPalette?.waterColor && isOutdoor ? "horizon" : "none"));
  const shallowWater = envPalette?.waterColor ?? water?.shallowColor ?? "#1E88A8";
  const deepWater = water?.deepColor ?? groundAccent ?? (lighting === "noir" || lighting === "night" ? "#0B2942" : "#035388");

  const skyTex = useMemo(
    () =>
      isSpace
        ? (getSpaceDomeTexture(skyZenith, skyHorizon, accentColor ?? "#A855F7") ?? getSkyGradientTexture(skyZenith, skyHorizon, fogColor))
        : isUnderwater
          ? (getUnderwaterDomeTexture(skyZenith, skyHorizon, fogColor) ?? getSkyGradientTexture(skyZenith, skyHorizon, fogColor))
          : isMicro
            ? (getFluidDomeTexture(skyZenith, skyHorizon, fogColor) ?? getSkyGradientTexture(skyZenith, skyHorizon, fogColor))
            : getSkyGradientTexture(skyZenith, skyHorizon, groundColor),
    [isSpace, isUnderwater, isMicro, skyZenith, skyHorizon, fogColor, groundColor, accentColor],
  );
  const groundTex = useMemo(
    () => getGroundTextures(waterLayout === "full" ? "water" : groundKind, groundColor, [96, 96]),
    [waterLayout, groundKind, groundColor],
  );
  const bumpScale = groundKind === "wood" || groundKind === "cobble" ? 0.6 : groundKind === "sand" || groundKind === "dirt" ? 0.35 : 0.25;
  const cityFacadeA = useMemo(() => getFacadeTexture("#475569", mood.litWindows), [mood.litWindows]);
  const cityFacadeB = useMemo(() => getFacadeTexture("#334155", mood.litWindows), [mood.litWindows]);
  const wallBase = enclosure?.wallColor ?? envPalette?.wallColor ?? "#D8D2C5";
  const wallTrim = enclosure?.trimColor ?? groundAccent ?? accentColor ?? "#4A433B";
  const wallTex = useMemo(() => getWallPanelTexture(wallBase, wallTrim), [wallBase, wallTrim]);

  const envRigKind: EnvRigKind = isSpace
    ? "space"
    : isUnderwater || isMicro
      ? "underwater"
      : isRoom || isVehicleInterior
        ? "indoor"
        : "outdoor";
  const pctBucket = lightingTo ? Math.round(Math.max(0, Math.min(1, lightingPct)) * 4) : 0;
  const envCacheKey = `${shadingMode}|${envRigKind}|${lighting}|${lightingTo ?? ""}|${pctBucket}|${skyZenith}|${skyHorizon}|${groundColor}`;

  const shadowFrustum = shadowFrustumFor({
    isShowcase: isShowcaseShot,
    isRoom: isRoom || isVehicleInterior,
    isAerial: aerialInfrastructure,
    focusPoint,
  });
  const keyTarget = useMemo(() => new THREE.Object3D(), []);
  keyTarget.position.set(shadowFrustum.center[0], shadowFrustum.center[1], shadowFrustum.center[2]);
  keyTarget.updateMatrixWorld();

  const rawKeyPos: [number, number, number] =
    shadingMode === "pbr" && (isRoom || isVehicleInterior)
      ? [mood.keyPos[0] * 0.9, Math.min(mood.keyPos[1], 10), Math.max(mood.keyPos[2], 6)]
      : mood.keyPos;
  const keyPos: [number, number, number] = [
    rawKeyPos[0] + shadowFrustum.center[0],
    rawKeyPos[1],
    rawKeyPos[2] + shadowFrustum.center[2],
  ];
  const hemiIntensity =
    shadingMode === "pbr" && (isRoom || isVehicleInterior)
      ? mood.ambientIntensity * 0.82
      : mood.ambientIntensity;

  return (
    <>
      <MoodEnvironment
        cacheKey={envCacheKey}
        kind={envRigKind}
        mood={mood}
        skyZenith={skyZenith}
        skyHorizon={skyHorizon}
        groundColor={groundColor}
      />
      <color attach="background" args={[skyHorizon]} />
      <fog attach="fog" args={isSpace ? [fogColor, 32, 90] : isUnderwater ? [fogColor, 7, 28] : isMicro ? [fogColor, 6, 26] : aerialInfrastructure ? [fogColor, 26, 66] : [fogColor, 16, 46]} />

      {/* Smooth illustrated sky gradient dome */}
      <mesh scale={[-1, 1, 1]}>
        <sphereGeometry args={[55, 24, 16]} />
        <meshBasicMaterial map={skyTex} side={THREE.BackSide} depthWrite={false} fog={false} />
      </mesh>

      <hemisphereLight args={[mood.ambient, groundColor, hemiIntensity]} />
      <primitive object={keyTarget} />
      <directionalLight
        position={keyPos}
        target={keyTarget}
        intensity={mood.keyIntensity}
        color={mood.key}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={shadowFrustum.bias}
        shadow-normalBias={shadowFrustum.normalBias}
        shadow-radius={shadowFrustum.radius}
        shadow-camera-near={shadowFrustum.near}
        shadow-camera-far={shadowFrustum.far}
        shadow-camera-left={-shadowFrustum.halfSize}
        shadow-camera-right={shadowFrustum.halfSize}
        shadow-camera-top={shadowFrustum.halfSize}
        shadow-camera-bottom={-shadowFrustum.halfSize}
      />
      <directionalLight position={[-10, 8, 4]} intensity={mood.fillIntensity} color={mood.fill} />
      <directionalLight position={[0, 7.5, -12]} intensity={mood.rimIntensity} color={mood.rim} />
      {shadingMode === "pbr" && isShowcaseShot && (
        <directionalLight
          position={[-rawKeyPos[0] * 0.65, 5.5, -rawKeyPos[2] * 0.7]}
          intensity={0.55}
          color={mood.rim}
        />
      )}
      {accentColor && <pointLight position={[0, 5.5, 4]} intensity={0.85} distance={18} color={accentColor} />}

      {/* Modular Ground & Water */}
      {hideGround ? null : waterLayout === "full" ? (
        <Water3D
          baseY={WATER_LAYOUT_METRICS.full.waterY}
          shallowColor={shallowWater}
          deepColor={deepWater}
          frame={frame}
          amp={water?.waveAmp ?? 0.08}
          foamWidth={64}
        />
      ) : (
        <>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[
              0,
              0,
              waterLayout === "ocean-front" || waterLayout === "river-bank"
                ? -23.7
                : waterLayout === "horizon"
                  ? 20
                  : 0,
            ]}
            receiveShadow
          >
            <planeGeometry
              args={
                waterLayout === "ocean-front" || waterLayout === "river-bank"
                  ? [ROAD_HORIZON_SPAN, 56.6]
                  : waterLayout === "horizon"
                    ? [ROAD_HORIZON_SPAN, 56]
                    : [ROAD_HORIZON_SPAN, ROAD_HORIZON_SPAN]
              }
            />
            <SurfaceMaterial
              color={groundColor}
              kind={groundKind === "wood" ? "wood" : groundKind === "cobble" || groundKind === "asphalt" ? "stone" : groundKind === "grass" ? "foliage" : "matte"}
              map={groundTex.map}
              bumpMap={groundTex.bumpMap ?? undefined}
              bumpScale={bumpScale}
              proceduralMaps={false}
            />
          </mesh>
          {/* Optional non-tiled city road strip (horizon-continuous dashed yellow centerline + white shoulders + concrete curbs) */}
          {isOutdoor && groundSpec?.road && (
            <group position={[0, 0.012, -1.9]}>
              {/* Dark charcoal road surface */}
              <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                <planeGeometry args={[ROAD_HORIZON_SPAN, 4.0]} />
                <SurfaceMaterial color="#363B44" kind="stone" />
              </mesh>
              {/* Single dashed golden-yellow centerline across the full horizon span */}
              {Array.from({ length: Math.floor((ROAD_HORIZON_SPAN - 4) / 2.0) }, (_, i) => -(ROAD_HORIZON_SPAN / 2 - 2) + i * 2.0).map((dx, i) => (
                <mesh key={`rd-${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[dx, 0.008, 0]}>
                  <planeGeometry args={[1.0, 0.12]} />
                  <meshBasicMaterial color="#FACC15" />
                </mesh>
              ))}
              {/* White shoulder lines */}
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 1.72]}>
                <planeGeometry args={[ROAD_HORIZON_SPAN, 0.08]} />
                <meshBasicMaterial color="#F8FAFC" />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, -1.72]}>
                <planeGeometry args={[ROAD_HORIZON_SPAN, 0.08]} />
                <meshBasicMaterial color="#F8FAFC" />
              </mesh>
              {/* Raised concrete sidewalk curbs flanking front & back */}
              <InkBox size={[ROAD_HORIZON_SPAN, 0.14, 0.28]} position={[0, 0.06, 2.12]} color="#CBD5E1" castShadow={false} />
              <InkBox size={[ROAD_HORIZON_SPAN, 0.14, 0.28]} position={[0, 0.06, -2.12]} color="#CBD5E1" castShadow={false} />
            </group>
          )}
          {waterLayout === "ocean-front" && (
            <group>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, WATER_LAYOUT_METRICS["ocean-front"].shoreZ]} receiveShadow>
                <planeGeometry args={[96, 1.2]} />
                <SurfaceMaterial kind="matte" color={groundAccent} />
              </mesh>
              <group position={[0, 0, 28]}>
                <Water3D
                  baseY={WATER_LAYOUT_METRICS["ocean-front"].waterY}
                  shallowColor={shallowWater}
                  deepColor={deepWater}
                  frame={frame}
                  amp={water?.waveAmp ?? 0.05}
                  foamZ={-23.2}
                  foamWidth={64}
                />
              </group>
            </group>
          )}
          {waterLayout === "river-bank" && (
            <group>
              <InkBox size={[96, 0.36, 0.5]} position={[0, -0.14, WATER_LAYOUT_METRICS["river-bank"].shoreZ]} color={groundAccent} castShadow={false} />
              <group position={[0, 0, 28]}>
                <Water3D
                  baseY={WATER_LAYOUT_METRICS["river-bank"].waterY}
                  shallowColor={shallowWater}
                  deepColor={deepWater}
                  frame={frame}
                  amp={water?.waveAmp ?? 0.045}
                  foamZ={-23.0}
                  foamWidth={64}
                />
              </group>
            </group>
          )}
          {waterLayout === "horizon" && (
            <group>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, WATER_LAYOUT_METRICS.horizon.shoreZ]} receiveShadow>
                <planeGeometry args={[96, 0.9]} />
                <SurfaceMaterial kind="matte" color={groundAccent} />
              </mesh>
              <group position={[0, 0, -34]}>
                <Water3D
                  baseY={WATER_LAYOUT_METRICS.horizon.waterY}
                  shallowColor={shallowWater}
                  deepColor={deepWater}
                  frame={frame}
                  amp={water?.waveAmp ?? 0.04}
                  foamZ={25.8}
                  foamWidth={64}
                />
              </group>
            </group>
          )}
        </>
      )}

      {/* Outdoor Sky & Clouds (suppressed in groundless microscopic fluid/vessel scenes) */}
      {isOutdoor && !isMicro && <CelestialSky lighting={lighting} frame={frame} />}
      {isOutdoor && !isMicro && (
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

      {/* 360° Twinkling 3D Starfield for Outer Space */}
      {isSpace && <SpaceStarfield3D frame={frame} />}

      {/* Sunlit Volumetric God-Rays for Shallow / Mid Underwater Scenes */}
      {isUnderwater && !isAbyss && <UnderwaterGodRays3D frame={frame} color={accentColor ?? "#7DD3FC"} />}

      {/* Organic Blood Vessel / Airway Tunnel Enclosure */}
      {isVessel && (
        <VesselTunnel3D
          radius={enclosure?.radius ?? 6.5}
          wallColor={enclosure?.wallColor ?? envPalette?.wallColor ?? "#8F1D2C"}
          trimColor={enclosure?.trimColor ?? "#B93245"}
          pulseRate={enclosure?.pulseRate ?? 1}
          frame={frame}
        />
      )}

      {/* In-Car, Aircraft Passenger Cabin & Flight-Deck Cockpit Enclosures */}
      {isCarInterior && (
        <CarInterior3D
          lighting={lighting}
          wallColor={enclosure?.wallColor ?? envPalette?.wallColor}
          trimColor={enclosure?.trimColor}
          frame={frame}
        />
      )}
      {isAircraftInterior && (
        <AircraftInterior3D
          lighting={lighting}
          wallColor={enclosure?.wallColor ?? envPalette?.wallColor}
          trimColor={enclosure?.trimColor}
          frame={frame}
        />
      )}
      {isCockpit && (
        <Cockpit3D
          lighting={lighting}
          wallColor={enclosure?.wallColor ?? envPalette?.wallColor}
          frame={frame}
        />
      )}
      {isTrainInterior && (
        <TrainInterior3D
          lighting={lighting}
          wallColor={enclosure?.wallColor ?? envPalette?.wallColor}
          trimColor={enclosure?.trimColor}
          frame={frame}
        />
      )}
      {isBusInterior && (
        <BusInterior3D
          lighting={lighting}
          wallColor={enclosure?.wallColor ?? envPalette?.wallColor}
          trimColor={enclosure?.trimColor}
          frame={frame}
        />
      )}

      {/* Modular Indoor Room Enclosure */}
      {isRoom && (
        <group position={[0, 0, -8.5]}>
          {/* Back wall + left & right return walls so wide/angled cameras never see sky */}
          <InkBox size={[26, 9.6, 0.5]} position={[0, 4.8, 0]} color={wallBase} map={wallTex} castShadow={false} />
          <InkBox size={[26, 0.3, 0.68]} position={[0, 0.15, 0.08]} color={wallTrim} castShadow={false} />
          <InkBox size={[0.5, 9.6, 18.5]} position={[-13, 4.8, 9]} color={wallBase} map={wallTex} castShadow={false} />
          <InkBox size={[0.68, 0.3, 18.5]} position={[-12.92, 0.15, 9]} color={wallTrim} castShadow={false} />
          <InkBox size={[0.5, 9.6, 18.5]} position={[13, 4.8, 9]} color={wallBase} map={wallTex} castShadow={false} />
          <InkBox size={[0.68, 0.3, 18.5]} position={[12.92, 0.15, 9]} color={wallTrim} castShadow={false} />
          {(enclosure?.archStyle === "columns" || enclosure?.archStyle === "roman" || enclosure?.archStyle === "gothic") && (
            <group>
              {[-7.5, -4.5, -1.5, 1.5, 4.5, 7.5].map((cx, i) => (
                <group key={i} position={[cx, 0, 0.48]}>
                  <InkBox size={[0.85, 0.42, 0.85]} position={[0, 0.21, 0]} color={wallTrim} />
                  <mesh position={[0, 3.8, 0]} castShadow receiveShadow>
                    <cylinderGeometry args={[0.28, 0.34, 6.8, 12]} />
                    <SurfaceMaterial kind="matte" color={wallBase} />
                  </mesh>
                  <InkBox size={[0.9, 0.38, 0.9]} position={[0, 7.25, 0]} color={wallTrim} />
                </group>
              ))}
              {enclosure.archStyle === "roman" && [-6.0, -3.0, 0, 3.0, 6.0].map((ax, i) => (
                <mesh key={i} position={[ax, 6.2, 0.48]}>
                  <torusGeometry args={[1.5, 0.22, 8, 16, Math.PI]} />
                  <SurfaceMaterial kind="matte" color={wallTrim} />
                </mesh>
              ))}
              {enclosure.archStyle === "gothic" && [-6.0, -3.0, 0, 3.0, 6.0].map((ax, i) => (
                <group key={i} position={[ax, 7.25, 0.48]}>
                  {/* Pointed lancet arch ribs meeting at a Gothic apex */}
                  <InkBox size={[1.82, 0.32, 0.36]} position={[-0.74, 0.56, 0]} rotation={[0, 0, 0.62]} color={wallTrim} castShadow={false} />
                  <InkBox size={[1.82, 0.32, 0.36]} position={[0.74, 0.56, 0]} rotation={[0, 0, -0.62]} color={wallTrim} castShadow={false} />
                  <InkBox size={[0.34, 0.44, 0.42]} position={[0, 1.18, 0]} color={wallTrim} castShadow={false} />
                </group>
              ))}
            </group>
          )}
          {enclosure?.windows && enclosure.windows !== "none" && (
            <InteriorWindows3D
              style={enclosure.windows}
              lighting={lighting}
              era={era}
              archStyle={enclosure.archStyle}
              backdrop={backdrop}
              weather={weather}
              wallTrim={wallTrim}
              accentColor={accentColor}
              skyTop={envPalette?.skyTop}
              skyBottom={envPalette?.skyBottom}
            />
          )}
          {enclosure?.ceiling === "beamed" && [-6, -2, 2, 6].map((bx, i) => (
            <InkBox key={i} size={[0.45, 0.45, 8]} position={[bx, 8.6, 3.6]} color={wallTrim} castShadow={false} />
          ))}
          {enclosure?.ceiling === "flat" && (
            <InkBox size={[26, 0.4, 9]} position={[0, 9.2, 4]} color={wallTrim} castShadow={false} />
          )}
          {enclosure?.ceiling === "vaulted" && (
            <group>
              {/* Ribbed barrel-vault transverse arches + upper vault shell */}
              {[0.5, 3.2, 5.9, 8.6].map((vz, i) => (
                <mesh key={i} position={[0, 7.6, vz]} scale={[1, 0.24, 1]}>
                  <torusGeometry args={[12.8, 0.32, 8, 24, Math.PI]} />
                  <SurfaceMaterial kind="matte" color={wallTrim} />
                </mesh>
              ))}
              <InkBox size={[26, 0.36, 10]} position={[0, 10.6, 4.5]} color={wallBase} castShadow={false} />
            </group>
          )}
        </group>
      )}

      {/* Underground cross-section earth cutaway diorama (soil strata framing recessed bunker/tunnel) */}
      {enclosure?.cutaway === "underground" && (
        <group position={[0, 0, 1.8]}>
          {/* Top surface topsoil & grass/mud crust above the subterranean chamber */}
          <InkBox size={[22, 0.55, 3.4]} position={[0, 5.15, -1.6]} color={groundColor} castShadow={false} />
          <InkBox size={[22, 1.15, 3.3]} position={[0, 4.3, -1.6]} color="#A1622D" castShadow={false} />
          {/* Left and right layered clay/sandstone earth flanks */}
          <InkBox size={[7.2, 4.8, 3.2]} position={[-7.8, 2.0, -1.6]} color="#8C5327" castShadow={false} />
          <InkBox size={[7.2, 4.8, 3.2]} position={[7.8, 2.0, -1.6]} color="#8C5327" castShadow={false} />
          {/* Deep bedrock stratum below floor */}
          <InkBox size={[22, 1.6, 3.3]} position={[0, -0.82, -1.6]} color="#57473A" castShadow={false} />
          {/* Exposed timber shoring beams framing the cutaway opening */}
          <InkBox size={[8.6, 0.28, 0.32]} position={[0, 3.72, -0.02]} color="#5C3A21" castShadow={false} />
          <InkBox size={[0.28, 3.85, 0.32]} position={[-4.18, 1.85, -0.02]} color="#5C3A21" castShadow={false} />
          <InkBox size={[0.28, 3.85, 0.32]} position={[4.18, 1.85, -0.02]} color="#5C3A21" castShadow={false} />
          {/* Warm subterranean hanging bulb with cord connected to the overhead timber beam */}
          <mesh position={[0, 3.56, -0.4]}>
            <cylinderGeometry args={[0.015, 0.015, 0.36, 8]} />
            <SurfaceMaterial kind="matte" color="#1E293B" />
          </mesh>
          <mesh position={[0, 3.35, -0.4]}>
            <sphereGeometry args={[0.12, 10, 8]} />
            <meshBasicMaterial color="#FDE68A" />
          </mesh>
          <pointLight position={[0, 3.1, -0.4]} intensity={2.4} distance={10} color="#FCD34D" />
        </group>
      )}

      {/* Modular Outdoor Backdrops */}
      {isOutdoor && backdrop === "mountains" && <MountainRange3D flora={envPalette?.flora} />}
      {isOutdoor && backdrop === "skyline" && (
        <group position={[0, 0, -11]}>
          {[
            { x: -7.5, h: 6.2, w: 2.3, spire: false, step: true, z: 0 },
            { x: -4.6, h: 8.6, w: 2.2, spire: true, step: true, z: -1.6 },
            { x: -1.7, h: 7.4, w: 2.4, spire: false, step: false, z: -0.8 },
            { x: 1.7, h: 9.8, w: 2.2, spire: true, step: true, z: -1.4 },
            { x: 4.7, h: 6.8, w: 2.3, spire: false, step: true, z: -0.4 },
            { x: 7.6, h: 8.2, w: 2.3, spire: false, step: false, z: -1.8 },
          ].map((b, i) => {
            const col = i % 3 === 0 ? "#475569" : i % 3 === 1 ? "#334155" : "#3B4A62";
            const accent = i % 2 === 0 ? "#64748B" : "#1E293B";
            return (
              <group key={i} position={[b.x, 0, b.z]}>
                {/* Ground podium base */}
                <InkBox size={[b.w + 0.24, 1.1, b.w + 0.24]} position={[0, 0.55, 0]} color="#1E293B" />
                {/* Main curtain-wall shaft */}
                <InkBox size={[b.w, b.h, b.w]} position={[0, b.h / 2, 0]} color={col} map={i % 2 ? cityFacadeA : cityFacadeB} />
                {/* Architectural cornice ledge */}
                <InkBox size={[b.w + 0.18, 0.22, b.w + 0.18]} position={[0, b.h + 0.11, 0]} color={accent} />
                {/* Stepped crown setback + optional spire */}
                {b.step && (
                  <InkBox size={[b.w * 0.68, 0.95, b.w * 0.68]} position={[0, b.h + 0.68, 0]} color={col} map={cityFacadeA} />
                )}
                {b.spire && (
                  <>
                    <InkBox size={[b.w * 0.36, 0.7, b.w * 0.36]} position={[0, b.h + 1.48, 0]} color={accent} />
                    <InkBox size={[0.1, 1.5, 0.1]} position={[0, b.h + 2.55, 0]} color="#94A3B8" castShadow={false} />
                  </>
                )}
              </group>
            );
          })}
        </group>
      )}
      {isOutdoor && backdrop === "town" && (
        <group position={[0, 0, -10]}>
          {!isPreModern ? (
            /* Vintage / modern urban town street with mid-rise concrete/stucco shopfronts, awnings, and lit windows */
            [-6.6, -3.4, -0.2, 3.0, 6.2].map((x, i) => {
              const h = 3.2 + (i % 3) * 0.85;
              const wallC = ["#D6C7B2", "#C4B299", "#B8C2CC", "#D2BEA6", "#C8B8A4"][i]!;
              const awningC = ["#B83B2E", "#2563EB", "#2A9D8F", "#D97706", "#334155"][i]!;
              const winCol = lighting === "night" || lighting === "noir" ? "#FDE68A" : "#334155";
              return (
                <group key={i} position={[x, 0, -(i % 2) * 1.1]}>
                  <InkBox size={[2.6, h, 2.1]} position={[0, h / 2, 0]} color={wallC} />
                  {/* Roof parapet & cornice */}
                  <InkBox size={[2.76, 0.22, 2.26]} position={[0, h + 0.11, 0]} color="#475569" />
                  {/* Ground shopfront doorway + colored awning */}
                  <InkBox size={[0.72, 1.15, 0.08]} position={[0, 0.58, 1.07]} color="#1E293B" castShadow={false} />
                  <InkBox size={[2.3, 0.26, 0.42]} position={[0, 1.38, 1.18]} rotation={[0.25, 0, 0]} color={awningC} castShadow={false} />
                  {/* Upper story twin windows */}
                  {([-0.62, 0.62] as const).map((wx, wi) => (
                    <InkBox key={wi} size={[0.48, 0.62, 0.08]} position={[wx, h - 0.85, 1.07]} color={winCol} castShadow={false} />
                  ))}
                </group>
              );
            })
          ) : envPalette?.flora === "tropical" ? (
            /* Tropical coastal stilt nipa / bamboo huts */
            [-6.4, -3.2, 0.0, 3.2, 6.2].map((x, i) => {
              const stiltH = 0.85 + (i % 2) * 0.2;
              const bodyH = 1.65 + (i % 3) * 0.25;
              const wallC = ["#C6A97A", "#B89868", "#C2A170", "#B59464", "#CAAE80"][i]!;
              const thatchC = i % 2 === 0 ? "#7C582B" : "#6B4A22";
              return (
                <group key={i} position={[x, 0, -(i % 2) * 1.1]}>
                  {/* Bamboo stilts */}
                  {[-0.95, 0.95].map((sx, si) => (
                    <InkBox key={si} size={[0.16, stiltH, 0.16]} position={[sx, stiltH / 2, 0.75]} color="#6E4A24" castShadow={false} />
                  ))}
                  {/* Woven bamboo body + doorway */}
                  <InkBox size={[2.25, bodyH, 1.8]} position={[0, stiltH + bodyH / 2, 0]} color={wallC} />
                  <InkBox size={[0.56, 0.95, 0.08]} position={[0, stiltH + 0.48, 0.92]} color="#3E2A1A" castShadow={false} />
                  {/* Steeply pitched nipa thatch roof */}
                  <Inked>
                    <mesh position={[0, stiltH + bodyH + 0.78, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                      <coneGeometry args={[2.05, 1.6, 4]} />
                      <SurfaceMaterial kind="matte" color={thatchC} />
                    </mesh>
                  </Inked>
                </group>
              );
            })
          ) : envPalette?.flora === "arid" ? (
            /* Arid mudbrick / adobe town with flat parapets and domes */
            [-6.6, -3.4, -0.2, 3.0, 6.0].map((x, i) => {
              const h = 2.4 + (i % 3) * 0.65;
              const c = ["#D4B48C", "#C7A277", "#BA9368", "#D9BC96", "#C29C72"][i]!;
              return (
                <group key={i} position={[x, 0, -(i % 2) * 1.2]}>
                  <InkBox size={[2.5, h, 2.1]} position={[0, h / 2, 0]} color={c} />
                  <InkBox size={[2.62, 0.24, 2.22]} position={[0, h + 0.12, 0]} color="#A88258" castShadow={false} />
                  <InkBox size={[0.58, 1.1, 0.08]} position={[0, 0.55, 1.07]} color="#3B291E" castShadow={false} />
                  {i % 2 === 1 && (
                    <Inked>
                      <mesh position={[0, h + 0.2, 0]} castShadow>
                        <sphereGeometry args={[0.92, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
                        <SurfaceMaterial kind="matte" color="#E2C7A4" />
                      </mesh>
                    </Inked>
                  )}
                </group>
              );
            })
          ) : (
            /* Temperate / European stone & stucco town with pitched tile roofs */
            [-6.6, -3.5, -0.4, 2.8, 5.8].map((x, i) => {
              const h = 2.6 + (i % 3) * 0.65;
              const c = ["#BFA98B", "#B39B7D", "#A68E72", "#C4B094", "#AE9678"][i]!;
              return (
                <group key={i} position={[x, 0, -(i % 2) * 1.2]}>
                  <InkBox size={[2.5, h, 2.1]} position={[0, h / 2, 0]} color={c} />
                  <InkBox size={[0.62, 1.15, 0.08]} position={[0, 0.58, 1.07]} color="#4A372B" castShadow={false} />
                  <InkBox size={[0.42, 0.52, 0.08]} position={[0, h - 0.85, 1.07]} color={lighting === "night" || lighting === "noir" ? "#D99B38" : "#3E3228"} castShadow={false} />
                  <Inked>
                    <mesh position={[0, h + 0.55, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                      <coneGeometry args={[2.0, 1.15, 4]} />
                      <SurfaceMaterial kind="matte" color={isPreModern ? "#8C3B24" : "#9A3412"} />
                    </mesh>
                  </Inked>
                </group>
              );
            })
          )}
        </group>
      )}
      {isOutdoor && !isMicro && aerialInfrastructure && (
        <AerialCommunity3D
          era={era}
          backdrop={backdrop}
          groundKind={groundKind}
          lighting={lighting}
          waterLayout={waterLayout}
          flora={envPalette?.flora}
          cityFacadeA={cityFacadeA}
          cityFacadeB={cityFacadeB}
          hasGroundRoad={Boolean(groundSpec?.road)}
          frame={frame}
        />
      )}
      {isOutdoor && backdrop === "crystals" && (
        <group position={[0, 0, -10]}>
          {[[-5.2, 4.2, "#38BDF8"], [0, 5.4, "#F4B942"], [5.2, 3.8, "#A855F7"]].map(([fx, fy, col], i) => (
            <group key={i} position={[fx as number, (fy as number) + Math.sin(frame * 0.05 + i) * 0.25, -2]}>
              <mesh>
                <octahedronGeometry args={[1.15, 0]} />
                <SurfaceMaterial kind="matte" color={col as string} emissive={col as string} emissiveIntensity={0.45} />
              </mesh>
            </group>
          ))}
        </group>
      )}
      {isOutdoor && (backdrop === "palms" || envPalette?.flora === "tropical") && (
        <group>
          <CoconutPalm3D position={[-5.4, 0, -5.8]} lean={1} scale={1.08} frame={frame} phase={0.4} />
          <CoconutPalm3D position={[5.6, 0, -6.0]} lean={-1} scale={1.02} frame={frame} phase={1.9} />
          <CoconutPalm3D position={[-2.9, 0, -9.8]} lean={1} scale={0.94} frame={frame} phase={3.1} />
          <CoconutPalm3D position={[3.2, 0, -9.6]} lean={-1} scale={0.96} frame={frame} phase={4.6} />
        </group>
      )}
      {isOutdoor && (backdrop === "forest" || envPalette?.flora === "pine") && backdrop !== "mountains" && (
        <group>
          <PineTree3D position={[-5.4, 0, -6.2]} scale={1.15} />
          <PineTree3D position={[5.6, 0, -6.4]} scale={1.1} />
          <PineTree3D position={[-3.0, 0, -9.6]} scale={1.0} />
          <PineTree3D position={[3.2, 0, -9.8]} scale={1.05} />
        </group>
      )}
      {isOutdoor && envPalette?.flora === "temperate" && backdrop !== "mountains" && (
        <group>
          <DeciduousTree3D position={[-5.4, 0, -6.0]} scale={1.12} />
          <DeciduousTree3D position={[5.6, 0, -6.2]} scale={1.08} />
          <DeciduousTree3D position={[-3.1, 0, -9.5]} scale={0.96} />
          <DeciduousTree3D position={[3.3, 0, -9.7]} scale={1.02} />
        </group>
      )}
      {isOutdoor && envPalette?.flora === "arid" && (
        <group>
          <Cactus3D position={[-5.2, 0, -5.8]} scale={1.08} rotY={0.3} />
          <Cactus3D position={[5.4, 0, -6.2]} scale={1.02} rotY={-0.45} />
          <Cactus3D position={[-2.8, 0, -9.4]} scale={0.92} rotY={0.7} />
          <Cactus3D position={[3.2, 0, -9.6]} scale={0.96} rotY={-0.2} />
          <Inked thickness={0.03}>
            <mesh position={[-4.5, 0.34, -3.2]} scale={[1.25, 0.65, 0.9]} rotation={[0.1, 0.4, 0]} castShadow receiveShadow>
              <dodecahedronGeometry args={[0.58, 0]} />
              <SurfaceMaterial kind="matte" color="#B88A5E" />
            </mesh>
            <mesh position={[4.7, 0.28, -3.6]} scale={[1.05, 0.56, 0.85]} rotation={[-0.08, -0.5, 0.1]} castShadow receiveShadow>
              <dodecahedronGeometry args={[0.52, 0]} />
              <SurfaceMaterial kind="matte" color="#A3744A" />
            </mesh>
          </Inked>
        </group>
      )}

      {/* Modular Weather Effects */}
      {weather === "rain" && (
        <group>
          {Array.from({ length: 18 }, (_, i) => {
            const rx = ((i * 1.73) % 10) - 5;
            const rz = ((i * 2.1) % 8) - 3;
            const ry = 7.5 - ((frame * 0.28 + i * 1.1) % 7.5);
            return (
              <mesh key={i} position={[rx, ry, rz]} rotation={[0, 0, 0.14]}>
                <boxGeometry args={[0.025, 0.65, 0.025]} />
                <meshBasicMaterial color="#BAE6FD" transparent opacity={0.45} />
              </mesh>
            );
          })}
        </group>
      )}
      {(weather === "snow" || weather === "ash") && (
        <group>
          {Array.from({ length: 20 }, (_, i) => {
            const rx = ((i * 2.17) % 10) - 5 + Math.sin(frame * 0.05 + i) * 0.35;
            const rz = ((i * 1.91) % 8) - 3;
            const ry = weather === "ash"
              ? ((frame * 0.07 + i * 0.9) % 7.5)
              : 7.5 - ((frame * 0.06 + i * 0.9) % 7.5);
            return (
              <mesh key={i} position={[rx, ry, rz]}>
                <sphereGeometry args={[0.045, 6, 6]} />
                <meshBasicMaterial color={weather === "ash" ? "#F59E0B" : "#F8FAFC"} transparent opacity={0.65} />
              </mesh>
            );
          })}
        </group>
      )}
      {weather === "mist" && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.18, -4]}>
          <planeGeometry args={[28, 16]} />
          <meshBasicMaterial color={fogColor} transparent opacity={0.28} depthWrite={false} />
        </mesh>
      )}
      {(weather === "bubbles" || (isUnderwater && weather !== "none" && weather !== "micro-particles")) && (
        <Bubbles3D frame={frame} dense={weather === "bubbles"} />
      )}
      {(weather === "space-dust" || (isSpace && weather !== "none" && weather !== "micro-particles")) && (
        <SpaceDust3D frame={frame} accent={accentColor ?? "#38BDF8"} />
      )}
      {(weather === "micro-particles" || ((isFluid || isVessel) && weather !== "none")) && (
        <MicroParticles3D
          frame={frame}
          color={isVessel ? "#FDE2E4" : "#BAE6FD"}
          accent={accentColor ?? (isVessel ? "#FB7185" : "#38BDF8")}
          dense={weather === "micro-particles"}
          flowStream={isVessel}
        />
      )}
    </>
  );
};
