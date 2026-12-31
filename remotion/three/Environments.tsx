import { made } from "./realistic/made";
import { GroundDetail } from "./GroundDetail";
import { UNMIRRORED } from "./finish/mirror";
import { groundDetail } from "../lib/groundDetail";
import type { SceneGround } from "../lib/sceneGround";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { useVideoConfig } from "remotion";
import { treesFor } from "../lib/realisticTrees";
import { RealisticWeather } from "./realistic/Weather";
import { Sun } from "./finish/FinishFx";
import { realisticMood, REALISTIC_SKY } from "../lib/realisticLight";
import { onTrack, type TrackLine } from "../lib/realisticTrain";
import { HAZE, RealisticGrass, RealisticGround, RealisticSkyDome, RealisticTrees, TreeCard, type GroundCover } from "./realistic/Outdoors";
import type { Scene3dSpec } from "../../src/script/scriptJson.js";
import {
  getBuildingWallTexture,
  getFacadeTexture,
  getGroundTextures,
  getRoofTexture,
  getSkyGradientTexture,
  getValleyMistTexture,
  getWallPanelTexture,
  type GroundKind,
} from "./textures";
import {
  buildBoulderData,
  buildFoliageCanopyData,
  buildMountainRidgeData,
  buildPineTierData,
  type RidgeStyle,
  type TerrainMeshData,
} from "../lib/terrain3d";
import { blendLightMood, cameraRelativeRimPos, keyDirectionFromAngles, moodFor, shadowFrustumFor, type LightMood } from "../lib/lighting";
import { isZInWater, WATER_LAYOUT_METRICS } from "../lib/worldPlacement";

const SHORELINE_TREE_MARGIN = 0.5;
import { RealisticCity } from "./realistic/City";
import { aerialCommunityLayout, isInsideRoadCorridor, ROAD_HORIZON_SPAN, type AerialBuilding, type AerialCommunityPlan } from "../lib/aerialLayout";
import { Inked } from "./Inked";
import { RealisticHouse } from "./realistic/House";
import { RealisticCactus, RealisticRock } from "./realistic/Desert";
import { RealisticRoom } from "./realistic/Room";
import type { RoomOptions } from "../lib/realisticRoom";
import { getAoWallPlaneGeometry } from "../lib/geo/vertexAo";
import { buildRoomTrimSpecs } from "../lib/geo/trim";
import { useRenderStyle } from "./RenderStyleContext";
import { SurfaceMaterial } from "./materials";
import { Shrub3D } from "./Shrub3D";
import { SedanCar3D } from "./Vehicles3D";
import { Water3D } from "./Water3D";
import { getFluidDomeTexture, getTissueTexture } from "./bioMaterials";
import { getSpaceDomeTexture } from "./spaceMaterials";
import { hash3, heartSqueeze } from "../lib/scienceShapes";
import { redCellGeometry } from "./cellShapes";
import { getGodRayTexture, getUnderwaterDomeTexture } from "./underwaterMaterials";
import { CABIN_OF, RealisticCabin } from "./realistic/Cabins";
import { AircraftInterior3D, BusInterior3D, CarInterior3D, Cockpit3D, TrainInterior3D } from "./VehicleInteriors3D";
import { InteriorWindows3D } from "./InteriorWindows3D";
import { LightShafts3D } from "./LightShafts3D";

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
/** Height of the shared trees at scale 1, as their illustrated drawings stand. */
const TREE_TALL = { coconut: 6.4, pine: 4.2, broad: 4.2 } as const;

const CelestialSky: React.FC<{ lighting: Scene3dSpec["lighting"]; frame: number }> = ({ lighting, frame }) => {
  if (lighting === "day" || lighting === "golden" || lighting === "sunset") {
    const isGolden = lighting === "golden" || lighting === "sunset";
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
  seabed: "#6F7F78",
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
              fog={false}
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
            <sphereGeometry args={[r, 14, 10]} />
            <meshBasicMaterial
              fog={false}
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

/** Red cells carried along the vessel, surging with each heartbeat; slower near the wall. */
const VesselBloodFlow: React.FC<{ radius: number; pulseRate: number; frame: number }> = ({ radius, pulseRate, frame }) => {
  const count = 54, span = 44;
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const t = frame / 30, o = new THREE.Object3D();
    const beat = 60 / 72 / Math.max(0.05, pulseRate);
    // Distance travelled: steady flow plus a surge after each beat (the integral of the pulse).
    const travel = pulseRate <= 0 ? 0 : (t + 0.09 * Math.sin((t / beat) * Math.PI * 2 - 1.6)) * 5 * pulseRate;
    for (let i = 0; i < count; i++) {
      const q = 0.24 + 0.62 * Math.sqrt(hash3(i, 1, 4)), a = hash3(i, 2, 4) * Math.PI * 2;
      const z = ((((hash3(i, 3, 4) * span - travel * (1.15 - q * q * 0.8)) % span) + span) % span) - span + 7;
      const grow = Math.min(1, (7 - z) / 3, (z + span - 7) / 3);
      o.position.set(Math.cos(a) * q * radius, Math.sin(a) * q * radius, z);
      o.rotation.set(1.1 + i + t * 0.5, i * 2.1 + t * 0.35, i * 0.7);
      o.scale.setScalar(Math.max(0.001, grow) * 0.85);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[redCellGeometry(), undefined, count]} frustumCulled={false}>
      <meshStandardMaterial color="#D42A22" emissive="#7A0C0A" emissiveIntensity={0.55} roughness={0.45} />
    </instancedMesh>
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
  const wallTex = useMemo(() => getTissueTexture(wallColor, [6, 22]), [wallColor]);
  const swell = (lag: number) => (pulseRate <= 0 ? 0 : heartSqueeze((frame / 30) * pulseRate - lag));
  const pulse = 1 + 0.03 * swell(0);
  const r = radius * pulse;
  const ringZs = [-46, -40, -34, -28, -22, -16, -10, -4, 2, 8, 14];
  return (
    <group position={[0, 1.5, -2]}>
      {/* Main organic vessel lumen wall (BackSide shaded cylinder oriented along Z) */}
      <mesh position={[0, 0, -28]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
        <cylinderGeometry args={[r, r, 104, 56, 1, true]} />
        <SurfaceMaterial kind="tissue"
          color={wallTex ? "#FFFFFF" : wallColor}
          map={wallTex ?? undefined}
          side={THREE.BackSide}
        />
      </mesh>
      {/* Subtle organic muscular ridges lining the interior wall */}
      {ringZs.map((rz, i) => {
        // The pressure wave runs along the vessel, away from the camera.
        const localPulse = 1 + 0.025 * swell((14 - rz) * 0.004);
        return (
          <mesh key={i} position={[0, 0, rz]} scale={[localPulse, localPulse, 1]}>
            <torusGeometry args={[r * 1.0, 0.2, 12, 56]} />
            <SurfaceMaterial kind="tissue" color={trimColor} />
          </mesh>
        );
      })}
      {/* Closes the far end; fog has already swallowed it, so no disc shows */}
      <mesh position={[0, 0, -79.5]}>
        <circleGeometry args={[radius * 1.3, 32]} />
        <meshBasicMaterial color={trimColor} />
      </mesh>
      <VesselBloodFlow radius={radius} pulseRate={pulseRate} frame={frame} />
      {/* Soft warm interior glow down the tunnel */}
      <pointLight position={[0, 0.4, -8]} intensity={0.9} distance={24} color="#FFD6D6" />
      <pointLight position={[0, 0.2, 4]} intensity={0.65} distance={18} color="#FFE8E0" />
    </group>
  );
};

/** Star brightness groups: count, size in pixels, opacity. Many faint, few bright. */
const STAR_GROUPS: Array<[number, number, number]> = [[1500, 1.6, 0.5], [420, 2.4, 0.8], [70, 3.6, 1]];
const STAR_COLORS = ["#FFFFFF", "#DCE8FF", "#FFF4DC", "#FFE0BE", "#C9DAFF"];

/** Sharp, steady star points centred on the camera. Stars only twinkle through air, so these never do. */
const SpaceStarfield3D: React.FC<{ cameraPos?: readonly [number, number, number] }> = ({ cameraPos }) => {
  const groups = useMemo(
    () =>
      STAR_GROUPS.map(([count], g) => {
        const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), c = new THREE.Color();
        for (let i = 0; i < count; i++) {
          const y = hash3(i, g, 1) * 2 - 1, a = hash3(i, g, 2) * Math.PI * 2, q = Math.sqrt(1 - y * y);
          pos.set([Math.cos(a) * q * 110, y * 110, Math.sin(a) * q * 110], i * 3);
          c.set(STAR_COLORS[Math.floor(hash3(i, g, 3) * STAR_COLORS.length)]!);
          col.set([c.r, c.g, c.b], i * 3);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
        return geo;
      }),
    [],
  );
  return (
    <group position={[cameraPos?.[0] ?? 0, cameraPos?.[1] ?? 0, cameraPos?.[2] ?? 0]}>
      {groups.map((geo, g) => (
        <points key={g} geometry={geo} frustumCulled={false}>
          <pointsMaterial vertexColors size={STAR_GROUPS[g]![1]} sizeAttenuation={false} transparent opacity={STAR_GROUPS[g]![2]} depthWrite={false} fog={false} />
        </points>
      ))}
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
            <meshBasicMaterial color={col} transparent opacity={(0.16 + (i % 3) * 0.06) * Math.min(1, (z + 16) / 2, (-1 - z) / 2)} depthWrite={false} fog={false} />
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
          ? ((((baseZ + 14 - frame * (0.085 + (i % 3) * 0.025)) % 22) + 22) % 22) - 14
          : baseZ + Math.sin(frame * speed * 0.6 + i) * 0.45;
        const r = 0.045 + (i % 5) * 0.025;
        const isRing = i % 5 === 0;
        const col = i % 3 === 0 ? accent : color;
        return (
          <mesh key={i} position={[x, y, z]} rotation={[frame * 0.01 + i, frame * 0.015, 0]}>
            {isRing ? (
              <torusGeometry args={[r * 1.1, r * 0.26, 10, 24]} />
            ) : (
              <sphereGeometry args={[r * 0.7, 16, 12]} />
            )}
            <meshBasicMaterial color={col} transparent opacity={(0.2 + (i % 3) * 0.08) * (flowStream ? Math.max(0, Math.min(1, (z + 14) / 3, (8 - z) / 3)) : 1)} depthWrite={false} fog={false} />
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
  const { look } = useRenderStyle();
  if (look === "realistic") return <group position={position} scale={scale}><TreeCard kind="coconut" tall={TREE_TALL.coconut} flip={position[0] > 0} /></group>;
  return <IllustratedCoconutPalm3D {...{ position, scale, lean, frame, phase }} />;
};

const IllustratedCoconutPalm3D: React.FC<{ position: [number, number, number]; lean?: number; scale?: number; frame: number; phase?: number }> = ({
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
          <SurfaceMaterial kind="bark" color="#7D5029" />
        </mesh>

        {/* Crownshaft + 5 coconuts + 9 continuous arching pinnate fronds */}
        <group position={trunk.crown} rotation={[0, 0, sway]}>
          {/* Fibrous crown heart anchoring all fronds seamlessly */}
          <mesh position={[0, 0.02, 0]} scale={[1, 0.9, 1]} castShadow>
            <sphereGeometry args={[0.22, 10, 8]} />
            <SurfaceMaterial kind="bark" color="#4E381E" />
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
              <SurfaceMaterial kind="bark" color={col as string} />
            </mesh>
          ))}

          {/* Upper tier: 5 sunlit arching fronds */}
          {upperFronds.map((a, fi) => (
            <group key={`u-${fi}`} rotation={[0, a, 0]}>
              <mesh geometry={upperFrondGeo} castShadow>
                <SurfaceMaterial kind="foliage" color={fi % 2 === 0 ? "#249944" : "#2EB353"} side={THREE.DoubleSide} />
              </mesh>
            </group>
          ))}

          {/* Lower tier: 4 deeper-green drooping fronds */}
          {lowerFronds.map((a, fi) => (
            <group key={`l-${fi}`} position={[0, -0.05, 0]} rotation={[0, a, 0]}>
              <mesh geometry={lowerFrondGeo} castShadow>
                <SurfaceMaterial kind="foliage" color={fi % 2 === 0 ? "#187332" : "#1E843B"} side={THREE.DoubleSide} />
              </mesh>
            </group>
          ))}
        </group>
      </Inked>
    </group>
  );
};

/** Layered sculpted 3D alpine pine tree with bark trunk and scalloped evergreen bough tiers. */
const PineTree3D: React.FC<{ position: [number, number, number]; scale?: number }> = ({ position, scale = 1 }) => {
  const { look } = useRenderStyle();
  if (look === "realistic") return <group position={position} scale={scale}><TreeCard kind="pine" tall={TREE_TALL.pine} flip={position[0] > 0} /></group>;
  return <IllustratedPineTree3D {...{ position, scale }} />;
};

const IllustratedPineTree3D: React.FC<{ position: [number, number, number]; scale?: number }> = ({ position, scale = 1 }) => {
  const tier1 = useMemo(() => toBufferGeometry("pine-t1", () => buildPineTierData({ radius: 0.88, height: 1.45, baseHex: "#14532D", tipHex: "#247A43", seed: 11 })), []);
  const tier2 = useMemo(() => toBufferGeometry("pine-t2", () => buildPineTierData({ radius: 0.7, height: 1.25, baseHex: "#166534", tipHex: "#2B8A4E", seed: 23 })), []);
  const tier3 = useMemo(() => toBufferGeometry("pine-t3", () => buildPineTierData({ radius: 0.5, height: 1.0, baseHex: "#1E824C", tipHex: "#3AA364", seed: 37 })), []);
  return (
    <group position={position} scale={[scale, scale, scale]}>
      <Inked thickness={0.025}>
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.1, 0.16, 0.92, 10]} />
          <SurfaceMaterial kind="bark" color="#6B4226" />
        </mesh>
        <mesh geometry={tier1} position={[0, 1.35, 0]} castShadow receiveShadow>
          <SurfaceMaterial kind="foliage" color="#FFFFFF" vertexColors />
        </mesh>
        <mesh geometry={tier2} position={[0, 2.05, 0]} castShadow receiveShadow>
          <SurfaceMaterial kind="foliage" color="#FFFFFF" vertexColors />
        </mesh>
        <mesh geometry={tier3} position={[0, 2.68, 0]} castShadow receiveShadow>
          <SurfaceMaterial kind="foliage" color="#FFFFFF" vertexColors />
        </mesh>
      </Inked>
    </group>
  );
};

