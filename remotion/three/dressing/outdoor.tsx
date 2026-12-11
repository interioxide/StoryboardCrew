import React from "react";
import * as THREE from "three";
import { Inked } from "../Inked";
import { toonGradient } from "../toon";
import { Box, Cone, Cyl, Sph, type KindProps } from "./prims";

const DARK = "#2B2D34";

/** Sculpted real-world sedan side-profile geometry (sloped hood, raked windshield, curved roof, sloped trunk). */
let sedanBodyGeoCache: THREE.ExtrudeGeometry | null = null;
function getSedanBodyGeo(): THREE.ExtrudeGeometry {
  if (sedanBodyGeoCache) return sedanBodyGeoCache;
  const sh = new THREE.Shape();
  sh.moveTo(-2.22, 0.36);
  sh.lineTo(2.22, 0.36);
  sh.lineTo(2.3, 0.62);
  sh.quadraticCurveTo(2.28, 0.96, 1.98, 1.02); // sculpted front nose
  sh.lineTo(1.06, 1.12); // slightly sloped hood
  sh.lineTo(0.42, 1.72); // raked front windshield A-pillar
  sh.quadraticCurveTo(-0.22, 1.82, -0.88, 1.72); // curved roofline
  sh.lineTo(-1.5, 1.14); // raked rear window C-pillar
  sh.lineTo(-2.14, 1.06); // trunk deck
  sh.quadraticCurveTo(-2.28, 0.98, -2.26, 0.62); // rear bumper curve
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: 1.96,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.98);
  sedanBodyGeoCache = geo;
  return geo;
}

/** Sculpted greenhouse cabin window profile protruding cleanly outside the beveled sedan body (depth 2.22 > body 2.16). */
let sedanGlassGeoCache: THREE.ExtrudeGeometry | null = null;
function getSedanGlassGeo(): THREE.ExtrudeGeometry {
  if (sedanGlassGeoCache) return sedanGlassGeoCache;
  const sh = new THREE.Shape();
  sh.moveTo(-1.32, 1.18);
  sh.lineTo(0.86, 1.16);
  sh.lineTo(0.36, 1.62);
  sh.quadraticCurveTo(-0.22, 1.7, -0.82, 1.62);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 2.22, bevelEnabled: false });
  geo.translate(0, 0, -1.11);
  sedanGlassGeoCache = geo;
  return geo;
}

/** Dark window-frame surround slightly wider than the glass silhouette, sitting cleanly outside the body bevel. */
let sedanFrameGeoCache: THREE.ExtrudeGeometry | null = null;
function getSedanFrameGeo(): THREE.ExtrudeGeometry {
  if (sedanFrameGeoCache) return sedanFrameGeoCache;
  const sh = new THREE.Shape();
  sh.moveTo(-1.38, 1.15);
  sh.lineTo(0.92, 1.13);
  sh.lineTo(0.39, 1.66);
  sh.quadraticCurveTo(-0.22, 1.74, -0.86, 1.66);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 2.19, bevelEnabled: false });
  geo.translate(0, 0, -1.095);
  sedanFrameGeoCache = geo;
  return geo;
}

let streetGlowTex: THREE.CanvasTexture | null = null;
function getStreetGlowTexture(): THREE.CanvasTexture {
  if (streetGlowTex) return streetGlowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.32, "rgba(255,244,210,0.48)");
    g.addColorStop(1, "rgba(255,220,140,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  streetGlowTex = new THREE.CanvasTexture(c);
  streetGlowTex.colorSpace = THREE.SRGBColorSpace;
  return streetGlowTex;
}

export const Door: React.FC<KindProps> = ({ color = "#2E86C1" }) => (
  <group>
    <Box s={[1.35, 3.1, 0.1]} p={[0, 1.55, 0]} c="#F7F4EC" />
    <Box s={[1.15, 2.95, 0.06]} p={[0, 1.48, 0.04]} c={color} />
    <Box s={[0.8, 0.9, 0.02]} p={[0, 2.2, 0.08]} c={color} />
    <Box s={[0.8, 0.9, 0.02]} p={[0, 0.9, 0.08]} c={color} />
    <Sph rad={0.06} p={[0.42, 1.45, 0.1]} c="#F4B942" seg={10} />
  </group>
);

