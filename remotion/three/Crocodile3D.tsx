import React, { useMemo } from "react";
import * as THREE from "three";
import { toonGradient } from "./toon";

function shadeHex(hex: string, delta: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1]!, 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, v + delta));
  const r = clamp((n >> 16) & 255);
  const g = clamp((n >> 8) & 255);
  const b = clamp(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

// ---------------------------------------------------------------------------
// Procedural Canvas Textures (cached by color key)
// ---------------------------------------------------------------------------

const crocTexCache = new Map<string, THREE.CanvasTexture>();

function getCrocSkinTexture(baseHex: string): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `skin:${baseHex}`;
  const cached = crocTexCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle dark olive-charcoal saltwater crocodile mottling bands
  const darkMottle = shadeHex(baseHex, -26);
  const lightMottle = shadeHex(baseHex, 16);
  for (let i = 0; i < 42; i++) {
    const x = ((i * 73) % size);
    const y = ((i * 41) % size);
    const rx = 14 + (i % 5) * 7;
    const ry = 9 + (i % 4) * 5;
    ctx.fillStyle = i % 3 === 0 ? lightMottle : darkMottle;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, ((i % 6) - 3) * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Armored crocodilian rectangular/hexagonal dermal scute grid
  const rows = 14;
  const cols = 12;
  const cellW = size / cols;
  const cellH = size / rows;
  const creaseColor = shadeHex(baseHex, -42);
  const ridgeColor = shadeHex(baseHex, 20);

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cellW * 0.45);
    for (let c = -1; c <= cols; c++) {
      const cx = c * cellW + offset;
      const cy = r * cellH;
      // Dark interstitial scale crease
      ctx.strokeStyle = creaseColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(cx + 1.2, cy + 1.2, cellW - 2.4, cellH - 2.4, 3.2);
      ctx.stroke();
      // Subtle raised keel highlight along center of each scute
      ctx.fillStyle = ridgeColor;
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.ellipse(cx + cellW * 0.5, cy + cellH * 0.45, cellW * 0.24, cellH * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 2.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  crocTexCache.set(key, tex);
  return tex;
}

function getCrocBellyTexture(bellyHex: string): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `belly:${bellyHex}`;
  const cached = crocTexCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = bellyHex;
  ctx.fillRect(0, 0, size, size);

  const lineCol = shadeHex(bellyHex, -34);
  const rows = 18;
  const cols = 8;
  const ch = size / rows;
  const cw = size / cols;
  ctx.strokeStyle = lineCol;
  ctx.lineWidth = 1.4;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.strokeRect(c * cw + 1, r * ch + 1, cw - 2, ch - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  crocTexCache.set(key, tex);
  return tex;
}

function getBoneTexture(boneHex: string): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `bone:${boneHex}`;
  const cached = crocTexCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = boneHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle osteological mineral mottling & fine hairline striations
  const warmShadow = shadeHex(boneHex, -22);
  const highlight = shadeHex(boneHex, 12);
  for (let i = 0; i < 60; i++) {
    const x = (i * 59) % size;
    const y = (i * 83) % size;
    ctx.fillStyle = i % 2 === 0 ? warmShadow : highlight;
    ctx.globalAlpha = 0.16;
    ctx.beginPath();
    ctx.ellipse(x, y, 8 + (i % 5) * 4, 3 + (i % 3) * 2, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.18;
  ctx.strokeStyle = shadeHex(boneHex, -38);
  ctx.lineWidth = 1;
  for (let i = 0; i < 26; i++) {
    const y = (i * 19) % size;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(size * 0.5, y + ((i % 3) - 1) * 5, size, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  crocTexCache.set(key, tex);
  return tex;
}

// ---------------------------------------------------------------------------
// Lofted Organic 3D Skull & Jaw Geometry Builders (true tapered crocodilian head)
// ---------------------------------------------------------------------------

type LoftStation = {
  z: number;
  halfW: number;
  yBot: number;
  yTop: number;
  /** 0 = rounded oval cross-section, 0.45 = flattened crocodilian cranial table / snout bridge */
  flatTop?: number;
};

function makeLoftedGeo(stations: LoftStation[], radialSegs = 20): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const ringStride = radialSegs + 1;

  for (let i = 0; i < stations.length; i++) {
    const st = stations[i]!;
    const vCoord = i / Math.max(1, stations.length - 1);
    const yMid = (st.yBot + st.yTop) * 0.5;
    const halfH = Math.max(0.004, (st.yTop - st.yBot) * 0.5);
    const flatTop = st.flatTop ?? 0.25;

    for (let j = 0; j <= radialSegs; j++) {
      const uCoord = j / radialSegs;
      const theta = uCoord * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Slight trapezoid/flat-table shaping on the upper half of the crocodilian skull
      let x = cosT * st.halfW;
      let y = yMid + sinT * halfH;
      if (sinT > 0) {
        // Taper top slightly narrower than jaw rim & gently flatten crown
        const topFactor = Math.pow(sinT, 1.35);
        x *= 1 - flatTop * 0.28 * topFactor;
        y = yMid + Math.pow(sinT, 1 - flatTop * 0.35) * halfH;
      } else {
        // Flatter palate / underside
        y = yMid - Math.pow(-sinT, 0.72) * halfH;
      }

      positions.push(x, y, st.z);
      uvs.push(uCoord * 2.0, vCoord * 2.0);
    }
  }

  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * ringStride + j;
      const b = i * ringStride + (j + 1);
      const c = (i + 1) * ringStride + j;
      const d = (i + 1) * ringStride + (j + 1);
      // Outward-facing winding: (+dTheta) x (+dZ) points outward
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  // Cap rear (i = 0, facing -Z)
  const first = stations[0]!;
  const rearCenterIdx = positions.length / 3;
  positions.push(0, (first.yBot + first.yTop) * 0.5, first.z);
  uvs.push(0.5, 0);
  for (let j = 0; j < radialSegs; j++) {
    indices.push(rearCenterIdx, j + 1, j);
  }

  // Cap snout tip (i = last, facing +Z)
  const lastIdx = stations.length - 1;
  const last = stations[lastIdx]!;
  const frontCenterIdx = positions.length / 3;
  positions.push(0, (last.yBot + last.yTop) * 0.5, last.z + 0.03);
  uvs.push(0.5, 1);
  const base = lastIdx * ringStride;
  for (let j = 0; j < radialSegs; j++) {
    indices.push(frontCenterIdx, base + j, base + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeCrocUpperHeadGeo(): THREE.BufferGeometry {
  // Anatomically profiled saltwater crocodile skull & rostrum (local Z from 1.30 to 3.04):
  // Deep heavy cranial table at jaw hinge -> steep orbital step down in front of eyes ->
  // undulating festooned maxilla -> 4th-tooth notch -> raised rounded bulbous nostril tip.
  return makeLoftedGeo([
    { z: 1.30, halfW: 0.44, yBot: 0.25, yTop: 0.65, flatTop: 0.35 }, // neck-skull junction
    { z: 1.52, halfW: 0.49, yBot: 0.25, yTop: 0.68, flatTop: 0.45 }, // broad muscular jaw jowls & cranial table
    { z: 1.72, halfW: 0.44, yBot: 0.26, yTop: 0.64, flatTop: 0.42 }, // orbital / eye zone
    { z: 1.90, halfW: 0.37, yBot: 0.26, yTop: 0.54, flatTop: 0.34 }, // step-down onto snout bridge
    { z: 2.12, halfW: 0.33, yBot: 0.25, yTop: 0.50, flatTop: 0.30 }, // maxillary festoon bulge (5th tooth)
    { z: 2.34, halfW: 0.27, yBot: 0.27, yTop: 0.47, flatTop: 0.28 }, // sleek mid-rostrum taper
    { z: 2.54, halfW: 0.23, yBot: 0.28, yTop: 0.45, flatTop: 0.24 }, // slight constriction (4th lower tooth notch)
    { z: 2.74, halfW: 0.25, yBot: 0.27, yTop: 0.49, flatTop: 0.20 }, // bulbous premaxillary nostril flare
    { z: 2.90, halfW: 0.21, yBot: 0.28, yTop: 0.46, flatTop: 0.16 }, // rounded nose curve
    { z: 3.00, halfW: 0.11, yBot: 0.31, yTop: 0.41, flatTop: 0.10 }, // blunt rounded snout tip
  ]);
}

function makeCrocLowerMandibleGeo(): THREE.BufferGeometry {
  // Local coordinates relative to jaw hinge pivot at [0, 0.24, 1.58]
  return makeLoftedGeo([
    { z: -0.18, halfW: 0.40, yBot: -0.13, yTop: 0.06, flatTop: 0.2 }, // heavy rear jaw joint
    { z: 0.04, halfW: 0.42, yBot: -0.14, yTop: 0.05, flatTop: 0.2 },  // deep mandibular angle
    { z: 0.34, halfW: 0.33, yBot: -0.11, yTop: 0.05, flatTop: 0.2 },  // mid mandible
    { z: 0.68, halfW: 0.25, yBot: -0.09, yTop: 0.05, flatTop: 0.18 }, // tapering jaw
    { z: 0.98, halfW: 0.20, yBot: -0.07, yTop: 0.05, flatTop: 0.15 }, // mandibular symphysis
    { z: 1.22, halfW: 0.18, yBot: -0.05, yTop: 0.05, flatTop: 0.12 }, // rounded chin
    { z: 1.34, halfW: 0.09, yBot: -0.03, yTop: 0.03, flatTop: 0.10 }, // chin tip
  ]);
}

function makeCrocLowerJawGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.30, 0);
  s.bezierCurveTo(-0.27, 0.25, -0.20, 0.50, -0.15, 0.76);
  s.quadraticCurveTo(-0.14, 0.98, -0.08, 1.11);
  s.quadraticCurveTo(0, 1.16, 0.08, 1.11);
  s.quadraticCurveTo(0.14, 0.98, 0.15, 0.76);
  s.bezierCurveTo(0.20, 0.50, 0.27, 0.25, 0.30, 0);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.translate(0, 0, -0.055);
  return geo;
}

function makeSkeletonSkullGeo(): THREE.ExtrudeGeometry {
  // Sleeker osteological crocodilian cranium (slightly narrower than fleshed head)
  const s = new THREE.Shape();
  s.moveTo(-0.29, -0.18);
  s.lineTo(-0.28, 0.10);
  s.bezierCurveTo(-0.25, 0.35, -0.18, 0.60, -0.14, 0.86);
  s.quadraticCurveTo(-0.15, 1.04, -0.08, 1.14);
  s.quadraticCurveTo(0, 1.19, 0.08, 1.14);
  s.quadraticCurveTo(0.15, 1.04, 0.14, 0.86);
  s.bezierCurveTo(0.18, 0.60, 0.25, 0.35, 0.28, 0.10);
  s.lineTo(0.29, -0.18);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.13,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.025,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.translate(0, 0, -0.065);
  return geo;
}

// ---------------------------------------------------------------------------
// Realistic Procedural 3D Saltwater Crocodile
// Native length: ~6.4 units along Z (tail tip -3.5 to snout tip +2.9),
// resting flat on y = 0, native width ~1.6, native height ~0.82.
// Scaled cleanly by `size / [1.6, 0.82, 6.4]`.
// ---------------------------------------------------------------------------

export const Crocodile3D: React.FC<{
  size?: [number, number, number];
  color?: string;
  frame?: number;
  creatureState?: "alive" | "resting" | "dead";
}> = ({ size = [1.6, 0.82, 6.4], color = "#4A5E35", frame = 0, creatureState = "alive" }) => {
  const isDead = creatureState === "dead";
  const isResting = creatureState === "resting";
  const t = frame / 30;
  const skinTex = useMemo(() => getCrocSkinTexture(color), [color]);
  const bellyHex = "#CFC594";
  const bellyTex = useMemo(() => getCrocBellyTexture(bellyHex), []);
  const darkOlive = useMemo(() => shadeHex(color, -24), [color]);
  const scuteHex = useMemo(() => shadeHex(color, 26), [color]);
  const legHex = useMemo(() => shadeHex(color, -14), [color]);
  const footHex = useMemo(() => shadeHex(color, -28), [color]);

  const upperHeadGeo = useMemo(() => makeCrocUpperHeadGeo(), []);
  const lowerMandibleGeo = useMemo(() => makeCrocLowerMandibleGeo(), []);

  // Subtle organic breathing, jaw articulation, and traveling tail wave (still & closed when dead)
  const breath = isDead ? 0 : Math.sin(t * 2.2) * (isResting ? 0.012 : 0.025);
  const jawOpen = isDead ? -0.02 : isResting ? 0.0 : 0.05 + Math.max(0, Math.sin(t * 1.4)) * 0.10;
  const tailAmp = isDead ? 0 : isResting ? 0.25 : 1;
  const tailYaw1 = Math.sin(t * 1.6) * 0.09 * tailAmp;
  const tailYaw2 = Math.sin(t * 1.6 - 0.65) * 0.13 * tailAmp;
  const tailYaw3 = Math.sin(t * 1.6 - 1.3) * 0.18 * tailAmp;
  const tailYaw4 = Math.sin(t * 1.6 - 1.95) * 0.22 * tailAmp;

  const scaleVec: [number, number, number] = [
    size[0] / 1.6,
    size[1] / 0.82,
    size[2] / 6.4,
  ];

  // Upper teeth positions following the curved festooned maxillary rim
  const upperTeeth = useMemo(() => {
    const list: Array<{ x: number; y: number; z: number; h: number }> = [];
    const specs: Array<[number, number, number, number]> = [
      [0.34, 0.26, 1.92, 0.10],
      [0.31, 0.25, 2.08, 0.12],
      [0.29, 0.24, 2.22, 0.16], // prominent 5th maxillary fang
      [0.25, 0.26, 2.36, 0.12],
      [0.22, 0.27, 2.50, 0.11],
      [0.225, 0.27, 2.65, 0.11],
      [0.22, 0.27, 2.78, 0.13],
      [0.16, 0.28, 2.90, 0.11],
    ];
    for (const [x, y, z, h] of specs) {
      list.push({ x, y, z, h });
      list.push({ x: -x, y, z, h });
    }
    return list;
  }, []);

  // Lower upturned teeth relative to jaw pivot [0, 0.24, 1.58] (including exposed 4th mandibular fang!)
  const lowerTeeth = useMemo(() => {
    const list: Array<{ x: number; y: number; z: number; h: number }> = [];
    const specs: Array<[number, number, number]> = [
      [0.30, 0.42, 0.09],
      [0.26, 0.56, 0.10],
      [0.23, 0.70, 0.10],
      [0.20, 0.84, 0.11],
      [0.195, 0.97, 0.16], // iconic exposed 4th mandibular tooth!
      [0.185, 1.11, 0.10],
      [0.14, 1.24, 0.10],
    ];
    for (const [x, z, h] of specs) {
      list.push({ x, y: 0.04, z, h });
      list.push({ x: -x, y: 0.04, z, h });
    }
    return list;
  }, []);

  // Dorsal osteoderm scute rows along the larger heavy back (4 longitudinal rows)
  const dorsalScutes = useMemo(() => {
    const rows: Array<{ x: number; y: number; z: number; s: number }> = [];
    for (let i = 0; i < 9; i++) {
      const u = i / 8; // 0 = hips (-0.96), 1 = shoulders (+0.96)
      const z = -0.96 + u * 1.92;
      const arch = Math.sin(u * Math.PI);
      const yBase = 0.66 + arch * 0.12;
      const xMed = 0.16 + arch * 0.05;
      const xLat = 0.36 + arch * 0.10;
      rows.push({ x: xMed, y: yBase, z, s: 1.15 + arch * 0.20 });
      rows.push({ x: -xMed, y: yBase, z, s: 1.15 + arch * 0.20 });
      if (i > 0 && i < 8) {
        rows.push({ x: xLat, y: yBase - 0.07, z, s: 0.90 + arch * 0.14 });
        rows.push({ x: -xLat, y: yBase - 0.07, z, s: 0.90 + arch * 0.14 });
      }
    }
    return rows;
  }, []);

  return (
    <group scale={scaleVec}>
      {/* === 1. MASSIVE, HEAVY-BODIED SALTWATER CROCODILE TORSO === */}
      <group scale={[1 + breath, 1 + breath * 0.8, 1]}>
        {/* Heavy broad barrel abdomen (1-ton apex predator bulk) */}
        <mesh position={[0, 0.41, 0]} scale={[1.48, 0.74, 2.48]} castShadow receiveShadow>
          <sphereGeometry args={[0.5, 24, 18]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#FFFFFF" map={skinTex ?? undefined} />
        </mesh>
        {/* Broad muscular pectoral chest */}
        <mesh position={[0, 0.42, 0.92]} scale={[1.22, 0.66, 1.14]} castShadow receiveShadow>
          <sphereGeometry args={[0.5, 18, 14]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#FFFFFF" map={skinTex ?? undefined} />
        </mesh>
        {/* Heavy pelvic haunches */}
        <mesh position={[0, 0.39, -0.94]} scale={[1.16, 0.64, 1.08]} castShadow receiveShadow>
          <sphereGeometry args={[0.5, 18, 14]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#FFFFFF" map={skinTex ?? undefined} />
        </mesh>
        {/* Cream/tan ribbed ventral underbelly */}
        <mesh position={[0, 0.24, 0.04]} scale={[1.28, 0.38, 2.42]} receiveShadow>
          <sphereGeometry args={[0.5, 18, 12]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#FFFFFF" map={bellyTex ?? undefined} />
        </mesh>
        {/* Darker olive-charcoal dorsal armor saddle */}
        <mesh position={[0, 0.62, -0.02]} scale={[1.02, 0.28, 2.14]} castShadow>
          <sphereGeometry args={[0.5, 18, 12]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={darkOlive} />
        </mesh>

        {/* 4-row armored dorsal osteoderm scutes */}
        {dorsalScutes.map((sc, i) => (
          <mesh key={i} position={[sc.x, sc.y, sc.z]} scale={[sc.s, sc.s, sc.s]} castShadow>
            <coneGeometry args={[0.082, 0.125, 4]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={scuteHex} />
          </mesh>
        ))}
      </group>

      {/* === 2. THICK MUSCULAR NECK & NUCHAL ARMOR SHIELD === */}
      <mesh position={[0, 0.42, 1.30]} scale={[0.96, 0.54, 0.86]} castShadow receiveShadow>
        <sphereGeometry args={[0.5, 16, 12]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color="#FFFFFF" map={skinTex ?? undefined} />
      </mesh>
      {/* Cream throat pouch */}
      <mesh position={[0, 0.25, 1.34]} scale={[0.78, 0.26, 0.78]}>
        <sphereGeometry args={[0.5, 14, 10]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color="#FFFFFF" map={bellyTex ?? undefined} />
      </mesh>
      {/* 2x2 Nuchal armor shield behind skull */}
      {([-0.17, 0.17] as const).map(nx =>
        ([1.18, 1.38] as const).map(nz => (
          <mesh key={`${nx}_${nz}`} position={[nx, 0.66, nz]} castShadow>
            <coneGeometry args={[0.08, 0.115, 4]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={scuteHex} />
          </mesh>
        )),
      )}

      {/* === 3. REALISTIC LOFTED SALTWATER CROCODILE HEAD === */}
      <group>
        {/* Seamless lofted 3D cranium + orbital drop + festooned rostrum + bulbous nose */}
        <mesh geometry={upperHeadGeo} castShadow receiveShadow>
          <meshToonMaterial gradientMap={toonGradient(3)} color="#FFFFFF" map={skinTex ?? undefined} side={THREE.DoubleSide} />
        </mesh>

        {/* Twin preorbital bony ridges converging down the snout (signature C. porosus trait) */}
        {([-1, 1] as const).map(side => (
          <mesh key={side} position={[side * 0.135, 0.54, 2.22]} rotation={[0.14, side * -0.15, 0]} scale={[0.095, 0.075, 0.78]} castShadow>
            <sphereGeometry args={[0.5, 10, 8]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={scuteHex} />
          </mesh>
        ))}

        {/* Prominent bony supraorbital brow ridges + predator eyes (or closed scaly eyelids when dead) */}
        {([-1, 1] as const).map(side => (
          <group key={side} position={[side * 0.25, 0.64, 1.74]}>
            {/* Sculpted scaly brow turret */}
            <mesh position={[0, 0.02, 0]} scale={[0.24, 0.18, 0.32]} castShadow>
              <sphereGeometry args={[0.5, 14, 10]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={darkOlive} />
            </mesh>
            {isDead ? (
              <>
                {/* Closed scaly eyelid */}
                <mesh position={[side * 0.072, 0.006, 0.040]} scale={[0.14, 0.13, 0.17]}>
                  <sphereGeometry args={[0.5, 12, 10]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={legHex} />
                </mesh>
                {/* Dark closed-eye crease line */}
                <mesh position={[side * 0.132, 0.002, 0.052]} rotation={[0, side * 0.28, 0]}>
                  <boxGeometry args={[0.022, 0.018, 0.115]} />
                  <meshBasicMaterial color="#181D14" />
                </mesh>
              </>
            ) : (
              <>
                {/* Dark orbital rim */}
                <mesh position={[side * 0.055, 0.005, 0.035]} scale={[0.15, 0.15, 0.18]}>
                  <sphereGeometry args={[0.5, 12, 10]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color="#1E2616" />
                </mesh>
                {/* Amber-gold predator eyeball */}
                <mesh position={[side * 0.075, 0.008, 0.042]}>
                  <sphereGeometry args={[0.068, 14, 12]} />
                  <meshStandardMaterial color="#F2C029" emissive="#C48510" emissiveIntensity={0.32} roughness={0.18} metalness={0.05} />
                </mesh>
                {/* Vertical black slit pupil */}
                <mesh position={[side * 0.132, 0.008, 0.060]} rotation={[0, side * 0.28, 0]}>
                  <boxGeometry args={[0.018, 0.098, 0.028]} />
                  <meshBasicMaterial color="#0D0F12" />
                </mesh>
                {/* Specular cornea highlight */}
                <mesh position={[side * 0.128, 0.036, 0.074]}>
                  <sphereGeometry args={[0.015, 6, 6]} />
                  <meshBasicMaterial color="#FFFDF5" />
                </mesh>
              </>
            )}
          </group>
        ))}

        {/* Raised terminal nostril dome + twin dark crescent nostril slits */}
        <mesh position={[0, 0.495, 2.82]} scale={[0.26, 0.11, 0.22]} castShadow>
          <sphereGeometry args={[0.5, 12, 10]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={darkOlive} />
        </mesh>
        {([-1, 1] as const).map(side => (
          <mesh key={side} position={[side * 0.06, 0.535, 2.84]} scale={[0.048, 0.028, 0.058]}>
            <sphereGeometry args={[0.5, 8, 6]} />
            <meshBasicMaterial color="#181D14" />
          </mesh>
        ))}

        {/* Upper jaw interlocking conical ivory teeth */}
        {upperTeeth.map((th, i) => (
          <mesh key={i} position={[th.x, th.y, th.z]} rotation={[Math.PI, 0, 0]} castShadow>
            <coneGeometry args={[0.030, th.h, 8]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#F5F0DF" />
          </mesh>
        ))}

        {/* Articulated lofted lower mandible (hinged at jaw joint, closed tight when dead) */}
        <group position={[0, isDead ? 0.275 : 0.24, 1.58]} rotation={[jawOpen, 0, 0]}>
          <mesh geometry={lowerMandibleGeo} castShadow receiveShadow>
            <meshToonMaterial gradientMap={toonGradient(3)} color="#FFFFFF" map={bellyTex ?? undefined} side={THREE.DoubleSide} />
          </mesh>
          {/* Fleshy dusty-rose inner mouth & tongue (hidden when mouth is closed) */}
          {!isDead && (
            <mesh position={[0, 0.045, 0.62]} scale={[0.38, 0.085, 0.86]}>
              <sphereGeometry args={[0.5, 12, 8]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#B05860" />
            </mesh>
          )}
          {/* Lower upturned teeth */}
          {lowerTeeth.map((th, i) => (
            <mesh key={i} position={[th.x, th.y, th.z]} castShadow>
              <coneGeometry args={[0.026, th.h, 8]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#EFE8D4" />
            </mesh>
          ))}
        </group>
      </group>

      {/* === 4. MUSCULAR SPLAYED 3-JOINTED FORE & HIND LIMBS WITH WEBBED CLAWED FEET === */}
      {([-1, 1] as const).map(side => (
        <group key={`limbs_${side}`}>
          {/* Forelimb */}
          <group position={[side * 0.58, 0.30, 0.80]}>
            <mesh position={[side * 0.18, -0.03, 0.02]} rotation={[0.15, side * -0.25, side * 1.18]} castShadow>
              <capsuleGeometry args={[0.145, 0.32, 8, 12]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={legHex} />
            </mesh>
            <mesh position={[side * 0.37, -0.14, 0.15]} rotation={[0.42, 0, side * 0.32]} castShadow>
              <capsuleGeometry args={[0.115, 0.25, 8, 12]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={footHex} />
            </mesh>
            <mesh position={[side * 0.43, -0.24, 0.28]} scale={[0.32, 0.10, 0.34]} castShadow receiveShadow>
              <sphereGeometry args={[0.5, 12, 8]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={footHex} />
            </mesh>
            {[-0.36, -0.12, 0.12, 0.36].map((ang, ti) => (
              <group key={ti} position={[side * 0.43, -0.255, 0.31]} rotation={[0, side * 0.2 + ang, 0]}>
                <mesh position={[0, 0, 0.15]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <capsuleGeometry args={[0.027, 0.10, 6, 8]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={footHex} />
                </mesh>
                <mesh position={[0, -0.008, 0.25]} rotation={[1.75, 0, 0]}>
                  <coneGeometry args={[0.022, 0.095, 6]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color="#D6CCB2" />
                </mesh>
              </group>
            ))}
          </group>

          {/* Hindlimb */}
          <group position={[side * 0.56, 0.30, -0.82]}>
            <mesh position={[side * 0.20, -0.03, -0.04]} rotation={[-0.18, side * 0.28, side * 1.12]} castShadow>
              <capsuleGeometry args={[0.18, 0.36, 8, 12]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={legHex} />
            </mesh>
            <mesh position={[side * 0.39, -0.15, 0.09]} rotation={[0.45, 0, side * 0.25]} castShadow>
              <capsuleGeometry args={[0.135, 0.29, 8, 12]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={footHex} />
            </mesh>
            <mesh position={[side * 0.45, -0.24, 0.25]} scale={[0.36, 0.105, 0.42]} castShadow receiveShadow>
              <sphereGeometry args={[0.5, 12, 8]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={footHex} />
            </mesh>
            {[-0.32, -0.10, 0.12, 0.34].map((ang, ti) => (
              <group key={ti} position={[side * 0.45, -0.255, 0.29]} rotation={[0, side * 0.18 + ang, 0]}>
                <mesh position={[0, 0, 0.18]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <capsuleGeometry args={[0.032, 0.12, 6, 8]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={footHex} />
                </mesh>
                <mesh position={[0, -0.008, 0.29]} rotation={[1.75, 0, 0]}>
                  <coneGeometry args={[0.026, 0.105, 6]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color="#D6CCB2" />
                </mesh>
              </group>
            ))}
          </group>
        </group>
      ))}

      {/* === 5. HEAVY SINUOUS 4-SEGMENT MUSCULAR TAIL WITH TWIN->SINGLE SERRATED CREST === */}
      <group position={[0, 0.36, -1.22]} rotation={[0, tailYaw1, 0]}>
        {/* Segment 1: heavy muscular tail base */}
        <mesh position={[0, 0, -0.42]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.05, 1.0, 0.80]} castShadow receiveShadow>
          <cylinderGeometry args={[0.35, 0.48, 0.88, 14]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#FFFFFF" map={skinTex ?? undefined} />
        </mesh>
        {([0, 1, 2] as const).map(i =>
          ([-1, 1] as const).map(side => (
            <mesh key={`t1_${i}_${side}`} position={[side * (0.15 - i * 0.025), 0.32 - i * 0.02, -0.14 - i * 0.27]} castShadow>
              <coneGeometry args={[0.065, 0.15, 4]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={scuteHex} />
            </mesh>
          )),
        )}

        {/* Segment 2: mid-tail */}
        <group position={[0, -0.02, -0.82]} rotation={[0, tailYaw2, 0]}>
          <mesh position={[0, 0, -0.38]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.88, 1.0, 0.90]} castShadow receiveShadow>
            <cylinderGeometry args={[0.24, 0.35, 0.82, 12]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={darkOlive} />
          </mesh>
          {([0, 1, 2] as const).map(i => (
            <mesh key={`t2_${i}`} position={[0, 0.28 - i * 0.02, -0.14 - i * 0.25]} scale={[0.6, 1, 1.2]} castShadow>
              <coneGeometry args={[0.068, 0.20, 4]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={scuteHex} />
            </mesh>
          ))}

          {/* Segment 3: laterally flattened swimming tail blade */}
          <group position={[0, -0.04, -0.76]} rotation={[0, tailYaw3, 0]}>
            <mesh position={[0, 0, -0.36]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.65, 1.0, 1.0]} castShadow>
              <cylinderGeometry args={[0.13, 0.24, 0.76, 10]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#FFFFFF" map={skinTex ?? undefined} />
            </mesh>
            {([0, 1, 2] as const).map(i => (
              <mesh key={`t3_${i}`} position={[0, 0.20 - i * 0.025, -0.12 - i * 0.23]} scale={[0.5, 1, 1.1]} castShadow>
                <coneGeometry args={[0.056, 0.18, 4]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color={scuteHex} />
              </mesh>
            ))}

            {/* Segment 4: whip-tapered tail tip */}
            <group position={[0, -0.03, -0.70]} rotation={[0, tailYaw4, 0]}>
              <mesh position={[0, 0, -0.32]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.55, 1.0, 1.0]} castShadow>
                <cylinderGeometry args={[0.03, 0.13, 0.68, 8]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color={darkOlive} />
              </mesh>
              {([0, 1] as const).map(i => (
                <mesh key={`t4_${i}`} position={[0, 0.11 - i * 0.035, -0.14 - i * 0.21]} scale={[0.45, 1, 1.0]}>
                  <coneGeometry args={[0.04, 0.11, 4]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={scuteHex} />
                </mesh>
              ))}
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};

// ---------------------------------------------------------------------------
// Realistic Museum-Grade Suspended Crocodile Skeleton
// Native length: ~6.2 units along Z (tail -3.4 to snout +2.8), centered at y = 0.
// Scaled cleanly by `size / [1.5, 1.2, 6.2]`.
// ---------------------------------------------------------------------------

export const CrocodileSkeleton3D: React.FC<{
  size?: [number, number, number];
  color?: string;
}> = ({ size = [1.5, 1.2, 6.2], color = "#EDE4CE" }) => {
  const boneTex = useMemo(() => getBoneTexture(color), [color]);
  const boneShade = useMemo(() => shadeHex(color, -18), [color]);
  const skullGeo = useMemo(() => makeSkeletonSkullGeo(), []);
  const lowerJawGeo = useMemo(() => makeCrocLowerJawGeo(), []);

  // Gentle organic S-curve vertebral column
  const spineCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.04, 1.85),
        new THREE.Vector3(0.08, 0.09, 0.95),
        new THREE.Vector3(0.06, 0.07, 0.0),
        new THREE.Vector3(-0.04, 0.03, -0.95),
        new THREE.Vector3(-0.18, -0.02, -2.15),
        new THREE.Vector3(-0.08, 0.02, -3.45),
      ]),
    [],
  );

  const spineTubeGeo = useMemo(
    () => new THREE.TubeGeometry(spineCurve, 36, 0.052, 8, false),
    [spineCurve],
  );

  // Sample vertebrae along spine for neural spines, centra, and caudal chevrons
  const vertebrae = useMemo(() => {
    const items: Array<{ pos: [number, number, number]; u: number; scale: number }> = [];
    const count = 26;
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1);
      const pt = spineCurve.getPoint(u);
      const scale = u < 0.55 ? 1.0 - Math.abs(u - 0.25) * 0.25 : Math.max(0.22, 1.0 - (u - 0.55) * 1.75);
      items.push({ pos: [pt.x, pt.y, pt.z], u, scale });
    }
    return items;
  }, [spineCurve]);

  // Anatomically curved C-shaped thoracic rib pairs (TubeGeometry along 3D arcs)
  const ribGeos = useMemo(() => {
    const pairs: Array<{ left: THREE.TubeGeometry; right: THREE.TubeGeometry; z: number }> = [];
    const count = 10;
    for (let i = 0; i < count; i++) {
      const u = 0.16 + (i / (count - 1)) * 0.34; // thoracic region along spine
      const origin = spineCurve.getPoint(u);
      const arch = Math.sin((i / (count - 1)) * Math.PI);
      const width = 0.24 + arch * 0.24;
      const depth = 0.28 + arch * 0.18;
      const radius = 0.021;

      const makeRib = (side: number) => {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(origin.x, origin.y, origin.z),
          new THREE.Vector3(origin.x + side * width * 0.72, origin.y - depth * 0.18, origin.z - 0.05),
          new THREE.Vector3(origin.x + side * width, origin.y - depth * 0.62, origin.z - 0.10),
          new THREE.Vector3(origin.x + side * width * 0.48, origin.y - depth, origin.z - 0.08),
          new THREE.Vector3(origin.x + side * 0.05, origin.y - depth * 1.04, origin.z - 0.06),
        ]);
        return new THREE.TubeGeometry(curve, 12, radius, 6, false);
      };
      pairs.push({ left: makeRib(-1), right: makeRib(1), z: origin.z });
    }
    return pairs;
  }, [spineCurve]);

  // Sternum & gastralia (ventral belly ribs connecting bottom of ribcage)
  const sternumGeo = useMemo(() => {
    const p1 = spineCurve.getPoint(0.18);
    const p2 = spineCurve.getPoint(0.46);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(p1.x, p1.y - 0.36, p1.z - 0.05),
      new THREE.Vector3((p1.x + p2.x) * 0.5, (p1.y + p2.y) * 0.5 - 0.47, (p1.z + p2.z) * 0.5 - 0.07),
      new THREE.Vector3(p2.x, p2.y - 0.34, p2.z - 0.06),
    ]);
    return new THREE.TubeGeometry(curve, 12, 0.024, 6, false);
  }, [spineCurve]);

  const shoulderPt = useMemo(() => spineCurve.getPoint(0.16), [spineCurve]);
  const hipPt = useMemo(() => spineCurve.getPoint(0.54), [spineCurve]);

  const scaleVec: [number, number, number] = [
    size[0] / 1.5,
    size[1] / 1.2,
    size[2] / 6.2,
  ];

  // Skull teeth
  const skullTeeth = useMemo(() => {
    const list: Array<{ x: number; z: number; h: number }> = [];
    const specs: Array<[number, number, number]> = [
      [0.23, 0.24, 0.08],
      [0.20, 0.40, 0.11],
      [0.17, 0.55, 0.12],
      [0.145, 0.70, 0.10],
      [0.135, 0.85, 0.09],
      [0.13, 0.99, 0.10],
    ];
    for (const [x, z, h] of specs) {
      list.push({ x, z, h });
      list.push({ x: -x, z, h });
    }
    return list;
  }, []);

  return (
    <group scale={scaleVec}>
      {/* === 1. ARTICULATED S-CURVED VERTEBRAL COLUMN === */}
      <mesh geometry={spineTubeGeo} castShadow>
        <meshToonMaterial gradientMap={toonGradient(3)} color="#FFFFFF" map={boneTex ?? undefined} />
      </mesh>
      {vertebrae.map((v, i) => (
        <group key={i} position={v.pos} scale={[v.scale, v.scale, v.scale]}>
          {/* Vertebral centrum ring */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.068, 0.068, 0.09, 8]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={boneShade} />
          </mesh>
          {/* Dorsal neural spine */}
          <mesh position={[0, 0.11, 0]} rotation={[-0.22, 0, 0]} castShadow>
            <boxGeometry args={[0.032, 0.17, 0.065]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#FFFFFF" map={boneTex ?? undefined} />
          </mesh>
          {/* Caudal chevron bones underneath the tail */}
          {v.u > 0.58 && v.u < 0.92 && (
            <mesh position={[0, -0.09, -0.02]} rotation={[0.35, 0, 0]}>
              <boxGeometry args={[0.022, 0.13, 0.032]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={boneShade} />
            </mesh>
          )}
        </group>
      ))}

      {/* === 2. CURVED THORACIC RIBCAGE + STERNUM / GASTRALIA === */}
      {ribGeos.map((r, i) => (
        <group key={i}>
          <mesh geometry={r.left} castShadow>
            <meshToonMaterial gradientMap={toonGradient(3)} color="#FFFFFF" map={boneTex ?? undefined} />
          </mesh>
          <mesh geometry={r.right} castShadow>
            <meshToonMaterial gradientMap={toonGradient(3)} color="#FFFFFF" map={boneTex ?? undefined} />
          </mesh>
        </group>
      ))}
      <mesh geometry={sternumGeo}>
        <meshToonMaterial gradientMap={toonGradient(3)} color={boneShade} />
      </mesh>

      {/* === 3. REALISTIC MUSEUM CROCODILE SKULL === */}
      <group position={[0, 0.06, 1.85]}>
        {/* Sculpted upper cranium & rostrum */}
        <mesh geometry={skullGeo} position={[0, 0.04, 0.08]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <meshToonMaterial gradientMap={toonGradient(3)} color="#FFFFFF" map={boneTex ?? undefined} />
        </mesh>
        {/* Cranial table & quadrate back of skull */}
        <mesh position={[0, 0.09, 0.02]} scale={[0.56, 0.22, 0.42]} castShadow>
          <sphereGeometry args={[0.5, 14, 10]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#FFFFFF" map={boneTex ?? undefined} />
        </mesh>
        {/* Recessed dark orbital eye sockets */}
        {([-1, 1] as const).map(side => (
          <mesh key={`orb_${side}`} position={[side * 0.16, 0.14, 0.24]} scale={[0.13, 0.10, 0.19]}>
            <sphereGeometry args={[0.5, 10, 8]} />
            <meshBasicMaterial color="#2A2722" />
          </mesh>
        ))}
        {/* Twin supratemporal fenestrae on top of cranial table */}
        {([-1, 1] as const).map(side => (
          <mesh key={`stf_${side}`} position={[side * 0.10, 0.19, 0.04]} scale={[0.08, 0.03, 0.11]}>
            <sphereGeometry args={[0.5, 8, 6]} />
            <meshBasicMaterial color="#2E2A24" />
          </mesh>
        ))}
        {/* External naris (nostril cavity at snout tip) */}
        <mesh position={[0, 0.11, 1.12]} scale={[0.10, 0.04, 0.11]}>
          <sphereGeometry args={[0.5, 8, 6]} />
          <meshBasicMaterial color="#2A2722" />
        </mesh>
        {/* Upper ivory teeth */}
        {skullTeeth.map((th, i) => (
          <mesh key={`ut_${i}`} position={[th.x, -0.04, th.z + 0.06]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.024, th.h, 7]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#F8F4E8" />
          </mesh>
        ))}

        {/* Articulated lower jawbone (slightly agape) + mandibular fenestra */}
        <group position={[0, -0.07, 0.04]} rotation={[0.18, 0, 0]}>
          <mesh geometry={lowerJawGeo} position={[0, -0.04, 0.04]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <meshToonMaterial gradientMap={toonGradient(3)} color={boneShade} />
          </mesh>
          {/* External mandibular fenestrae on rear jaw sides */}
          {([-1, 1] as const).map(side => (
            <mesh key={`mf_${side}`} position={[side * 0.27, -0.03, 0.22]} scale={[0.04, 0.07, 0.16]}>
              <sphereGeometry args={[0.5, 8, 6]} />
              <meshBasicMaterial color="#2E2A24" />
            </mesh>
          ))}
          {/* Lower ivory teeth */}
          {skullTeeth.slice(0, 10).map((th, i) => (
            <mesh key={`lt_${i}`} position={[th.x * 0.86, 0.03, th.z + 0.04]}>
              <coneGeometry args={[0.020, th.h * 0.85, 7]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#F5EFE0" />
            </mesh>
          ))}
        </group>
      </group>

      {/* === 4. ANCHORED PECTORAL GIRDLE + ARTICULATED FORELIMB BONES === */}
      <group position={[shoulderPt.x, shoulderPt.y, shoulderPt.z]}>
        {([-1, 1] as const).map(side => (
          <group key={`fore_${side}`}>
            {/* Scapula blade hugging the spine/ribcage */}
            <mesh position={[side * 0.16, -0.08, 0]} rotation={[0, 0, side * 0.45]} castShadow>
              <boxGeometry args={[0.06, 0.30, 0.12]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={boneShade} />
            </mesh>
            {/* Humerus connected directly to glenoid socket */}
            <group position={[side * 0.24, -0.18, 0.02]} rotation={[0.25, side * -0.15, side * 0.65]}>
              <mesh position={[0, -0.15, 0]} castShadow>
                <capsuleGeometry args={[0.042, 0.24, 6, 10]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color="#FFFFFF" map={boneTex ?? undefined} />
              </mesh>
              {/* Elbow -> paired radius & ulna */}
              <group position={[0, -0.30, 0]} rotation={[-0.65, 0, side * -0.35]}>
                <mesh position={[0.022, -0.13, 0]} castShadow>
                  <capsuleGeometry args={[0.024, 0.22, 6, 8]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color="#FFFFFF" map={boneTex ?? undefined} />
                </mesh>
                <mesh position={[-0.022, -0.13, 0]} castShadow>
                  <capsuleGeometry args={[0.022, 0.22, 6, 8]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={boneShade} />
                </mesh>
                {/* Splayed metacarpals / phalanges */}
                {[-0.3, -0.1, 0.1, 0.3].map((ang, fi) => (
                  <mesh key={fi} position={[Math.sin(ang) * 0.07, -0.29, Math.cos(ang) * 0.03]} rotation={[0.4, 0, -ang]}>
                    <capsuleGeometry args={[0.014, 0.09, 4, 6]} />
                    <meshToonMaterial gradientMap={toonGradient(3)} color={boneShade} />
                  </mesh>
                ))}
              </group>
            </group>
          </group>
        ))}
      </group>

      {/* === 5. ANCHORED PELVIC GIRDLE + ARTICULATED HINDLIMB BONES === */}
      <group position={[hipPt.x, hipPt.y, hipPt.z]}>
        {/* Sacral pelvic bridge fused directly to spine */}
        <mesh position={[0, -0.04, 0]} castShadow>
          <boxGeometry args={[0.42, 0.12, 0.24]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={boneShade} />
        </mesh>
        {([-1, 1] as const).map(side => (
          <group key={`hind_${side}`}>
            {/* Femur connected directly into hip acetabulum */}
            <group position={[side * 0.22, -0.10, -0.02]} rotation={[-0.25, side * 0.15, side * 0.55]}>
              <mesh position={[0, -0.17, 0]} castShadow>
                <capsuleGeometry args={[0.048, 0.28, 6, 10]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color="#FFFFFF" map={boneTex ?? undefined} />
              </mesh>
              {/* Knee -> paired tibia & fibula */}
              <group position={[0, -0.34, 0]} rotation={[0.55, 0, side * -0.28]}>
                <mesh position={[0.024, -0.15, 0]} castShadow>
                  <capsuleGeometry args={[0.028, 0.25, 6, 8]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color="#FFFFFF" map={boneTex ?? undefined} />
                </mesh>
                <mesh position={[-0.024, -0.15, 0]} castShadow>
                  <capsuleGeometry args={[0.022, 0.25, 6, 8]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={boneShade} />
                </mesh>
                {/* Splayed metatarsals / phalanges */}
                {[-0.28, -0.09, 0.10, 0.28].map((ang, fi) => (
                  <mesh key={fi} position={[Math.sin(ang) * 0.08, -0.33, Math.cos(ang) * 0.04]} rotation={[-0.35, 0, -ang]}>
                    <capsuleGeometry args={[0.015, 0.11, 4, 6]} />
                    <meshToonMaterial gradientMap={toonGradient(3)} color={boneShade} />
                  </mesh>
                ))}
              </group>
            </group>
          </group>
        ))}
      </group>

      {/* === 6. MUSEUM STEEL SUSPENSION CABLES === */}
      {([
        [shoulderPt.x, shoulderPt.z],
        [hipPt.x, hipPt.z],
        [-0.14, -2.15],
      ] as const).map(([cx, cz], idx) => (
        <mesh key={`wire_${idx}`} position={[cx, 2.4, cz]}>
          <cylinderGeometry args={[0.008, 0.008, 4.8, 6]} />
          <meshStandardMaterial color="#5E6466" roughness={0.35} metalness={0.78} />
        </mesh>
      ))}
    </group>
  );
};