/** Broadleaf deciduous tree with bark trunk and noise-displaced vertex-AO foliage clusters. */
const DeciduousTree3D: React.FC<{ position: [number, number, number]; scale?: number }> = ({ position, scale = 1 }) => {
  const { look } = useRenderStyle();
  if (look === "realistic") return <group position={position} scale={scale}><TreeCard kind="broad" tall={TREE_TALL.broad} flip={position[0] > 0} /></group>;
  return <IllustratedDeciduousTree3D {...{ position, scale }} />;
};

const IllustratedDeciduousTree3D: React.FC<{ position: [number, number, number]; scale?: number }> = ({ position, scale = 1 }) => {
  const crownMain = useMemo(() => toBufferGeometry("decid-main", () => buildFoliageCanopyData({ radius: 0.94, baseHex: "#2D6A4F", tipHex: "#52B788", shadowHex: "#153828", seed: 17 })), []);
  const crownLeft = useMemo(() => toBufferGeometry("decid-left", () => buildFoliageCanopyData({ radius: 0.7, baseHex: "#3B8662", tipHex: "#65C48D", shadowHex: "#1B4732", seed: 29 })), []);
  const crownRight = useMemo(() => toBufferGeometry("decid-right", () => buildFoliageCanopyData({ radius: 0.72, baseHex: "#40916C", tipHex: "#74C69D", shadowHex: "#1E4D36", seed: 43 })), []);
  return (
    <group position={position} scale={[scale, scale, scale]}>
      <Inked thickness={0.025}>
        <mesh position={[0, 0.85, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.14, 0.24, 1.72, 10]} />
          <SurfaceMaterial kind="bark" color="#6B4423" />
        </mesh>
        <mesh geometry={crownMain} position={[0, 2.28, 0]} scale={[1.15, 0.96, 1.0]} castShadow receiveShadow>
          <SurfaceMaterial kind="foliage" color="#FFFFFF" vertexColors />
        </mesh>
        <mesh geometry={crownLeft} position={[-0.58, 1.98, 0.22]} scale={[0.92, 0.84, 0.88]} castShadow receiveShadow>
          <SurfaceMaterial kind="foliage" color="#FFFFFF" vertexColors />
        </mesh>
        <mesh geometry={crownRight} position={[0.56, 2.08, -0.18]} scale={[0.9, 0.86, 0.9]} castShadow receiveShadow>
          <SurfaceMaterial kind="foliage" color="#FFFFFF" vertexColors />
        </mesh>
      </Inked>
    </group>
  );
};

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
        <SurfaceMaterial kind="foliage" color="#3D7A4D" />
      </mesh>
      <mesh position={[0, 2.3, 0]} castShadow>
        <sphereGeometry args={[0.17, 8, 6]} />
        <SurfaceMaterial kind="foliage" color="#478C59" />
      </mesh>
      {/* Left arm */}
      <mesh position={[-0.3, 1.15, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.11, 0.12, 0.42, 7]} />
        <SurfaceMaterial kind="foliage" color="#3D7A4D" />
      </mesh>
      <mesh position={[-0.48, 1.52, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.12, 0.78, 7]} />
        <SurfaceMaterial kind="foliage" color="#3D7A4D" />
      </mesh>
      <mesh position={[-0.48, 1.91, 0]} castShadow>
        <sphereGeometry args={[0.11, 7, 6]} />
        <SurfaceMaterial kind="foliage" color="#478C59" />
      </mesh>
      {/* Right arm */}
      <mesh position={[0.28, 1.42, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.1, 0.11, 0.36, 7]} />
        <SurfaceMaterial kind="foliage" color="#3D7A4D" />
      </mesh>
      <mesh position={[0.44, 1.72, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.11, 0.62, 7]} />
        <SurfaceMaterial kind="foliage" color="#3D7A4D" />
      </mesh>
      <mesh position={[0.44, 2.03, 0]} castShadow>
        <sphereGeometry args={[0.1, 7, 6]} />
        <SurfaceMaterial kind="foliage" color="#478C59" />
      </mesh>
    </Inked>
  </group>
);

const terrainGeoCache = new Map<string, THREE.BufferGeometry>();