export const Fence: React.FC<KindProps> = ({ color = "#F7F4EC" }) => (
  <group>
    {Array.from({ length: 8 }, (_, i) => (
      <Box key={i} s={[0.22, 1.3, 0.08]} p={[-1.4 + i * 0.4, 0.65, 0]} c={color} />
    ))}
    <Box s={[3.0, 0.12, 0.06]} p={[0, 0.4, -0.06]} c={color} />
    <Box s={[3.0, 0.12, 0.06]} p={[0, 1.0, -0.06]} c={color} />
  </group>
);

function shadeBushHex(hex: string, delta: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1]!, 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, v + delta));
  const r = clamp((n >> 16) & 255);
  const g = clamp((n >> 8) & 255);
  const b = clamp(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

let cachedLeafBladeGeo: THREE.ExtrudeGeometry | null = null;
function getLeafBladeGeo(): THREE.ExtrudeGeometry {
  if (cachedLeafBladeGeo) return cachedLeafBladeGeo;
  // Sculpted organic pointed botanical leaf blade
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(-0.18, 0.14, -0.22, 0.42, 0, 0.62);
  s.bezierCurveTo(0.22, 0.42, 0.18, 0.14, 0, 0);
  s.closePath();
  cachedLeafBladeGeo = new THREE.ExtrudeGeometry(s, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 1,
    curveSegments: 8,
  });
  cachedLeafBladeGeo.translate(0, 0, -0.014);
  return cachedLeafBladeGeo;
}

const bushTexCache = new Map<string, THREE.CanvasTexture>();
function getBushFoliageTex(baseHex: string): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const cached = bushTexCache.get(baseHex);
  if (cached) return cached;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const dark = shadeBushHex(baseHex, -32);
  const mid = baseHex;
  const light = shadeBushHex(baseHex, 26);
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, size, size);

  // Dense overlapping organic leaf silhouettes
  for (let i = 0; i < 110; i++) {
    const x = (i * 67) % size;
    const y = (i * 43) % size;
    const ang = ((i * 53) % 360) * (Math.PI / 180);
    const rx = 10 + (i % 4) * 4;
    const ry = 5 + (i % 3) * 2.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = i % 5 === 0 ? light : i % 2 === 0 ? mid : dark;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  bushTexCache.set(baseHex, tex);
  return tex;
}

const BUSH_FRONDS: Array<{
  pos: [number, number, number];
  rot: [number, number, number];
  scale: number;
  tone: "dark" | "mid" | "light";
}> = [
  // Lower outer ring radiating over the ground
  { pos: [-0.24, 0.14, 0.18], rot: [1.08, -0.75, 0.15], scale: 1.05, tone: "dark" },
  { pos: [0.22, 0.14, 0.20], rot: [1.05, 0.68, -0.12], scale: 1.02, tone: "dark" },
  { pos: [-0.30, 0.16, -0.14], rot: [-1.04, -2.35, 0.1], scale: 1.08, tone: "dark" },
  { pos: [0.28, 0.15, -0.18], rot: [-1.06, 2.25, -0.1], scale: 1.00, tone: "dark" },
  { pos: [0.02, 0.14, 0.28], rot: [1.15, 0.08, 0], scale: 1.04, tone: "dark" },
  { pos: [-0.04, 0.15, -0.26], rot: [-1.12, 3.05, 0], scale: 1.00, tone: "dark" },
  // Mid-tier fuller leaf clusters
  { pos: [-0.20, 0.30, 0.12], rot: [0.72, -0.95, 0.18], scale: 0.96, tone: "mid" },
  { pos: [0.22, 0.32, 0.10], rot: [0.74, 0.92, -0.14], scale: 0.94, tone: "mid" },
  { pos: [-0.18, 0.30, -0.16], rot: [-0.70, -2.15, 0.12], scale: 0.95, tone: "mid" },
  { pos: [0.20, 0.31, -0.15], rot: [-0.72, 2.10, -0.12], scale: 0.92, tone: "mid" },
  { pos: [0.0, 0.32, 0.20], rot: [0.78, -0.12, 0.05], scale: 0.98, tone: "mid" },
  { pos: [-0.34, 0.24, 0.02], rot: [0.85, -1.55, 0.1], scale: 0.92, tone: "mid" },
  { pos: [0.34, 0.25, -0.02], rot: [0.82, 1.58, -0.1], scale: 0.90, tone: "mid" },
  // Sunlit crown leaf tips
  { pos: [-0.10, 0.46, 0.06], rot: [0.42, -0.65, 0.12], scale: 0.80, tone: "light" },
  { pos: [0.12, 0.45, 0.04], rot: [0.45, 0.72, -0.12], scale: 0.78, tone: "light" },
  { pos: [-0.04, 0.48, -0.08], rot: [-0.42, 2.95, 0.08], scale: 0.76, tone: "light" },
  { pos: [0.04, 0.52, 0.01], rot: [0.22, 0.25, -0.06], scale: 0.72, tone: "light" },
];

export const Bush: React.FC<KindProps> = ({ color = "#3E9B4F" }) => {
  const leafGeo = getLeafBladeGeo();
  const foliageTex = getBushFoliageTex(color);
  const darkCol = shadeBushHex(color, -28);
  const lightCol = shadeBushHex(color, 24);
  const toneColor = (t: "dark" | "mid" | "light") => (t === "dark" ? darkCol : t === "light" ? lightCol : color);

  return (
    <group>
      {/* Woody branching stems grounding the shrub into the soil */}
      {[
        { pos: [-0.08, 0.16, 0.04] as [number, number, number], rot: [0.22, 0, 0.35] as [number, number, number] },
        { pos: [0.09, 0.17, -0.03] as [number, number, number], rot: [-0.18, 0, -0.32] as [number, number, number] },
        { pos: [0.0, 0.18, -0.06] as [number, number, number], rot: [-0.28, 0, 0.08] as [number, number, number] },
      ].map((st, i) => (
        <mesh key={`stem_${i}`} position={st.pos} rotation={st.rot} castShadow>
          <cylinderGeometry args={[0.025, 0.048, 0.36, 6]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#4A3724" />
        </mesh>
      ))}

      {/* Leaf-textured organic inner shrub core (gives dense shaded volume) */}
      <mesh position={[0, 0.28, 0]} scale={[0.56, 0.36, 0.50]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.72, 1]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color="#FFFFFF" map={foliageTex ?? undefined} />
      </mesh>
      <mesh position={[-0.24, 0.24, 0.06]} scale={[0.42, 0.30, 0.38]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.68, 1]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color={darkCol} />
      </mesh>
      <mesh position={[0.24, 0.25, -0.05]} scale={[0.42, 0.30, 0.38]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.68, 1]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color={darkCol} />
      </mesh>

      {/* 17 sculpted botanical leaf fronds radiating in 3 layered tiers */}
      {BUSH_FRONDS.map((f, i) => (
        <mesh
          key={`frond_${i}`}
          geometry={leafGeo}
          position={f.pos}
          rotation={f.rot}
          scale={[f.scale, f.scale, f.scale]}
          castShadow
          receiveShadow
        >
          <meshToonMaterial gradientMap={toonGradient(3)} color={toneColor(f.tone)} />
        </mesh>
      ))}

      {/* Subtle riverbank grass blades around the shrub base */}
      {[0, 1, 2, 3, 4, 5].map(i => {
        const ang = (i / 6) * Math.PI * 2 + 0.3;
        return (
          <mesh
            key={`grass_${i}`}
            position={[Math.cos(ang) * 0.46, 0.10, Math.sin(ang) * 0.42]}
            rotation={[Math.sin(ang) * 0.35, -ang, -Math.cos(ang) * 0.35]}
          >
            <coneGeometry args={[0.032, 0.24, 4]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={darkCol} />
          </mesh>
        );
      })}
    </group>
  );
};

let cachedPetalGeo: THREE.ExtrudeGeometry | null = null;
function getFlowerPetalGeo(): THREE.ExtrudeGeometry {
  if (cachedPetalGeo) return cachedPetalGeo;
  // Sculpted rounded botanical petal tapering cleanly at the stem socket
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(-0.075, 0.04, -0.095, 0.14, 0, 0.19);
  s.bezierCurveTo(0.095, 0.14, 0.075, 0.04, 0, 0);
  s.closePath();
  cachedPetalGeo = new THREE.ExtrudeGeometry(s, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 1,
    curveSegments: 8,
  });
  cachedPetalGeo.translate(0, 0, -0.007);
  return cachedPetalGeo;
}

const FLOWER_STEMS: Array<{
  pos: [number, number];
  height: number;
  lean: [number, number];
  headTiltX: number;
  headYaw: number;
  bloomScale: number;
  petals: 5 | 6;
  tone: "dark" | "mid" | "light";
  phase: number;
}> = [
  { pos: [-0.54, 0.14], height: 0.46, lean: [0.10, 0.16], headTiltX: 0.56, headYaw: 0.28, bloomScale: 1.02, petals: 6, tone: "mid", phase: 0.2 },
  { pos: [-0.26, -0.18], height: 0.62, lean: [-0.08, 0.09], headTiltX: 0.48, headYaw: 0.12, bloomScale: 1.12, petals: 6, tone: "light", phase: 1.1 },
  { pos: [-0.04, 0.24], height: 0.40, lean: [0.14, 0.03], headTiltX: 0.62, headYaw: -0.08, bloomScale: 0.96, petals: 5, tone: "dark", phase: 2.0 },
  { pos: [0.12, -0.06], height: 0.66, lean: [-0.04, -0.06], headTiltX: 0.45, headYaw: -0.14, bloomScale: 1.15, petals: 6, tone: "light", phase: 2.9 },
  { pos: [0.42, 0.18], height: 0.48, lean: [0.12, -0.15], headTiltX: 0.58, headYaw: -0.25, bloomScale: 1.04, petals: 6, tone: "mid", phase: 3.7 },
  { pos: [0.58, -0.16], height: 0.54, lean: [-0.09, -0.18], headTiltX: 0.50, headYaw: -0.32, bloomScale: 0.98, petals: 5, tone: "dark", phase: 4.5 },
  { pos: [-0.42, -0.24], height: 0.36, lean: [-0.12, 0.14], headTiltX: 0.54, headYaw: 0.20, bloomScale: 0.88, petals: 5, tone: "mid", phase: 5.3 },
];

/** Sculpted organic wildflower/garden flower patch with layered petals, leafy stems, buds, and subtle wind sway. */
export const Flowers: React.FC<KindProps> = ({ color = "#9B72CF", frame = 0, fps = 30 }) => {
  const petalGeo = getFlowerPetalGeo();
  const leafGeo = getLeafBladeGeo();
  const darkPetal = shadeBushHex(color, -22);
  const lightPetal = shadeBushHex(color, 22);
  const petalColor = (t: "dark" | "mid" | "light") => (t === "dark" ? darkPetal : t === "light" ? lightPetal : color);
  const tSec = frame / Math.max(1, fps);

  return (
    <group>
      {/* Low mossy/grassy ground mound anchoring the flower patch */}
      <mesh position={[0, 0.06, 0]} scale={[0.78, 0.14, 0.52]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.92, 1]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color="#4A6242" />
      </mesh>
      <mesh position={[-0.32, 0.05, 0.08]} scale={[0.42, 0.11, 0.34]} receiveShadow>
        <dodecahedronGeometry args={[0.85, 1]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color="#3D5436" />
      </mesh>
      <mesh position={[0.34, 0.05, -0.06]} scale={[0.40, 0.11, 0.32]} receiveShadow>
        <dodecahedronGeometry args={[0.85, 1]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color="#3D5436" />
      </mesh>

      {/* Grass blades & ground foliage tufts */}
      {Array.from({ length: 12 }, (_, i) => {
        const ang = (i / 12) * Math.PI * 2 + 0.18;
        const rx = 0.52 + (i % 3) * 0.12;
        const rz = 0.32 + (i % 2) * 0.10;
        const h = 0.18 + (i % 3) * 0.06;
        return (
          <mesh
            key={`fgrass_${i}`}
            position={[Math.cos(ang) * rx, h * 0.45, Math.sin(ang) * rz]}
            rotation={[Math.sin(ang) * 0.38, -ang, -Math.cos(ang) * 0.38]}
          >
            <coneGeometry args={[0.026, h, 4]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={i % 2 === 0 ? "#4D6D42" : "#3B5634"} />
          </mesh>
        );
      })}

      {/* 7 staggered sculpted flowers with leafy stems, cupped petals, and golden stamen centers */}
      {FLOWER_STEMS.map((fl, idx) => {
        const swayZ = Math.sin(tSec * 1.8 + fl.phase) * 0.045;
        const swayX = Math.cos(tSec * 1.3 + fl.phase) * 0.025;
        const pCol = petalColor(fl.tone);
        return (
          <group
            key={`bloom_${idx}`}
            position={[fl.pos[0], 0.04, fl.pos[1]]}
            rotation={[fl.lean[0] + swayX, 0, fl.lean[1] + swayZ]}
          >
            {/* Slim tapered botanical stem */}
            <mesh position={[0, fl.height / 2, 0]} castShadow>
              <cylinderGeometry args={[0.016, 0.024, fl.height, 6]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#446B39" />
            </mesh>

            {/* Paired sculpted leaves along the lower stem */}
            <mesh
              geometry={leafGeo}
              position={[0.01, fl.height * 0.32, 0]}
              rotation={[0.35, 0.5 + idx * 0.7, -0.78]}
              scale={[0.36, 0.36, 0.36]}
              castShadow
            >
              <meshToonMaterial gradientMap={toonGradient(3)} color="#4D7841" />
            </mesh>
            <mesh
              geometry={leafGeo}
              position={[-0.01, fl.height * 0.46, 0]}
              rotation={[-0.30, -0.8 + idx * 0.6, 0.82]}
              scale={[0.32, 0.32, 0.32]}
              castShadow
            >
              <meshToonMaterial gradientMap={toonGradient(3)} color="#3D6234" />
            </mesh>

            {/* Flower head angled slightly forward/upward so petals face the camera cleanly */}
            <group
              position={[0, fl.height, 0]}
              rotation={[fl.headTiltX, fl.headYaw, 0]}
              scale={[fl.bloomScale, fl.bloomScale, fl.bloomScale]}
            >
              {/* Green sepal calyx cup beneath petals */}
              <mesh position={[0, -0.025, 0]} rotation={[Math.PI, 0, 0]}>
                <coneGeometry args={[0.055, 0.055, 6]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color="#3C6133" />
              </mesh>

              {/* Radial ring of cupped 3D sculpted petals */}
              {Array.from({ length: fl.petals }, (_, pIdx) => {
                const a = (pIdx / fl.petals) * Math.PI * 2 + (idx % 2) * 0.25;
                return (
                  <group key={`p_${pIdx}`} rotation={[0, a, 0]}>
                    <mesh
                      geometry={petalGeo}
                      position={[0, 0.005, 0.028]}
                      rotation={[Math.PI / 2 - 0.34, 0, 0]}
                      castShadow
                    >
                      <meshToonMaterial gradientMap={toonGradient(3)} color={pCol} />
                    </mesh>
                  </group>
                );
              })}

              {/* Golden stamen center dome + warm amber pollen collar */}
              <mesh position={[0, 0.026, 0]} scale={[1, 0.62, 1]}>
                <sphereGeometry args={[0.064, 12, 8]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color="#F4C438" />
              </mesh>
              <mesh position={[0, 0.014, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.062, 0.014, 6, 12]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color="#C88B22" />
              </mesh>
            </group>
          </group>
        );
      })}

      {/* 2 small unopened buds tucked low in the foliage */}
      {[
        { pos: [-0.14, 0.04, -0.24] as [number, number, number], h: 0.28, rot: [-0.18, 0, 0.14] as [number, number, number] },
        { pos: [0.28, 0.04, 0.24] as [number, number, number], h: 0.26, rot: [0.16, 0, -0.18] as [number, number, number] },
      ].map((b, i) => (
        <group key={`bud_${i}`} position={b.pos} rotation={b.rot}>
          <mesh position={[0, b.h / 2, 0]}>
            <cylinderGeometry args={[0.012, 0.018, b.h, 5]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#426737" />
          </mesh>
          <mesh position={[0, b.h + 0.03, 0]} scale={[0.75, 1.25, 0.75]}>
            <sphereGeometry args={[0.042, 8, 6]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={darkPetal} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

export const Car: React.FC<KindProps> = ({ color = "#E74C3C" }) => {
  const bodyGeo = getSedanBodyGeo();
  const glassGeo = getSedanGlassGeo();
  const frameGeo = getSedanFrameGeo();
  return (
    <group>
      {/* Sculpted curved & beveled real-world sedan body */}
      <Inked thickness={0.032}>
        <mesh geometry={bodyGeo} castShadow receiveShadow>
          <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
        </mesh>
      </Inked>
      {/* Crisp dark window frame + bright tinted side/front/rear greenhouse glass clearly visible outside body */}
      <mesh geometry={frameGeo}>
        <meshBasicMaterial color="#1E293B" />
      </mesh>
      <mesh geometry={glassGeo}>
        <meshToonMaterial gradientMap={toonGradient(3)} color="#BAE6FD" />
      </mesh>
      {/* Sloped front & rear windshield glass panes */}
      <Box s={[0.06, 0.72, 1.72]} p={[0.74, 1.44, 0]} c="#BAE6FD" r={[0, 0, 0.78]} />
      <Box s={[0.06, 0.7, 1.72]} p={[-1.2, 1.45, 0]} c="#BAE6FD" r={[0, 0, -0.78]} />
      {/* Center B-pillar window divider */}
      <Box s={[0.12, 0.56, 2.25]} p={[-0.22, 1.42, 0]} c={color} />
      {/* Chrome front & rear bumpers */}
      <Box s={[0.18, 0.22, 2.18]} p={[2.32, 0.52, 0]} c="#CBD5E1" />
      <Box s={[0.18, 0.22, 2.18]} p={[-2.32, 0.52, 0]} c="#CBD5E1" />
      {/* Front radiator grille + chrome emblem bar */}
      <Box s={[0.1, 0.3, 0.92]} p={[2.31, 0.82, 0]} c="#1E293B" />
      <Box s={[0.12, 0.05, 0.84]} p={[2.32, 0.84, 0]} c="#E2E8F0" />
      {/* Twin glowing headlights + amber turn signals */}
      {([0.74, -0.74] as const).map((hz, i) => (
        <group key={`hl-${i}`}>
          <Box s={[0.12, 0.22, 0.36]} p={[2.3, 0.86, hz]} c="#FFF6C8" emissive="#FFF6C8" />
          <Box s={[0.12, 0.14, 0.16]} p={[2.28, 0.86, hz > 0 ? 0.96 : -0.96]} c="#F59E0B" />
        </group>
      ))}
      {/* Rear red taillights + license plate */}
      {([0.74, -0.74] as const).map((tz, i) => (
        <Box key={`tl-${i}`} s={[0.12, 0.22, 0.36]} p={[-2.3, 0.88, tz]} c="#EF4444" emissive="#DC2626" />
      ))}
      <Box s={[0.08, 0.18, 0.48]} p={[-2.31, 0.72, 0]} c="#F8FAFC" />
      {/* Twin side-view mirrors + chrome door handles */}
      {([1.14, -1.14] as const).map((mz, i) => (
        <group key={`sm-${i}`}>
          <Box s={[0.16, 0.14, 0.22]} p={[0.72, 1.24, mz]} c={color} />
          <Box s={[0.24, 0.05, 0.06]} p={[-0.02, 0.98, mz > 0 ? 1.07 : -1.07]} c="#CBD5E1" />
          <Box s={[0.24, 0.05, 0.06]} p={[-0.86, 0.98, mz > 0 ? 1.07 : -1.07]} c="#CBD5E1" />
        </group>
      ))}
      {/* Undercarriage dark rocker skirt */}
      <Box s={[3.6, 0.14, 1.98]} p={[0, 0.34, 0]} c="#1E293B" />
      {/* Detailed wheels: rubber tires + alloy chrome rims + center hub */}
      {[[-1.4, 1.02], [1.4, 1.02], [-1.4, -1.02], [1.4, -1.02]].map(([x, z]) => (
        <group key={`${x}${z}`} position={[x!, 0.44, z!]}>
          <Cyl rt={0.44} h={0.32} p={[0, 0, 0]} c={DARK} r={[Math.PI / 2, 0, 0]} seg={18} />
          <Cyl rt={0.26} h={0.35} p={[0, 0, 0]} c="#CBD5E1" r={[Math.PI / 2, 0, 0]} seg={14} />
          <Cyl rt={0.1} h={0.37} p={[0, 0, 0]} c="#475569" r={[Math.PI / 2, 0, 0]} seg={10} />
        </group>
      ))}
    </group>
  );
};

export const Streetlight: React.FC<KindProps> = ({ color = DARK }) => (
  <group>
    {/* Cast-iron pedestal base + tapered pole + finial */}
    <Cyl rt={0.18} rb={0.24} h={0.55} p={[0, 0.275, 0]} c={color} seg={12} />
    <Cyl rt={0.15} rb={0.18} h={0.16} p={[0, 0.62, 0]} c={color} seg={12} />
    <Cyl rt={0.075} rb={0.13} h={5.0} p={[0, 3.15, 0]} c={color} seg={12} />
    <Sph rad={0.11} p={[0, 5.7, 0]} c={color} seg={12} />
    {/* Bracket arm + diagonal brace */}
    <Cyl rt={0.05} rb={0.055} h={0.96} p={[0.46, 5.56, 0]} c={color} r={[0, 0, Math.PI / 2 - 0.12]} seg={10} />
    <Cyl rt={0.032} rb={0.032} h={0.72} p={[0.32, 5.26, 0]} c={color} r={[0, 0, -Math.PI / 4]} seg={8} />
    {/* Sculpted metal reflector hood */}
    <Cone rad={0.34} h={0.22} p={[0.92, 5.54, 0]} c={color} seg={16} />
    <Cyl rt={0.34} rb={0.36} h={0.05} p={[0.92, 5.42, 0]} c={color} seg={16} />
  </group>
);

/** Un-inked 3D glowing bulb, halo sprite, volumetric light cone, ground pool, and pointLight for Streetlight. */
export const StreetlightLightEffect: React.FC = () => {
  const glow = getStreetGlowTexture();
  return (
    <group>
      {/* Glowing 3D spherical glass bulb tucked under the reflector hood */}
      <mesh position={[0.92, 5.33, 0]}>
        <sphereGeometry args={[0.14, 16, 12]} />
        <meshBasicMaterial color="#FFFBE6" />
      </mesh>
      {/* Soft additive radial glow halo around the bulb */}
      <sprite position={[0.92, 5.32, 0]} scale={[1.85, 1.85, 1]}>
        <spriteMaterial
          map={glow}
          color="#FFD98A"
          transparent
          opacity={0.78}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          fog={false}
        />
      </sprite>
      {/* Soft 3D volumetric downward light cone */}
      <mesh position={[0.92, 2.74, 0]}>
        <coneGeometry args={[1.75, 5.18, 24, 1, true]} />
        <meshBasicMaterial
          color="#FFE29A"
          transparent
          opacity={0.085}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Warm pool of light on the pavement below */}
      <mesh position={[0.92, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.85, 32]} />
        <meshBasicMaterial
          map={glow}
          color="#FFD98A"
          transparent
          opacity={0.36}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      {/* Real 3D point light illuminating nearby characters & street */}
      <pointLight position={[0.92, 5.2, 0]} color="#FFD98A" intensity={3.2} distance={10} decay={1.6} />
    </group>
  );
};