function toBufferGeometry(cacheKey: string, build: () => TerrainMeshData): THREE.BufferGeometry {
  const hit = terrainGeoCache.get(cacheKey);
  if (hit) return hit;
  const data = build();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(data.positions, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(data.normals, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(data.colors, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(data.uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(data.indices, 1));
  terrainGeoCache.set(cacheKey, geo);
  return geo;
}

/** Sculpted 3D mountain range built from noise-displaced heightfield ridges, slope/elevation vertex shading, and valley mist. */
const MountainRange3D: React.FC<{ flora?: string; fogColor?: string; frame?: number; waterLayout?: string }> = ({
  flora,
  fogColor = "#B8C8D8",
  frame = 0,
  waterLayout = "none",
}) => {
  const style: RidgeStyle =
    flora === "tropical"
      ? "tropical"
      : flora === "temperate"
        ? "temperate"
        : flora === "arid"
          ? "arid"
          : "alpine";

  const farGeo = useMemo(
    () =>
      toBufferGeometry(`mtn-far:${style}:${fogColor}`, () =>
        buildMountainRidgeData({
          width: 48,
          depth: 11,
          maxHeight: style === "alpine" ? 13.5 : 9.8,
          segsX: 44,
          segsZ: 12,
          seed: 31,
          style,
          hazeAmount: 0.42,
          hazeColor: fogColor,
        }),
      ),
    [style, fogColor],
  );

  const heroGeo = useMemo(
    () =>
      toBufferGeometry(`mtn-hero:${style}:${fogColor}`, () =>
        buildMountainRidgeData({
          width: 38,
          depth: 9.5,
          maxHeight: style === "alpine" ? 12.2 : 8.2,
          segsX: 48,
          segsZ: 14,
          seed: 17,
          style,
          hazeAmount: 0.12,
          hazeColor: fogColor,
        }),
      ),
    [style, fogColor],
  );

  const foothillGeo = useMemo(
    () =>
      toBufferGeometry(`mtn-foot:${style}:${fogColor}`, () =>
        buildMountainRidgeData({
          width: 32,
          depth: 7.2,
          maxHeight: style === "arid" ? 3.2 : 3.6,
          segsX: 36,
          segsZ: 10,
          seed: 53,
          style: style === "arid" ? "arid" : style === "tropical" ? "tropical" : "temperate",
          hazeAmount: 0.04,
          hazeColor: fogColor,
        }),
      ),
    [style, fogColor],
  );

  const mistTex = useMemo(() => getValleyMistTexture(fogColor), [fogColor]);
  const mistDrift = Math.sin(frame * 0.008) * 1.4;
  const surfaceKind = style === "temperate" || style === "tropical" ? "foliage" : "rock";

  const isOpenSea = waterLayout === "full";

  return (
    <group
      position={isOpenSea ? [0, -0.5, -88] : [0, 0, 0]}
      scale={isOpenSea ? [3.4, 2.3, 2.2] : [1, 1, 1]}
    >
      {/* 1. Far misty atmospheric ridge band */}
      <mesh geometry={farGeo} position={[0, 0, -34.5]}>
        <SurfaceMaterial kind={surfaceKind} color="#FFFFFF" vertexColors normalScale={0.45} />
      </mesh>

      {/* 2. Mid-valley translucent atmospheric mist ribbon */}
      <mesh position={[mistDrift, 2.8, -29.0]}>
        <planeGeometry args={[42, 5.2]} />
        <meshBasicMaterial map={mistTex} transparent opacity={0.48} depthWrite={false} />
      </mesh>

      {/* 3. Hero sculpted mountain ridge with slope/elevation vertex shading & rock relief */}
      <mesh geometry={heroGeo} position={[0, 0, -25.5]} receiveShadow>
        <SurfaceMaterial kind={surfaceKind} color="#FFFFFF" vertexColors normalScale={0.78} />
      </mesh>

      {/* 4. Low valley mist ribbon separating peaks from foreground foothills */}
      <mesh position={[-mistDrift * 0.8, 1.85, -21.2]}>
        <planeGeometry args={[36, 3.6]} />
        <meshBasicMaterial map={mistTex} transparent opacity={0.34} depthWrite={false} />
      </mesh>

      {/* 5. Rolling foothills anchoring the range into the valley (kept behind midground buildings so churches/cathedrals never clip into hills) */}
      {!isOpenSea && (
        <mesh geometry={foothillGeo} position={[0, -0.08, -19.0]} receiveShadow>
          <SurfaceMaterial kind={style === "arid" ? "rock" : "foliage"} color="#FFFFFF" vertexColors normalScale={0.5} />
        </mesh>
      )}

      {/* 6. Regional evergreen pines & foreground alpine boulders framing valley edges */}
      {style === "alpine" && waterLayout !== "full" && (
        <>
          {[
            [-6.4, 0, -7.8, 1.18],
            [-5.1, 0, -6.2, 0.92],
            [-7.6, 0, -9.2, 1.32],
            [-3.8, 0, -8.8, 0.85],
            [4.2, 0, -8.6, 0.9],
            [5.4, 0, -6.4, 1.05],
            [6.8, 0, -8.0, 1.24],
            [7.9, 0, -9.5, 1.12],
          ]
            .filter(([, , tz]) => !isZInWater(waterLayout, tz!, SHORELINE_TREE_MARGIN))
            .map(([tx, ty, tz, sc], i) => (
              <PineTree3D key={i} position={[tx!, ty!, tz!]} scale={sc!} />
            ))}
          <Inked thickness={0.03}>
            <mesh
              geometry={toBufferGeometry("mtn-boulder-a", () => buildBoulderData({ radius: 0.68, rockHex: "#64748B", mossHex: "#3E6B47", seed: 19 }))}
              position={[-4.6, 0.3, -2.4]}
              scale={[1.1, 0.72, 0.88]}
              rotation={[0.08, 0.5, 0]}
              castShadow
              receiveShadow
            >
              <SurfaceMaterial kind="rock" color="#FFFFFF" vertexColors />
            </mesh>
            <mesh
              geometry={toBufferGeometry("mtn-boulder-b", () => buildBoulderData({ radius: 0.62, rockHex: "#5B6B82", mossHex: "#3A6444", seed: 47 }))}
              position={[4.8, 0.26, -2.8]}
              scale={[1.0, 0.64, 0.9]}
              rotation={[-0.08, -0.4, 0.08]}
              castShadow
              receiveShadow
            >
              <SurfaceMaterial kind="rock" color="#FFFFFF" vertexColors />
            </mesh>
          </Inked>
        </>
      )}
    </group>
  );
};

/** Mood-lit sculpted flat-bottomed cumulus cloud cluster (reacts to key/fill lighting; un-inked in PBR mode). */
const cloudPuffGeoCache = new Map<string, THREE.BufferGeometry>();

function getCloudPuffGeo(topHex: string, bottomHex: string): THREE.BufferGeometry {
  const key = `${topHex}:${bottomHex}`;
  const hit = cloudPuffGeoCache.get(key);
  if (hit) return hit;
  const geo = new THREE.SphereGeometry(1, 14, 10);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  const topCol = new THREE.Color(topHex);
  const botCol = new THREE.Color(bottomHex);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    // Slightly flatten bottom hemisphere for realistic cumulus cloud base
    if (y < 0) pos.setY(i, y * 0.58);
    const t = Math.max(0, Math.min(1, (y + 0.65) / 1.55));
    tmp.copy(botCol).lerp(topCol, t * t * (3 - 2 * t));
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  cloudPuffGeoCache.set(key, geo);
  return geo;
}

const CLOUD_PUFFS: Array<[number, number, number, number, number, number]> = [
  [0.0, 0.28, 0.0, 1.25, 0.96, 0.92],
  [-0.95, 0.06, 0.12, 0.94, 0.72, 0.78],
  [0.98, 0.1, -0.08, 0.98, 0.76, 0.8],
  [-1.72, -0.14, 0.04, 0.68, 0.52, 0.64],
  [1.76, -0.12, 0.06, 0.72, 0.54, 0.66],
  [-0.45, 0.58, -0.14, 0.78, 0.66, 0.68],
  [0.52, 0.52, 0.14, 0.74, 0.62, 0.68],
  [-0.12, -0.08, 0.42, 0.88, 0.58, 0.62],
  [0.34, -0.06, -0.38, 0.84, 0.56, 0.62],
];

const CumulusCloud3D: React.FC<{
  position: [number, number, number];
  scale?: [number, number, number];
  topColor: string;
  bottomColor: string;
  opacity?: number;
}> = ({ position, scale = [1.2, 0.72, 0.8], topColor, bottomColor, opacity = 0.92 }) => {
  const { shadingMode } = useRenderStyle();
  const puffGeo = useMemo(() => getCloudPuffGeo(topColor, bottomColor), [topColor, bottomColor]);
  const body = (
    <group position={position} scale={scale}>
      {CLOUD_PUFFS.map(([px, py, pz, sx, sy, sz], idx) => (
        <mesh key={idx} geometry={puffGeo} position={[px, py, pz]} scale={[sx, sy, sz]}>
          {shadingMode === "pbr" ? (
            <meshStandardMaterial
              vertexColors
              roughness={0.96}
              metalness={0}
              envMapIntensity={0.35}
              transparent={opacity < 0.99}
              opacity={opacity}
            />
          ) : (
            <meshBasicMaterial vertexColors transparent opacity={opacity * 0.9} />
          )}
        </mesh>
      ))}
    </group>
  );
  return shadingMode === "pbr" ? body : <Inked thickness={0.04} creases={false}>{body}</Inked>;
};

const houseRoofCache = new Map<string, THREE.ExtrudeGeometry>();

/** Cached pitched gable roof geometry (base at y = 0, peak at y = h, centered on X/Z). */
function getPitchedGableRoofGeo(w: number, h: number, d: number): THREE.ExtrudeGeometry {
  const key = `${w.toFixed(2)}:${h.toFixed(2)}:${d.toFixed(2)}`;
  const hit = houseRoofCache.get(key);
  if (hit) return hit;
  const hw = w / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0);
  s.lineTo(0, h);
  s.lineTo(hw, 0);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  houseRoofCache.set(key, geo);
  return geo;
}

/** Recessed exterior architectural window with frame, reflective PBR glass, cross muntins, sill, and mood-reactive interior glow. */
const Window3D: React.FC<{
  position: [number, number, number];
  width?: number;
  height?: number;
  lit: boolean;
  frameColor?: string;
}> = ({ position, width = 0.56, height = 0.52, lit, frameColor = "#334155" }) => (
  <group position={position}>
    <InkBox size={[width, height, 0.08]} position={[0, 0, 0]} color={frameColor} kind="wood" castShadow={false} />
    {/* Dark interior recess or warm lit room backing */}
    <mesh position={[0, 0, 0.036]}>
      <planeGeometry args={[width - 0.1, height - 0.1]} />
      {lit ? (
        <meshStandardMaterial color="#FDE68A" emissive="#F59E0B" emissiveIntensity={0.85} roughness={0.6} />
      ) : (
        <meshStandardMaterial {...made("plaster")} color="#182230" roughness={0.9} />
      )}
    </mesh>
    {/* Reflective outer glass pane */}
    <mesh position={[0, 0, 0.044]}>
      <planeGeometry args={[width - 0.1, height - 0.1]} />
      <SurfaceMaterial
        kind="glass"
        color={lit ? "#FEF3C7" : "#93C5FD"}
        transparent
        opacity={lit ? 0.34 : 0.48}
        proceduralMaps={false}
      />
    </mesh>
    {/* Cross muntins */}
    <mesh position={[0, 0, 0.048]}>
      <boxGeometry args={[width - 0.08, 0.028, 0.014]} />
      <SurfaceMaterial kind="wood" color={frameColor} proceduralMaps={false} />
    </mesh>
    <mesh position={[0, 0, 0.048]}>
      <boxGeometry args={[0.028, height - 0.08, 0.014]} />
      <SurfaceMaterial kind="wood" color={frameColor} proceduralMaps={false} />
    </mesh>
    {/* Sunlit stone window sill */}
    <InkBox size={[width + 0.08, 0.07, 0.14]} position={[0, -height / 2 - 0.02, 0.04]} color="#CBD5E1" kind="stone" castShadow={false} />
  </group>
);

/** Realistic procedural residential house with stone foundation, stucco walls, tiled pitched gable roof, reflective windows, porch awning, and doorway. */
const DetailedHouse3D: React.FC<{
  b: AerialBuilding;
  isNight: boolean;
}> = ({ b, isNight }) => {
  const roofH = Math.max(0.85, b.w * 0.38);
  const cast = !b.isOuterRing;
  const realistic = useRenderStyle().look === "realistic";
  const roofGeo = useMemo(() => getPitchedGableRoofGeo(b.w + 0.44, roofH, b.d + 0.42), [b.w, roofH, b.d]);
  const wallTex = useMemo(() => getBuildingWallTexture("stucco", b.wallColor), [b.wallColor]);
  const roofTex = useMemo(() => getRoofTexture("tile", b.roofColor), [b.roofColor]);
  if (realistic) {
    const kind = Math.abs(Math.round(b.x * 7 + b.z * 3)) % 3;
    const style = kind === 0 ? "wooden-house" : "concrete-house";
    return (
      <group position={[b.x, 0, b.z]} rotation={[0, b.rotY, 0]}>
        <RealisticHouse style={style} size={[b.w + 0.7, b.h + roofH + 0.3, b.d + 0.7]} color={b.wallColor} {...(kind === 1 ? { roofColor: b.roofColor } : {})} seed={kind + (b.isOuterRing ? 0 : 3)} far={b.isOuterRing} lit={isNight ? 1 : 0} cast={cast} />
      </group>
    );
  }
  return (
    <group position={[b.x, 0, b.z]} rotation={[0, b.rotY, 0]}>
      {/* Stone foundation plinth */}
      <InkBox size={[b.w + 0.16, 0.22, b.d + 0.16]} position={[0, 0.11, 0]} color="#64748B" kind="stone" castShadow={false} />
      {/* Main textured plastered/stucco house body */}
      <InkBox size={[b.w, b.h, b.d]} position={[0, 0.22 + b.h / 2, 0]} color={b.wallColor} map={wallTex} kind="stucco" castShadow={cast} />
      {/* Overhanging roof eave soffit board */}
      <InkBox size={[b.w + 0.44, 0.1, b.d + 0.42]} position={[0, 0.22 + b.h + 0.03, 0]} color="#334155" kind="wood" castShadow={false} />
      {/* Pitched gabled roof with procedural tile texture + ridge beam */}
      <Inked>
        <mesh geometry={roofGeo} position={[0, 0.22 + b.h + 0.06, 0]} castShadow={cast} receiveShadow>
          <SurfaceMaterial kind="roof-tile" color={b.roofColor} map={roofTex} />
        </mesh>
      </Inked>
      <InkBox size={[0.14, 0.12, b.d + 0.46]} position={[0, 0.22 + b.h + roofH + 0.06, 0]} color="#475569" kind="stone" castShadow={false} />
      {/* Front entry wooden doorway + porch awning + concrete doorstep */}
      <InkBox size={[0.56, 1.02, 0.08]} position={[0, 0.22 + 0.51, b.d / 2 + 0.04]} color="#5C3A21" kind="wood" castShadow={false} />
      <InkBox size={[0.88, 0.1, 0.42]} position={[0, 0.22 + 1.12, b.d / 2 + 0.2]} rotation={[0.2, 0, 0]} color={b.roofColor} kind="roof-tile" castShadow={false} />
      <InkBox size={[0.78, 0.12, 0.34]} position={[0, 0.06, b.d / 2 + 0.17]} color="#94A3B8" kind="stone" castShadow={false} />
      {/* Framed left & right recessed reflective front windows */}
      {([-1, 1] as const).map(side => (
        <Window3D
          key={side}
          position={[side * b.w * 0.3, 0.22 + Math.min(b.h * 0.62, 1.35), b.d / 2 + 0.04]}
          lit={isNight}
        />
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
          <SurfaceMaterial kind="metal" color="#94A3B8" />
        </mesh>
      )}
      {b.rooftop === "penthouse" && (
        <InkBox size={[b.w * 0.56, 0.96, b.d * 0.52]} position={[0, b.h + 0.72, 0]} color="#475569" castShadow={false} />
      )}
    </group>
  );
};

const plans = new Map<string, AerialCommunityPlan>();
/** The same plan object for the same land, so a city is not built again for every frame. */
const communityPlan = (mode: "urban" | "provincial", hasFrontWater: boolean, hasBackWater: boolean, hasGroundRoad: boolean): AerialCommunityPlan => {
  const key = `${mode}|${hasFrontWater}|${hasBackWater}|${hasGroundRoad}`;
  let plan = plans.get(key);
  if (!plan) plans.set(key, (plan = aerialCommunityLayout({ mode, hasFrontWater, hasBackWater, hasGroundRoad })));
  return plan;
};

/** Which community a wide shot fills the land with. */
const communityKind = ({ era, backdrop, groundKind, flora }: { era?: Scene3dSpec["era"]; backdrop?: Scene3dSpec["backdrop"]; groundKind: string; flora?: string }) => {
  const isPreColonial = era === "ancient" || era === "medieval";
  const isColonial = era === "renaissance" || era === "early-modern";
  const isNaturalGround = groundKind === "dirt" || groundKind === "grass" || groundKind === "sand";
  const isWilderness =
    isNaturalGround &&
    (backdrop === "forest" ||
      backdrop === "palms" ||
      (backdrop === "mountains" && (flora === "tropical" || flora === "pine" || flora === "temperate")));
  const isProvincial = !isWilderness && !isPreColonial && !isColonial && (backdrop === "mountains" || backdrop === "forest" || backdrop === "palms");
  return { isPreColonial, isColonial, isWilderness, isProvincial };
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
  const realistic = useRenderStyle().look === "realistic";
  const { isPreColonial, isColonial, isWilderness, isProvincial } = communityKind({ era, backdrop, groundKind, flora });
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
        {flankTrees
          .filter(([, tz]) => !isZInWater(waterLayout, tz, SHORELINE_TREE_MARGIN))
          .map(([tx, tz, sc], i) => (
            isTropical && i % 2 === 0 ? (
              <CoconutPalm3D key={`wt${i}`} position={[tx, 0, tz]} lean={tx < 0 ? 1 : -1} scale={sc} frame={frame} phase={i * 0.9} />
            ) : (
              <DeciduousTree3D key={`wt${i}`} position={[tx, 0, tz]} scale={sc} />
            )
          ))}
        {!hasFrontWater && bushes
          .filter(([, bz]) => !isZInWater(waterLayout, bz, SHORELINE_TREE_MARGIN))
          .map(([bx, bz, sc, col], i) => (
          <group key={`wb${i}`} position={[bx, 0, bz]} rotation={[0, i * 1.37, 0]} scale={[sc, sc * 0.82, sc]}>
            <Shrub3D color={col} seed={15 + (i % 4)} />
          </group>
        ))}
        {!hasFrontWater && boulders
          .filter(([, rz]) => !isZInWater(waterLayout, rz, SHORELINE_TREE_MARGIN))
          .map(([rx, rz, sc], i) => realistic ? (
          <RealisticRock key={`wr${i}`} color={i % 2 ? "#77766C" : "#85837A"} size={0.6} seed={11 + (i % 3)} position={[rx, 0, rz]} scale={sc} turn={i * 1.1} />
          ) : (
          <group key={`wr${i}`} position={[rx, 0, rz]} rotation={[0, i * 1.1, 0]} scale={[sc, sc * 0.65, sc]}>
            <Inked>
              <mesh
                geometry={toBufferGeometry(`wrock:${i % 2}`, () => buildBoulderData({ radius: 0.62, rockHex: i % 2 === 0 ? "#6C7268" : "#5D655B", mossHex: "#3C6E3B", seed: 23 + (i % 2) * 19 }))}
                position={[0, 0.34, 0]}
                scale={[1.2, 0.78, 0.95]}
                receiveShadow
              >
                <SurfaceMaterial kind="rock" color="#FFFFFF" vertexColors />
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
                  <SurfaceMaterial kind="bark" color="#5C4430" />
                </mesh>
              </Inked>
            </group>
            <group position={[2.8, 0.16, 9.2]} rotation={[0, -0.42, Math.PI / 2]}>
              <Inked>
                <mesh>
                  <cylinderGeometry args={[0.14, 0.18, 1.9, 8]} />
                  <SurfaceMaterial kind="bark" color="#4F3B2A" />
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
          <SurfaceMaterial kind="rock" color="#A88254" />
        </mesh>
        {huts.map(([hx, hz, rotY, sc], i) => {
          const wallC = i % 2 === 0 ? "#C49E68" : "#B58E58";
          const roofC = i % 3 === 0 ? "#7C582B" : i % 3 === 1 ? "#8A663B" : "#6B4A22";
          if (realistic) return (
            <group key={i} position={[hx, 0, hz]} rotation={[0, rotY, 0]} scale={sc}>
              <RealisticHouse style="nipa-hut" size={[3.4, 4, 3]} color={wallC} seed={i % 3} lit={isNight ? 0.7 : 0} cast={false} />
            </group>
          );
          return (
            <group key={i} position={[hx, 0, hz]} rotation={[0, rotY, 0]} scale={[sc, sc, sc]}>
              {[-0.85, 0.85].map((sx, si) => (
                <InkBox key={si} size={[0.14, 0.95, 0.14]} position={[sx, 0.48, 0.65]} color="#5C3D28" kind="wood" castShadow={false} />
              ))}
              <InkBox size={[2.2, 1.55, 1.8]} position={[0, 1.72, 0]} color={wallC} map={getBuildingWallTexture("bamboo", wallC)} kind="wood" castShadow={false} />
              <InkBox size={[0.52, 0.9, 0.08]} position={[0, 1.4, 0.92]} color="#3E2A1A" kind="wood" castShadow={false} />
              <Inked>
                <mesh geometry={getPitchedGableRoofGeo(2.65, 1.5, 2.25)} position={[0, 2.48, 0]}>
                  <SurfaceMaterial kind="thatch" color={roofC} map={getRoofTexture("thatch", roofC)} />
                </mesh>
              </Inked>
            </group>
          );
        })}
        {/* Surrounding village palms / trees */}
        {([-10.2, -6.8, 6.8, 10.4, -13.6, 13.6] as const).map((tx, i) => {
          const tz = -9.2 + (i % 3) * 3.4;
          if (isZInWater(waterLayout, tz, SHORELINE_TREE_MARGIN)) return null;
          return flora === "tropical" || backdrop === "palms" ? (
            <CoconutPalm3D key={i} position={[tx, 0, tz]} lean={tx < 0 ? 1 : -1} scale={0.95 + (i % 2) * 0.14} frame={frame} phase={i * 1.1} />
          ) : (
            <DeciduousTree3D key={i} position={[tx, 0, tz]} scale={1.0} />
          );
        })}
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
          <SurfaceMaterial kind="stone" color="#847B70" />
        </mesh>
        {([-6.4, 6.4] as const).map((rx, i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[rx, 0.014, 0]} receiveShadow>
            <planeGeometry args={[2.2, 96]} />
            <SurfaceMaterial kind="stone" color="#847B70" />
          </mesh>
        ))}
        {/* Flanking colonial bahay na bato / stucco town houses */}
        {blocks.map(([bx, bz, bw, bh, stoneC, woodC], i) => {
          const roofC = i % 2 === 0 ? "#A44A36" : "#8F3D2B";
          if (realistic) return (
            <group key={i} position={[bx, 0, bz]}>
              <RealisticHouse style="bahay-na-bato" size={[bw + 0.8, bh + 1.35, 3.3]} color={stoneC} seed={i % 2} lit={isNight ? 0.8 : 0} cast={false} />
            </group>
          );
          return (
            <group key={i} position={[bx, 0, bz]}>
              <InkBox size={[bw, bh * 0.48, 2.4]} position={[0, bh * 0.24, 0]} color={stoneC} map={getBuildingWallTexture("stucco", stoneC)} kind="stone" castShadow={false} />
              <InkBox size={[bw + 0.24, bh * 0.52, 2.65]} position={[0, bh * 0.74, 0]} color={woodC} map={getBuildingWallTexture("siding", woodC)} kind="wood" castShadow={false} />
              <InkBox size={[bw * 0.72, 0.75, 0.08]} position={[0, bh * 0.76, 1.35]} color="#EFE6D5" kind="glass" castShadow={false} />
              <Inked>
                <mesh geometry={getPitchedGableRoofGeo(bw + 0.52, 1.35, 3.0)} position={[0, bh, 0]}>
                  <SurfaceMaterial kind="roof-tile" color={roofC} map={getRoofTexture("tile", roofC)} />
                </mesh>
              </Inked>
            </group>
          );
        })}
        {/* Historic pueblo church belfry silhouette on far left */}
        <group position={[-11.2, 0, -14.5]}>
          <InkBox size={[2.6, 6.4, 2.6]} position={[0, 3.2, 0]} color="#D8C7A8" castShadow={false} />
          <InkBox size={[2.2, 1.8, 2.2]} position={[0, 7.3, 0]} color="#C9B696" castShadow={false} />
          <InkBox size={[0.72, 1.05, 0.08]} position={[0, 7.25, 1.12]} color="#3B291E" castShadow={false} />
          <InkBox size={[2.42, 0.2, 2.42]} position={[0, 8.2, 0]} color="#B8A484" castShadow={false} />
          <Inked>
            <mesh position={[0, 8.26, 0]}>
              <sphereGeometry args={[1.08, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <SurfaceMaterial kind="roof-tile" color="#A44A36" />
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
  const plan = communityPlan(communityMode, hasFrontWater, hasBackWater, hasGroundRoad);
  const dashCount = Math.floor((ROAD_HORIZON_SPAN - 8) / 3.6);
  return (
    <group>
      {/* Horizon-continuous roads & intersecting cross-avenues (span = ROAD_HORIZON_SPAN so cut ends never show) */}
      {plan.roads.map((rd, ri) => (
        <group key={`rd-${ri}`} position={rd.axis === "x" ? [rd.centerOffset ?? 0, 0.015, rd.pos] : [rd.pos, 0.014, rd.centerOffset ?? 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={rd.axis === "x" ? [rd.span, rd.width] : [rd.width, rd.span]} />
            <SurfaceMaterial kind="asphalt" color={communityMode === "urban" ? "#3D444E" : "#474E57"} />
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
                <SurfaceMaterial kind={realistic ? "stucco" : "stone"} color={realistic ? "#8E8C86" : "#B8BFC7"} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-(rd.width / 2 + 0.35), 0.004, 0]} receiveShadow>
                <planeGeometry args={[0.7, rd.span]} />
                <SurfaceMaterial kind={realistic ? "stucco" : "stone"} color={realistic ? "#8E8C86" : "#B8BFC7"} />
              </mesh>
            </>
          )}
        </group>
      ))}
      {/* Multi-ring community houses or commercial/civic city blocks */}
      {communityMode === "urban" && realistic && <RealisticCity plan={plan.buildings} lit={isNight ? 0.9 : 0} />}
      {!(communityMode === "urban" && realistic) && plan.buildings.map((b, i) =>
        communityMode === "provincial" ? (
          <DetailedHouse3D key={`b-${i}`} b={b} isNight={isNight} />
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
          <SedanCar3D color={c.color} far />
        </group>
      ))}
    </group>
  );
};

/** Ground kinds with a realistic cover, and its natural colour when the script sets none. */
const COVER_OF: Partial<Record<GroundKind, GroundCover>> = { grass: "grass", dirt: "dirt", sand: "sand", seabed: "sand", asphalt: "asphalt", cobble: "cobble", tile: "tile", wood: "wood" };
const NATURAL_GROUND: Record<GroundCover, string> = { grass: "#5E6B38", dirt: "#7C6549", sand: "#CDB68D", asphalt: "#4B4C4E", cobble: "#87817A", tile: "#A9A196", wood: "#94704B" };

const NO_TRACKS: readonly TrackLine[] = [];
export const Environment3D: React.FC<{
  ground?: Scene3dSpec["ground"];
  water?: Scene3dSpec["water"];
  enclosure?: Scene3dSpec["enclosure"];
  backdrop?: Scene3dSpec["backdrop"];
  weather?: Scene3dSpec["weather"];
  lighting: Scene3dSpec["lighting"];
  lightingTo?: Scene3dSpec["lighting"];
  lightingPct?: number;
  keyAzimuth?: number;
  keyElevation?: number;
  cameraPos?: readonly [number, number, number];
  practicalGlow?: number;
  era?: Scene3dSpec["era"];
  accentColor?: string;
  envPalette?: Scene3dSpec["envPalette"];
  aerialInfrastructure?: boolean;
  isShowcaseShot?: boolean;
  monumentalRadius?: number;
  focusPoint?: readonly [number, number, number];
  /** Things on a room's back wall, which its windows keep clear of. */
  hungOnWall?: RoomOptions["hung"];
  /** Railway tracks, which grass and trees keep clear of. */
  /** What the scene does on its ground, for the small things that lie there. */
  floor?: SceneGround | undefined;
  tracks?: readonly TrackLine[];
  frame: number;
}> = ({ floor, tracks = NO_TRACKS, ground: groundSpec, water, enclosure, backdrop, weather, lighting, lightingTo, lightingPct = 0, keyAzimuth, keyElevation, cameraPos, practicalGlow = 0.18, era, accentColor, envPalette, aerialInfrastructure, isShowcaseShot = false, monumentalRadius = 0, focusPoint, hungOnWall, frame }) => {
  const { look, finish, shadingMode, cameraRelativeRim, architecturalTrim } = useRenderStyle();
  const realistic = look === "realistic";
  const { fps } = useVideoConfig();
  const drawnMood = lightingTo ? blendLightMood(lighting, lightingTo, lightingPct, shadingMode) : moodFor(lighting, shadingMode);
  const nowLighting = lightingTo && lightingPct >= 0.5 ? lightingTo : lighting;
  const baseMood = realistic ? realisticMood(drawnMood, nowLighting) : drawnMood;
  const hasKeyOverride = keyAzimuth !== undefined || keyElevation !== undefined;
  const mood: LightMood = hasKeyOverride
    ? { ...baseMood, keyPos: keyDirectionFromAngles(keyAzimuth ?? 32, keyElevation ?? 48, 18) }
    : baseMood;
  const cloudDrift = (frame * 0.012) % 18;
  const isPreModern = era === "ancient" || era === "medieval" || era === "renaissance";
  const isPrison = enclosure?.type === "prison";
  const isRoom = enclosure?.type === "room" || isPrison || (enclosure === undefined && Boolean(envPalette?.wallColor));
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

  /** The full realistic outdoors replaces the painted sky, ground, clouds and plants. */
  const natural = realistic && isOutdoor && !isMicro;

  const skyZenith = envPalette?.skyTop ?? (isSpace ? "#030712" : isUnderwater ? (isAbyss ? "#020A17" : "#1CA3C8") : isFluid ? "#0A1E36" : isVessel ? "#3A0A14" : mood.skyZenith);
  const skyHorizon = envPalette?.skyBottom ?? (isSpace ? "#0F172A" : isUnderwater ? (isAbyss ? "#031224" : "#0A4C6E") : isFluid ? "#133B5C" : isVessel ? "#5C1220" : mood.skyHorizon);
  const fogColor = envPalette?.fogColor ?? (isSpace ? "#050A18" : isUnderwater ? (isAbyss ? "#020B18" : "#083C5A") : isFluid ? "#102E4A" : isVessel ? "#4A0D1A" : mood.fog);
  const weatherMistTex = useMemo(
    () => (weather === "mist" ? getValleyMistTexture(fogColor) : null),
    [weather, fogColor],
  );

  const rawGroundKind = groundSpec?.kind ?? (isFluid || isVessel || isSpace || isVehicleInterior ? "none" : isUnderwater ? "seabed" : "cobble");
  // An open sea (`water.layout: "full"`) needs no ground under it: `ground.kind: "none"` still draws the water.
  const openSea = water?.layout === "full" && !isSpace && !isUnderwater;
  const hideGround = (rawGroundKind === "none" && !openSea) || isFluid || isVessel || isSpace || isVehicleInterior;
  const groundKind = GROUND_TEXTURE_KIND[rawGroundKind];
  const groundColor = envPalette?.groundColor ?? groundSpec?.color ?? (isAbyss && rawGroundKind === "seabed" ? "#1E293B" : GROUND_DEFAULT_COLOR[rawGroundKind]);
  const groundAccent = envPalette?.groundAccent ?? groundSpec?.accent ?? "#4A433B";
  const waterLayout = isMicro || isSpace || isUnderwater ? "none" : (water?.layout ?? (envPalette?.waterColor && isOutdoor ? "horizon" : "none"));
  const shallowWater = envPalette?.waterColor ?? water?.shallowColor ?? "#1E88A8";
  const deepWater = water?.deepColor ?? (realistic ? "#0E3F52" : groundAccent) ?? (lighting === "noir" || lighting === "night" ? "#0B2942" : "#035388");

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

  const naturalSky = useMemo(() => {
    const s = REALISTIC_SKY[nowLighting];
    return { ...s, zenith: envPalette?.skyTop ?? s.zenith, horizon: envPalette?.skyBottom ?? s.horizon, haze: envPalette?.fogColor ?? s.haze };
  }, [nowLighting, envPalette?.skyTop, envPalette?.skyBottom, envPalette?.fogColor]);
  /** A room or prison cell built in full, for the realistic look. */
  const realRoom: RoomOptions | undefined = realistic && isRoom ? {
    ...(isPrison ? { prison: true } : { house: enclosure?.house }), windows: enclosure?.windows ?? "none", arch: enclosure?.archStyle ?? "none", ceiling: enclosure?.ceiling ?? "none", era,
    wallColor: isPrison && !enclosure?.wallColor && !envPalette?.wallColor ? "#A9A296" : wallBase, trimColor: enclosure?.trimColor, drapeColor: accentColor, trim: architecturalTrim ?? true, hung: hungOnWall,
  } : undefined;
  /** A vehicle's inside built in full, for the realistic look. */
  const cabin = realistic && enclosure ? CABIN_OF[enclosure.type] : undefined;
  /** Indoors by day most light comes through the windows, so the light from the camera's side gives way to it. */
  const roomKey = realRoom && (realRoom.house || realRoom.windows !== "none") ? (naturalSky.dark < 0.3 ? 0.5 : 0.72) : 0.85;
  const roomBackdrop = backdrop && backdrop !== "none" ? backdrop : enclosure?.windows === "panoramic" ? "skyline" : isPreModern || enclosure?.house ? "town" : "none";
  const cover = realistic ? COVER_OF[groundKind] : undefined;
  /** Rain, snow and mist hide what is far off. */
  const murk = weather === "mist" ? 0.22 : weather === "snow" ? 0.35 : weather === "rain" ? 0.5 : 1;
  /** When people have their lamps on. */
  const dusk = lighting === "night" || lighting === "noir" || lighting === "sunset";
  const landColor = cover && groundColor === GROUND_DEFAULT_COLOR[rawGroundKind] ? NATURAL_GROUND[cover] : groundColor;
  const hasRoad = Boolean(groundSpec?.road);
  /** The roads a wide shot adds, so no grass grows through them. */
  const townRoads = useMemo(() => {
    const kind = communityKind({ era, backdrop, groundKind, flora: envPalette?.flora });
    if (!aerialInfrastructure || !natural || waterLayout === "full" || kind.isWilderness) return [];
    const path = (axis: "x" | "z", pos: number, width: number) => ({ axis, pos, width, span: 96, dashed: false });
    if (kind.isPreColonial) return [path("x", -7.8, 1.8)];
    if (kind.isColonial) return [path("x", -9, 2.6), path("z", -6.4, 2.2), path("z", 6.4, 2.2)];
    return aerialCommunityLayout({
      mode: kind.isProvincial ? "provincial" : "urban",
      hasFrontWater: waterLayout === "river-bank" || waterLayout === "ocean-front",
      hasBackWater: waterLayout === "horizon",
      hasGroundRoad: hasRoad,
    }).roads;
  }, [aerialInfrastructure, natural, era, backdrop, groundKind, envPalette?.flora, waterLayout, hasRoad]);
  const bare = useCallback(
    (x: number, z: number) => isZInWater(waterLayout, z, SHORELINE_TREE_MARGIN) || (hasRoad && Math.abs(z + 1.9) < 2.4) || isInsideRoadCorridor(x, z, 0, 0, townRoads, false) || onTrack(tracks, x, z),
    [waterLayout, hasRoad, townRoads, tracks],
  );
  const trees = useMemo(() => {
    if (!natural || backdrop === "crystals") return [];
    const flora = envPalette?.flora;
    const wild = backdrop === "forest" || backdrop === "palms" || (flora !== undefined && flora !== "arid" && flora !== "none");
    const kind = backdrop === "palms" || flora === "tropical" ? "coconut" as const : "broad" as const;
    if (flora === "arid" || flora === "none") return [];
    const all = treesFor(kind, backdrop === "forest" ? 90 : groundKind === "grass" || groundKind === "dirt" ? 46 : 0, z => isZInWater(waterLayout, z, SHORELINE_TREE_MARGIN));
    return (wild ? all : all.filter(p => p.z < -20)).filter(p => !onTrack(tracks, p.x, p.z, 2));
  }, [tracks, natural, backdrop, envPalette?.flora, groundKind, waterLayout]);

  /** Leaves, stones and shells of the cinematic finish. Floors, roads, snow and full sea have none. */
  const bits = useMemo(() => {
    const soil = cover === "grass" || cover === "dirt" ? cover : cover === "sand" ? (waterLayout === "none" ? "sand" : "shore") : undefined;
    if (!finish || !floor || !natural || !soil || weather === "snow" || waterLayout === "full" || backdrop === "crystals") return [];
    const wooded = backdrop === "forest" ? 1 : backdrop === "palms" ? 0.6 : trees.length === 0 ? 0 : envPalette?.flora && envPalette.flora !== "none" ? 0.6 : 0.2;
    return groundDetail({ round: floor.looks, reach: 13, amount: finish.ground_detail, ground: () => ({ soil, trees: wooded }), keepClear: (x, z) => bare(x, z) || floor.keepClear(x, z) });
  }, [finish, floor, natural, cover, waterLayout, weather, backdrop, trees, envPalette?.flora, bare]);

  const envRigKind: EnvRigKind = isSpace
    ? "space"
    : isUnderwater || isMicro
      ? "underwater"
      : isRoom || isVehicleInterior
        ? "indoor"
        : "outdoor";
  const pctBucket = lightingTo ? Math.round(Math.max(0, Math.min(1, lightingPct)) * 4) : 0;
  const keyOverrideTag = hasKeyOverride ? `|k${Math.round(keyAzimuth ?? 32)}:${Math.round(keyElevation ?? 48)}` : "";
  const envCacheKey = `${look}|${shadingMode}|${envRigKind}|${lighting}|${lightingTo ?? ""}|${pctBucket}|${skyZenith}|${skyHorizon}|${groundColor}${keyOverrideTag}`;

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
  const rimPos: [number, number, number] =
    (cameraRelativeRim ?? true) && cameraPos
      ? cameraRelativeRimPos(cameraPos, focusPoint ?? [0, 1, 0], 13, 7.5)
      : [0, 7.5, -12];
  void practicalGlow;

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
      <fog
        attach="fog"
        args={
          isSpace
            ? [fogColor, 32, 90]
            : isUnderwater
              ? [fogColor, 13, 42]
              : isVessel
                ? [fogColor, 13, 46]
                : isMicro
                ? [fogColor, 18, 60]
                : monumentalRadius >= 5
                  ? [fogColor, Math.max(26, monumentalRadius * 3.5), Math.max(82, monumentalRadius * 9.5)]
                  : aerialInfrastructure
                    ? [fogColor, 26, 66]
                    : natural
                      ? [fogColor, HAZE[0] * murk, HAZE[1] * murk]
                      : realRoom
                        ? [fogColor, 40, 160]
                        : [fogColor, 16, 46]
        }
      />

      {/* Smooth illustrated sky gradient dome (always centered on camera and inside camera.far so its outer edge is never clipped) */}
      {natural ? (
        <RealisticSkyDome
          sky={naturalSky}
          sun={mood.keyPos}
          eye={cameraPos ?? [0, 1.6, 8]}
          t={frame / fps}
          clear={weather === "mist" ? 0.15 : weather === "snow" ? 0.4 : weather === "rain" ? 0.6 : 1}
          land={cover && waterLayout === "none" ? landColor : fogColor}
          far={backdrop === "skyline" ? "city" : backdrop === "mountains" ? "mountains" : waterLayout === "none" ? "plain" : null}
        />
      ) : (
        <mesh position={[cameraPos?.[0] ?? 0, 0, cameraPos?.[2] ?? 0]} scale={[-1, 1, 1]}>
          <sphereGeometry args={[120, 24, 16]} />
          <meshBasicMaterial map={skyTex} side={THREE.BackSide} depthWrite={false} fog={false} />
        </mesh>
      )}
      {natural && finish && <Sun towards={mood.keyPos} strength={naturalSky.sun * (1 - 0.6 * naturalSky.cover) * (weather === "mist" || weather === "rain" || weather === "snow" ? 0.2 : 1)} mist={weather === "mist"} />}
      {natural && <RealisticTrees trees={trees} light={naturalSky.ground} eye={cameraPos ?? [0, 1.6, 8]} t={frame / fps} />}

      <hemisphereLight args={[mood.ambient, groundColor, hemiIntensity]} />
      <primitive object={keyTarget} />
      <directionalLight
        position={keyPos}
        target={keyTarget}
        intensity={mood.keyIntensity * (realRoom ? roomKey : cabin ? (naturalSky.dark < 0.3 ? 0.45 : 0.6) : 1)}
        color={mood.key}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={shadowFrustum.bias}
        shadow-normalBias={shadowFrustum.normalBias}
        shadow-radius={shadowFrustum.radius}
        shadow-camera-near={shadowFrustum.near}
        shadow-camera-far={monumentalRadius >= 5 ? Math.max(shadowFrustum.far, monumentalRadius * 4.5) : shadowFrustum.far}
        shadow-camera-left={-(monumentalRadius >= 5 ? Math.max(shadowFrustum.halfSize, monumentalRadius * 1.6) : shadowFrustum.halfSize)}
        shadow-camera-right={monumentalRadius >= 5 ? Math.max(shadowFrustum.halfSize, monumentalRadius * 1.6) : shadowFrustum.halfSize}
        shadow-camera-top={monumentalRadius >= 5 ? Math.max(shadowFrustum.halfSize, monumentalRadius * 1.6) : shadowFrustum.halfSize}
        shadow-camera-bottom={-(monumentalRadius >= 5 ? Math.max(shadowFrustum.halfSize, monumentalRadius * 1.6) : shadowFrustum.halfSize)}
      />
      <directionalLight position={[-10, 8, 4]} intensity={mood.fillIntensity} color={mood.fill} />
      <directionalLight position={rimPos} intensity={mood.rimIntensity} color={mood.rim} />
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
          {cover && (
            <RealisticGround
              cover={cover}
              color={landColor}
              snow={weather === "snow"}
              // A palm hut or a mud-brick house has no polished floor.
              polish={isRoom && !isPrison && enclosure?.house !== "nipa-hut" && enclosure?.house !== "mudbrick-house" ? 0.75 : 0}
              wet={weather === "rain" ? 1 : naturalSky.dark > 0.5 && cover === "asphalt" ? 0.55 : 0}
              // The land ends at the shoreline: 120 m deep, away from the water.
              position={[0, 0, waterLayout === "ocean-front" || waterLayout === "river-bank" ? WATER_LAYOUT_METRICS[waterLayout].shoreZ - 60 : waterLayout === "horizon" ? WATER_LAYOUT_METRICS.horizon.shoreZ + 60 : 0]}
              size={waterLayout === "none" ? [600, 600] : [600, 120]}
            />
          )}
          {cover === "grass" && natural && weather !== "snow" && <RealisticGrass color={landColor} t={frame / fps} middle={[focusPoint?.[0] ?? 0, focusPoint?.[2] ?? 0]} clear={bare} />}
          {finish && bits.length > 0 && <group userData={UNMIRRORED}><GroundDetail bits={bits} colours={finish.ground_colours} wet={weather === "rain" ? 1 : 0} /></group>}
          {!cover && <mesh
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
                  ? [Math.max(ROAD_HORIZON_SPAN, 240), 120]
                  : waterLayout === "horizon"
                    ? [Math.max(ROAD_HORIZON_SPAN, 240), 120]
                    : [Math.max(ROAD_HORIZON_SPAN, 240), Math.max(ROAD_HORIZON_SPAN, 240)]
              }
            />
            <SurfaceMaterial
              color={groundColor}
              kind={
                groundKind === "wood"
                  ? "wood"
                  : groundKind === "cobble"
                    ? "stone"
                    : groundKind === "asphalt"
                      ? "asphalt"
                      : groundKind === "sand" || groundKind === "seabed"
                        ? "sand"
                        : groundKind === "grass"
                          ? "foliage"
                          : groundKind === "dirt"
                            ? "rock"
                            : "matte"
              }
              map={groundTex.map}
              normalMap={groundTex.normalMap ?? undefined}
              normalScale={groundKind === "wood" || groundKind === "cobble" ? 0.65 : groundKind === "asphalt" ? 0.55 : 0.45}
              bumpMap={groundTex.normalMap ? undefined : (groundTex.bumpMap ?? undefined)}
              bumpScale={bumpScale}
              roughnessMap={groundTex.roughnessMap ?? undefined}
              proceduralMaps={false}
            />
          </mesh>}
          {/* Optional non-tiled city road strip (horizon-continuous weathered asphalt + dashed yellow centerline + concrete curbs) */}
          {isOutdoor && groundSpec?.road && (() => {
            const roadTex = getGroundTextures("asphalt", "#363B44", [ROAD_HORIZON_SPAN, 4.0]);
            return (
              <group position={[0, 0.012, -1.9]}>
                {/* Weathered charcoal asphalt road surface with normal & roughness relief */}
                <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                  <planeGeometry args={[ROAD_HORIZON_SPAN, 4.0]} />
                  <SurfaceMaterial
                    color="#363B44"
                    kind="asphalt"
                    map={roadTex.map}
                    normalMap={roadTex.normalMap ?? undefined}
                    normalScale={0.55}
                    roughnessMap={roadTex.roughnessMap ?? undefined}
                    proceduralMaps={false}
                  />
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
                {/* Raised textured concrete sidewalk curbs flanking front & back */}
                <InkBox size={[ROAD_HORIZON_SPAN, 0.14, 0.28]} position={[0, 0.06, 2.12]} color="#CBD5E1" kind="stone" castShadow={false} />
                <InkBox size={[ROAD_HORIZON_SPAN, 0.14, 0.28]} position={[0, 0.06, -2.12]} color="#CBD5E1" kind="stone" castShadow={false} />
              </group>
            );
          })()}
          {waterLayout === "ocean-front" && (
            <group>
              {/* Wet darkened coastal sand / stone shore apron */}
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.008, WATER_LAYOUT_METRICS["ocean-front"].shoreZ]} receiveShadow>
                <planeGeometry args={[96, 1.8]} />
                <SurfaceMaterial kind="sand" color={groundAccent} roughness={0.42} />
              </mesh>
              <group position={[0, 0, 28]}>
                <Water3D
                  baseY={WATER_LAYOUT_METRICS["ocean-front"].waterY}
                  shallowColor={shallowWater}
                  deepColor={deepWater}
                  frame={frame}
                  mode="ocean"
                  amp={water?.waveAmp ?? 0.05}
                  foamZ={-23.2}
                  foamWidth={64}
                />
              </group>
            </group>
          )}
          {waterLayout === "river-bank" && (
            <group>
              {/* Sloped natural river embankment with earth/grass slope, river stones, and swaying reeds */}
              <mesh
                rotation={[-0.42, 0, 0]}
                position={[0, -0.22, WATER_LAYOUT_METRICS["river-bank"].shoreZ + 0.18]}
                receiveShadow
              >
                <planeGeometry args={[96, 1.35]} />
                <SurfaceMaterial kind="rock" color={groundAccent} />
              </mesh>
              {[-6.2, -4.1, -1.8, 0.9, 3.2, 5.6, -8.5, 8.2].map((rx, ri) => (
                <group key={`rb-s-${ri}`} position={[rx, -0.14, WATER_LAYOUT_METRICS["river-bank"].shoreZ + 0.12 + (ri % 3) * 0.08]}>
                  <mesh scale={[0.42 + (ri % 3) * 0.12, 0.22, 0.32]} rotation={[0, ri * 0.9, 0]} receiveShadow>
                    <dodecahedronGeometry args={[0.45, 1]} />
                    <SurfaceMaterial kind="rock" color={ri % 2 === 0 ? "#6B7280" : "#5B6470"} />
                  </mesh>
                  {ri % 2 === 0 && (
                    <group position={[0.32, 0.08, -0.18]} rotation={[0, ri * 0.5, Math.sin(frame * 0.04 + ri) * 0.08]}>
                      {[-0.08, 0, 0.09].map((dx, di) => (
                        <mesh key={di} position={[dx, 0.26, di * 0.04]} rotation={[0, 0, (di - 1) * 0.16]}>
                          <cylinderGeometry args={[0.012, 0.025, 0.56 + di * 0.08, 5]} />
                          <SurfaceMaterial kind="foliage" color={di === 1 ? "#3F7D3E" : "#2D6A35"} />
                        </mesh>
                      ))}
                    </group>
                  )}
                </group>
              ))}
              <group position={[0, 0, 28]}>
                <Water3D
                  baseY={WATER_LAYOUT_METRICS["river-bank"].waterY}
                  shallowColor={shallowWater}
                  deepColor={deepWater}
                  frame={frame}
                  mode="river"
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
                <planeGeometry args={[96, 1.3]} />
                <SurfaceMaterial kind="sand" color={groundAccent} roughness={0.48} />
              </mesh>
              <group position={[0, 0, -34]}>
                <Water3D
                  baseY={WATER_LAYOUT_METRICS.horizon.waterY}
                  shallowColor={shallowWater}
                  deepColor={deepWater}
                  frame={frame}
                  mode="ocean"
                  amp={water?.waveAmp ?? 0.04}
                  foamZ={25.8}
                  foamWidth={64}
                />
              </group>
            </group>
          )}
        </>
      )}

      {/* Outdoor Sky & Sculpted Mood-Lit Clouds (suppressed in groundless microscopic fluid/vessel scenes) */}
      {isOutdoor && !isMicro && !natural && <CelestialSky lighting={lighting} frame={frame} />}
      {isOutdoor && !isMicro && !natural && (
        <group position={[-9 + cloudDrift, 10.4, -19]}>
          {[
            { x: -8.5, y: 0.4, z: -2.0, s: [1.35, 0.72, 0.85] as [number, number, number], op: 0.92 },
            { x: 0.8, y: 1.15, z: -4.2, s: [1.55, 0.78, 0.9] as [number, number, number], op: 0.88 },
            { x: 9.8, y: 0.25, z: -2.6, s: [1.25, 0.68, 0.8] as [number, number, number], op: 0.9 },
            { x: -3.2, y: 2.1, z: -8.5, s: [1.8, 0.62, 0.75] as [number, number, number], op: 0.68 },
            { x: 6.4, y: 2.35, z: -9.4, s: [1.65, 0.58, 0.72] as [number, number, number], op: 0.64 },
          ].map((cl, i) => (
            <CumulusCloud3D
              key={i}
              position={[cl.x, cl.y, cl.z]}
              scale={cl.s}
              topColor={mood.cloudTint}
              bottomColor={lighting === "night" || lighting === "noir" ? "#1E293B" : lighting === "golden" ? "#9A7A8C" : mood.fill}
              opacity={cl.op}
            />
          ))}
        </group>
      )}

      {/* Steady 3D starfield for outer space */}
      {isSpace && <SpaceStarfield3D cameraPos={cameraPos} />}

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
      {cabin ? (
        <RealisticCabin kind={cabin} lighting={lighting} wallColor={enclosure?.wallColor ?? envPalette?.wallColor} trimColor={enclosure?.trimColor} sky={naturalSky} sunSide={keyPos[0] > 0 ? -1 : 1} backdrop={backdrop ?? "none"} weather={weather ?? "clear"} t={frame / fps} />
      ) : (
        <>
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
        </>
      )}

      {/* Modular Indoor Room Enclosure */}
      {isRoom && (
        <group position={[0, 0, -8.5]}>
          {realRoom && (
            <RealisticRoom options={realRoom} lighting={nowLighting} sky={naturalSky} backdrop={roomBackdrop} weather={weather ?? "none"} t={frame / fps} />
          )}
          {!realRoom && (<>
          {/* Back wall + left & right return walls so wide/angled cameras never see sky */}
          <InkBox size={[26, 9.6, 0.5]} position={[0, 4.8, 0]} color={wallBase} kind={isPrison ? "stone" : "plaster"} map={isPrison ? undefined : wallTex} castShadow={false} />
          {shadingMode === "pbr" && (
            <>
              {/* Zero-cost baked floor/ceiling/corner vertex AO overlays */}
              <mesh position={[0, 4.8, 0.255]} geometry={getAoWallPlaneGeometry(26, 9.6, isPrison ? 0.34 : 0.22, isPrison ? 0.24 : 0.12, isPrison ? 0.22 : 0.12)} receiveShadow>
                <SurfaceMaterial color={wallBase} kind={isPrison ? "stone" : "plaster"} aoVertexColors transparent opacity={isPrison ? 0.55 : 0.42} />
              </mesh>
              <mesh position={[-12.745, 4.8, 9]} rotation={[0, Math.PI / 2, 0]} geometry={getAoWallPlaneGeometry(18.5, 9.6, isPrison ? 0.34 : 0.22, isPrison ? 0.24 : 0.12, isPrison ? 0.22 : 0.12)} receiveShadow>
                <SurfaceMaterial color={wallBase} kind={isPrison ? "stone" : "plaster"} aoVertexColors transparent opacity={isPrison ? 0.55 : 0.42} />
              </mesh>
              <mesh position={[12.745, 4.8, 9]} rotation={[0, -Math.PI / 2, 0]} geometry={getAoWallPlaneGeometry(18.5, 9.6, isPrison ? 0.34 : 0.22, isPrison ? 0.24 : 0.12, isPrison ? 0.22 : 0.12)} receiveShadow>
                <SurfaceMaterial color={wallBase} kind={isPrison ? "stone" : "plaster"} aoVertexColors transparent opacity={isPrison ? 0.55 : 0.42} />
              </mesh>
            </>
          )}
          <InkBox size={[26, 0.3, 0.68]} position={[0, 0.15, 0.08]} color={wallTrim} kind={isPrison ? "stone" : "wood"} castShadow={false} />
          <InkBox size={[0.5, 9.6, 18.5]} position={[-13, 4.8, 9]} color={wallBase} kind={isPrison ? "stone" : "plaster"} map={isPrison ? undefined : wallTex} castShadow={false} />
          <InkBox size={[0.68, 0.3, 18.5]} position={[-12.92, 0.15, 9]} color={wallTrim} kind={isPrison ? "stone" : "wood"} castShadow={false} />
          <InkBox size={[0.5, 9.6, 18.5]} position={[13, 4.8, 9]} color={wallBase} kind={isPrison ? "stone" : "plaster"} map={isPrison ? undefined : wallTex} castShadow={false} />
          <InkBox size={[0.68, 0.3, 18.5]} position={[12.92, 0.15, 9]} color={wallTrim} kind={isPrison ? "stone" : "wood"} castShadow={false} />
          {!isPrison && buildRoomTrimSpecs({ enabled: architecturalTrim ?? true, era }).map((strip, idx) => (
            <InkBox key={`trim-${idx}`} size={strip.size} position={strip.pos} color={wallTrim} kind={strip.kind} castShadow={false} />
          ))}
          </>)}
          {(enclosure?.archStyle === "columns" || enclosure?.archStyle === "roman" || enclosure?.archStyle === "gothic") && (
            <group>
              {[-7.5, -4.5, -1.5, 1.5, 4.5, 7.5].map((cx, i) => (
                <group key={i} position={[cx, 0, 0.48]}>
                  <InkBox size={[0.85, 0.42, 0.85]} position={[0, 0.21, 0]} color={wallTrim} />
                  <mesh position={[0, 3.8, 0]} castShadow receiveShadow>
                    <cylinderGeometry args={[0.28, 0.34, 6.8, 12]} />
                    <SurfaceMaterial
                      kind={enclosure.windows === "lattice" ? "wood" : "stone"}
                      color={enclosure.windows === "lattice" ? wallTrim : wallBase}
                    />
                  </mesh>
                  <InkBox size={[0.9, 0.38, 0.9]} position={[0, 7.25, 0]} color={wallTrim} />
                </group>
              ))}
              {enclosure.archStyle === "roman" && [-6.0, -3.0, 0, 3.0, 6.0].map((ax, i) => (
                <mesh key={i} position={[ax, 6.2, 0.48]}>
                  <torusGeometry args={[1.5, 0.22, 8, 16, Math.PI]} />
                  <SurfaceMaterial kind="stone" color={wallTrim} />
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
          {!realRoom && enclosure?.windows && enclosure.windows !== "none" && (
            <>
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
              <LightShafts3D
                mode="window-sunbeam"
                lighting={lighting}
                practicalGlow={practicalGlow}
                frame={frame}
              />
            </>
          )}
          {!realRoom && enclosure?.ceiling === "beamed" && [-6, -2, 2, 6].map((bx, i) => (
            <InkBox key={i} size={[0.45, 0.45, 8]} position={[bx, 8.6, 3.6]} color={wallTrim} castShadow={false} />
          ))}
          {!realRoom && enclosure?.ceiling === "flat" && (
            <InkBox size={[26, 0.4, 18.5]} position={[0, 9.2, 9]} color={wallTrim} kind={isPrison ? "stone" : "plaster"} castShadow={false} />
          )}
          {!(realistic && isPrison) && enclosure?.ceiling === "vaulted" && (
            <group>
              {/* Ribbed barrel-vault transverse arches + upper vault shell */}
              {[0.5, 3.2, 5.9, 8.6].map((vz, i) => (
                <mesh key={i} position={[0, 7.6, vz]} scale={[1, 0.24, 1]}>
                  <torusGeometry args={[12.8, 0.32, 8, 24, Math.PI]} />
                  <SurfaceMaterial kind="stone" color={wallTrim} />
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
            <SurfaceMaterial kind="metal" color="#1E293B" />
          </mesh>
          <mesh position={[0, 3.35, -0.4]}>
            <sphereGeometry args={[0.12, 10, 8]} />
            <meshBasicMaterial color="#FDE68A" />
          </mesh>
          <pointLight position={[0, 3.1, -0.4]} intensity={2.4} distance={10} color="#FCD34D" />
        </group>
      )}

      {/* Modular Outdoor Backdrops */}
      {isOutdoor && !natural && backdrop === "mountains" && <MountainRange3D flora={envPalette?.flora} fogColor={fogColor} frame={frame} waterLayout={waterLayout} />}
      {isOutdoor && !natural && backdrop === "skyline" && (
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
            /* Vintage / modern urban town street with textured stucco/brick shopfronts, awnings, and reflective windows */
            [-6.6, -3.4, -0.2, 3.0, 6.2].map((x, i) => {
              const h = 3.2 + (i % 3) * 0.85;
              const wallC = ["#D6C7B2", "#C4B299", "#B8C2CC", "#D2BEA6", "#C8B8A4"][i]!;
              const awningC = ["#B83B2E", "#2563EB", "#2A9D8F", "#D97706", "#334155"][i]!;
              const isLit = lighting === "night" || lighting === "noir" || lighting === "golden";
              const wallTex = getBuildingWallTexture(i % 2 === 0 ? "stucco" : "brick", wallC);
              return (
                <group key={i} position={[x, 0, -(i % 2) * 1.1]}>
                  <InkBox size={[2.6, h, 2.1]} position={[0, h / 2, 0]} color={wallC} map={wallTex} kind={i % 2 === 0 ? "stucco" : "brick"} />
                  {/* Roof parapet & cornice */}
                  <InkBox size={[2.76, 0.22, 2.26]} position={[0, h + 0.11, 0]} color="#475569" kind="stone" />
                  {/* Ground shopfront doorway + colored fabric awning */}
                  <InkBox size={[0.72, 1.15, 0.08]} position={[0, 0.58, 1.07]} color="#1E293B" kind="wood" castShadow={false} />
                  <InkBox size={[2.3, 0.26, 0.42]} position={[0, 1.38, 1.18]} rotation={[0.25, 0, 0]} color={awningC} kind="fabric" castShadow={false} />
                  {/* Upper story twin recessed reflective windows */}
                  {([-0.62, 0.62] as const).map((wx, wi) => (
                    <Window3D key={wi} position={[wx, h - 0.85, 1.07]} width={0.5} height={0.62} lit={isLit} />
                  ))}
                </group>
              );
            })
          ) : envPalette?.flora === "tropical" ? (
            /* Tropical coastal stilt nipa / woven-bamboo huts */
            [-6.4, -3.2, 0.0, 3.2, 6.2].map((x, i) => {
              const stiltH = 0.85 + (i % 2) * 0.2;
              const bodyH = 1.65 + (i % 3) * 0.25;
              if (realistic) return (
                <group key={i} position={[x, 0, -(i % 2) * 1.1]}>
                  <RealisticHouse style="nipa-hut" size={[3, stiltH + bodyH + 1.5, 2.7]} color={["#C6A97A", "#B89868", "#C2A170"][i % 3]!} seed={i} lit={dusk ? 1 : 0} />
                </group>
              );
              const wallC = ["#C6A97A", "#B89868", "#C2A170", "#B59464", "#CAAE80"][i]!;
              const thatchC = i % 2 === 0 ? "#7C582B" : "#6B4A22";
              const wallTex = getBuildingWallTexture("bamboo", wallC);
              const roofTex = getRoofTexture("thatch", thatchC);
              const gableGeo = getPitchedGableRoofGeo(2.85, 1.55, 2.35);
              return (
                <group key={i} position={[x, 0, -(i % 2) * 1.1]}>
                  {/* Bamboo stilts */}
                  {[-0.95, 0.95].map((sx, si) => (
                    <InkBox key={si} size={[0.16, stiltH, 0.16]} position={[sx, stiltH / 2, 0.75]} color="#6E4A24" kind="wood" castShadow={false} />
                  ))}
                  {/* Woven bamboo body + doorway */}
                  <InkBox size={[2.25, bodyH, 1.8]} position={[0, stiltH + bodyH / 2, 0]} color={wallC} map={wallTex} kind="wood" />
                  <InkBox size={[0.56, 0.95, 0.08]} position={[0, stiltH + 0.48, 0.92]} color="#3E2A1A" kind="wood" castShadow={false} />
                  {/* Steeply pitched nipa thatch gable roof */}
                  <Inked>
                    <mesh geometry={gableGeo} position={[0, stiltH + bodyH - 0.04, 0]} castShadow receiveShadow>
                      <SurfaceMaterial kind="thatch" color={thatchC} map={roofTex} />
                    </mesh>
                  </Inked>
                </group>
              );
            })
          ) : envPalette?.flora === "arid" ? (
            /* Arid mudbrick / adobe town with weathered plaster walls, flat parapets, and domes */
            [-6.6, -3.4, -0.2, 3.0, 6.0].map((x, i) => {
              const h = 2.4 + (i % 3) * 0.65;
              const c = ["#D4B48C", "#C7A277", "#BA9368", "#D9BC96", "#C29C72"][i]!;
              if (realistic) return (
                <group key={i} position={[x, 0, -(i % 2) * 1.2]}>
                  <RealisticHouse style="mudbrick-house" size={[2.9, h + 0.24, 2.4]} color={c} seed={i} lit={dusk ? 1 : 0} />
                </group>
              );
              const wallTex = getBuildingWallTexture("adobe", c);
              return (
                <group key={i} position={[x, 0, -(i % 2) * 1.2]}>
                  <InkBox size={[2.5, h, 2.1]} position={[0, h / 2, 0]} color={c} map={wallTex} kind="stucco" />
                  <InkBox size={[2.62, 0.24, 2.22]} position={[0, h + 0.12, 0]} color="#A88258" kind="stucco" castShadow={false} />
                  <InkBox size={[0.58, 1.1, 0.08]} position={[0, 0.55, 1.07]} color="#3B291E" kind="wood" castShadow={false} />
                  {i % 2 === 1 && (
                    <Inked>
                      <mesh position={[0, h + 0.2, 0]} castShadow>
                        <sphereGeometry args={[0.92, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
                        <SurfaceMaterial kind="stucco" color="#E2C7A4" />
                      </mesh>
                    </Inked>
                  )}
                </group>
              );
            })
          ) : (
            /* Temperate / European stone & stucco town with tiled pitched gable roofs */
            [-6.6, -3.5, -0.4, 2.8, 5.8].map((x, i) => {
              const h = 2.6 + (i % 3) * 0.65;
              const c = ["#BFA98B", "#B39B7D", "#A68E72", "#C4B094", "#AE9678"][i]!;
              const roofC = isPreModern ? "#8C3B24" : "#9A3412";
              if (realistic) return (
                <group key={i} position={[x, 0, -(i % 2) * 1.2]}>
                  <RealisticHouse style="stone-house" size={[3, h + 1.2, 2.6]} color={c} seed={i} lit={dusk ? 1 : 0} />
                </group>
              );
              const wallTex = getBuildingWallTexture("stucco", c);
              const roofTex = getRoofTexture("tile", roofC);
              const gableGeo = getPitchedGableRoofGeo(2.92, 1.2, 2.48);
              const isLit = lighting === "night" || lighting === "noir" || lighting === "golden";
              return (
                <group key={i} position={[x, 0, -(i % 2) * 1.2]}>
                  <InkBox size={[2.5, h, 2.1]} position={[0, h / 2, 0]} color={c} map={wallTex} kind="stucco" />
                  <InkBox size={[0.62, 1.15, 0.08]} position={[0, 0.58, 1.07]} color="#4A372B" kind="wood" castShadow={false} />
                  <Window3D position={[0, h - 0.85, 1.07]} width={0.48} height={0.54} lit={isLit} />
                  <Inked>
                    <mesh geometry={gableGeo} position={[0, h - 0.04, 0]} castShadow receiveShadow>
                      <SurfaceMaterial kind="roof-tile" color={roofC} map={roofTex} />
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
                <SurfaceMaterial kind="glass" color={col as string} emissive={col as string} emissiveIntensity={0.45} />
              </mesh>
            </group>
          ))}
        </group>
      )}
      {isOutdoor && !natural && (backdrop === "palms" || envPalette?.flora === "tropical") && (
        <group>
          {([
            [-5.4, -5.8, 1, 1.08, 0.4],
            [5.6, -6.0, -1, 1.02, 1.9],
            [-2.9, -9.8, 1, 0.94, 3.1],
            [3.2, -9.6, -1, 0.96, 4.6],
          ] as const)
            .filter(([, pz]) => !isZInWater(waterLayout, pz, SHORELINE_TREE_MARGIN))
            .map(([px, pz, lean, sc, phase], i) => (
              <CoconutPalm3D key={i} position={[px, 0, pz]} lean={lean} scale={sc} frame={frame} phase={phase} />
            ))}
        </group>
      )}
      {isOutdoor && !natural && (backdrop === "forest" || envPalette?.flora === "pine") && backdrop !== "mountains" && (
        <group>
          {([
            [-5.4, -6.2, 1.15],
            [5.6, -6.4, 1.1],
            [-3.0, -9.6, 1.0],
            [3.2, -9.8, 1.05],
          ] as const)
            .filter(([, pz]) => !isZInWater(waterLayout, pz, SHORELINE_TREE_MARGIN))
            .map(([px, pz, sc], i) => (
              <PineTree3D key={i} position={[px, 0, pz]} scale={sc} />
            ))}
        </group>
      )}
      {isOutdoor && !natural && envPalette?.flora === "temperate" && backdrop !== "mountains" && (
        <group>
          {([
            [-5.4, -6.0, 1.12],
            [5.6, -6.2, 1.08],
            [-3.1, -9.5, 0.96],
            [3.3, -9.7, 1.02],
          ] as const)
            .filter(([, pz]) => !isZInWater(waterLayout, pz, SHORELINE_TREE_MARGIN))
            .map(([px, pz, sc], i) => (
              <DeciduousTree3D key={i} position={[px, 0, pz]} scale={sc} />
            ))}
        </group>
      )}
      {isOutdoor && envPalette?.flora === "arid" && (
        <group>
          {([
            [-5.2, -5.8, 1.08, 0.3],
            [5.4, -6.2, 1.02, -0.45],
            [-2.8, -9.4, 0.92, 0.7],
            [3.2, -9.6, 0.96, -0.2],
          ] as const)
            .filter(([, pz]) => !isZInWater(waterLayout, pz, SHORELINE_TREE_MARGIN))
            .map(([px, pz, sc, rotY], i) => realistic ? (
              <RealisticCactus key={i} kind={i} position={[px, 0, pz]} scale={sc} turn={rotY} />
            ) : (
              <Cactus3D key={i} position={[px, 0, pz]} scale={sc} rotY={rotY} />
            ))}
          {realistic ? (
            <>
              <RealisticRock color="#B08A63" size={0.62} seed={5} position={[-3.7, 0, -4.9]} turn={0.4} />
              <RealisticRock color="#A87B55" size={0.5} seed={8} position={[4.0, 0, -4.4]} turn={-0.5} />
            </>
          ) : <Inked thickness={0.03}>
            <mesh
              geometry={toBufferGeometry("arid-boulder-a", () => buildBoulderData({ radius: 0.62, rockHex: "#B88A5E", mossHex: "#D4AF82", seed: 51 }))}
              position={[-4.5, 0.32, -3.2]}
              scale={[1.25, 0.68, 0.9]}
              rotation={[0.08, 0.4, 0]}
              castShadow
              receiveShadow
            >
              <SurfaceMaterial kind="rock" color="#FFFFFF" vertexColors />
            </mesh>
            <mesh
              geometry={toBufferGeometry("arid-boulder-b", () => buildBoulderData({ radius: 0.56, rockHex: "#A3744A", mossHex: "#C79C6E", seed: 67 }))}
              position={[4.7, 0.28, -3.6]}
              scale={[1.05, 0.6, 0.85]}
              rotation={[-0.08, -0.5, 0.08]}
              castShadow
              receiveShadow
            >
              <SurfaceMaterial kind="rock" color="#FFFFFF" vertexColors />
            </mesh>
          </Inked>}
        </group>
      )}

      {/* Modular Weather Effects */}
      {realistic && (weather === "rain" || weather === "snow" || weather === "ash" || weather === "mist") && (
        <RealisticWeather kind={weather} t={frame / fps} eye={cameraPos ?? [0, 1.6, 8]} look={focusPoint ?? [0, 1, 0]} haze={fogColor} />
      )}
      {!realistic && weather === "rain" && (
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
      {!realistic && (weather === "snow" || weather === "ash") && (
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
      {!realistic && weather === "mist" && weatherMistTex && (
        <group>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[Math.sin(frame * 0.006) * 0.8, 0.06, -4.5]}>
            <planeGeometry args={[28, 14]} />
            <meshBasicMaterial map={weatherMistTex} color={fogColor} transparent opacity={0.2} depthWrite={false} />
          </mesh>
          <mesh position={[-Math.sin(frame * 0.005) * 0.9, 0.85, -8]}>
            <planeGeometry args={[30, 3.2]} />
            <meshBasicMaterial map={weatherMistTex} color={fogColor} transparent opacity={0.18} depthWrite={false} />
          </mesh>
        </group>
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
