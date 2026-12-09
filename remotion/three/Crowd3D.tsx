import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { CrowdSpec } from "../../src/script/scriptJson.js";
import { toonGradient } from "./toon";

/** Per-member organic bob and cheer/wave intensity at time `tSec` (starts at `cheerS`): [lift, armsUp 0..1]. */
export function crowdMotion(i: number, tSec: number, cheerS: number | undefined): [number, number] {
  const phase = (i * 1.6180339) % (Math.PI * 2);
  const idle = Math.sin(tSec * 1.85 + phase) * 0.016;
  if (cheerS === undefined) return [idle, 0];
  // Staggered human reaction delay (0..0.38s) so crowd members don't snap up on the exact same frame
  const stagger = ((i * 0.137) % 0.38);
  const elapsed = tSec - (cheerS + stagger);
  if (elapsed <= 0) return [idle, 0];
  const k = Math.min(1, elapsed / 0.32);
  const smoothK = k * k * (3 - 2 * k);
  // Smooth C∞ rhythmic bounce (sin^2) instead of sharp pogo-stick peaks
  const bounce = Math.pow(Math.sin(elapsed * 2.8 + phase), 2) * 0.085 * smoothK;
  return [idle + bounce, smoothK];
}

// Shared lightweight instanced geometries (CPU-friendly: ~9 draw calls per crowd block)
const LEG_GEO = new THREE.CapsuleGeometry(0.082, 0.56, 3, 8);
const SHOE_GEO = new THREE.BoxGeometry(0.14, 0.085, 0.24);
const TORSO_GEO = new THREE.CylinderGeometry(0.19, 0.23, 0.62, 10);
const NECK_GEO = new THREE.CylinderGeometry(0.068, 0.075, 0.11, 8);
const HEAD_GEO = new THREE.SphereGeometry(0.185, 12, 10);
const HAIR_GEO = new THREE.SphereGeometry(0.198, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62);
const EYE_GEO = new THREE.SphereGeometry(0.022, 6, 6);
const ARM_GEO = new THREE.CapsuleGeometry(0.06, 0.40, 3, 8);
const HAND_GEO = new THREE.SphereGeometry(0.058, 8, 6);
const SHADOW_GEO = new THREE.CircleGeometry(0.32, 14);
SHADOW_GEO.rotateX(-Math.PI / 2);

const SKINS = ["#F1C9A5", "#E2B48A", "#D19E72", "#B88257", "#8E5E3E"];
const HAIRS = ["#2A2018", "#4A3222", "#6E4A2E", "#1F242D", "#8C6A4A", "#9E9A93", "#7C3E24"];
const TROUSERS = ["#3B3530", "#4A4640", "#2F3542", "#5C4B3B", "#3A443D", "#4F3F36"];

function hash01(i: number, salt: number): number {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * Illustrated cel-shaded 3D background crowd with realistic human proportions (~1.6–1.9 u tall):
 * grounded shoes & legs, tapered outfits, necks, oval heads, varied hair/headwear caps,
 * forward-looking eyes, shoulder-pivoted sleeved arms with skin hands, contact shadows,
 * and smooth staggered organic sway/cheering.
 */
const CrowdBlock: React.FC<{ spec: CrowdSpec; tSec: number; cheerS?: number }> = ({ spec, tSec, cheerS }) => {
  const rows = spec.rows ?? 3;
  const cols = spec.cols ?? 6;
  const n = rows * cols;
  const spacing = spec.spacing ?? 0.85;

  const shadowRef = useRef<THREE.InstancedMesh>(null);
  const legRef = useRef<THREE.InstancedMesh>(null);
  const shoeRef = useRef<THREE.InstancedMesh>(null);
  const torsoRef = useRef<THREE.InstancedMesh>(null);
  const neckRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);
  const hairRef = useRef<THREE.InstancedMesh>(null);
  const eyeRef = useRef<THREE.InstancedMesh>(null);
  const armRef = useRef<THREE.InstancedMesh>(null);
  const handRef = useRef<THREE.InstancedMesh>(null);

  const colors = useMemo(
    () => (spec.colors?.length ? spec.colors : ["#9A4A3C", "#3F6E8C", "#C9A13B", "#4E7A4A", "#6B4E7A", "#B06A3A"]),
    [spec.colors],
  );
  const grad = useMemo(() => toonGradient(3), []);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const qYaw = new THREE.Quaternion();
    const qTilt = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const pos = new THREE.Vector3();
    const c = new THREE.Color();
    const upAxis = new THREE.Vector3(0, 1, 0);
    const zAxis = new THREE.Vector3(0, 0, 1);

    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / cols);
      const k = i % cols;

      // Natural organic crowd staggering (never a rigid grid)
      const jitterX = (hash01(i, 1) - 0.5) * 0.24;
      const jitterZ = (hash01(i, 2) - 0.5) * 0.22;
      const x = (k - (cols - 1) / 2) * spacing + (r % 2 ? spacing * 0.48 : 0) + jitterX;
      const z = -r * spacing * 0.92 + jitterZ;

      // Realistic adult height & build variation (~1.58–1.86 u)
      const h = 0.88 + hash01(i, 3) * 0.2;
      const widthScale = 0.9 + hash01(i, 4) * 0.22;
      const phase = (i * 1.6180339) % (Math.PI * 2);

      const [lift, arms] = crowdMotion(i, tSec, cheerS);
      const swayZ = Math.sin(tSec * 1.55 + phase) * (0.032 + arms * 0.045);
      const baseYaw = (hash01(i, 5) - 0.5) * 0.42 + Math.sin(tSec * 0.85 + phase) * 0.1;

      const outfitColor = colors[i % colors.length]!;
      const skinColor = SKINS[Math.floor(hash01(i, 6) * SKINS.length)]!;
      const hairColor = HAIRS[Math.floor(hash01(i, 7) * HAIRS.length)]!;
      const trouserColor = TROUSERS[Math.floor(hash01(i, 8) * TROUSERS.length)]!;

      // 1. Grounded contact shadow disc
      m.compose(pos.set(x, 0.015, z), q.identity(), s.set(widthScale, 1, 0.82));
      shadowRef.current?.setMatrixAt(i, m);

      // 2. Grounded legs & shoes
      const hipY = 0.74 * h + lift * 0.65;
      qYaw.setFromAxisAngle(upAxis, baseYaw);
      for (const side of [-1, 1] as const) {
        const idx2 = i * 2 + (side > 0 ? 1 : 0);
        const legOffX = side * 0.115 * widthScale;
        const cosY = Math.cos(baseYaw);
        const sinY = Math.sin(baseYaw);
        const lx = x + legOffX * cosY;
        const lz = z - legOffX * sinY;

        // Subtle knee-step sway when cheering
        const legRotZ = side * 0.04 - swayZ * 0.35;
        qTilt.setFromAxisAngle(zAxis, legRotZ);
        q.copy(qYaw).multiply(qTilt);
        m.compose(pos.set(lx, 0.39 * h + lift * 0.3, lz), q, s.set(1, h, 1));
        legRef.current?.setMatrixAt(idx2, m);
        legRef.current?.setColorAt(idx2, c.set(trouserColor));

        // Grounded shoe at foot base
        m.compose(pos.set(lx + sinY * 0.04, 0.044, lz + cosY * 0.04), qYaw, s.set(1, 1, 1));
        shoeRef.current?.setMatrixAt(idx2, m);
        shoeRef.current?.setColorAt(idx2, c.set("#1F1B1A"));
      }

      // 3. Sculpted tapered torso / tunic
      const torsoY = hipY + 0.31 * h;
      qTilt.setFromAxisAngle(zAxis, swayZ);
      q.copy(qYaw).multiply(qTilt);
      m.compose(pos.set(x, torsoY, z), q, s.set(widthScale, h, 0.84));
      torsoRef.current?.setMatrixAt(i, m);
      torsoRef.current?.setColorAt(i, c.set(outfitColor));

      // 4. Neck + slightly oval head + hair/headscarf cap + forward-looking eyes
      const shoulderY = hipY + 0.59 * h;
      const headX = x - Math.sin(swayZ) * 0.32 * h;
      const headY = shoulderY + 0.21 * h;

      m.compose(pos.set(x - Math.sin(swayZ) * 0.18 * h, shoulderY + 0.045 * h, z), q, s.set(1, h, 1));
      neckRef.current?.setMatrixAt(i, m);
      neckRef.current?.setColorAt(i, c.set(skinColor));

      const headYaw = baseYaw + Math.sin(tSec * 1.1 + phase * 1.7) * 0.12;
      qYaw.setFromAxisAngle(upAxis, headYaw);
      qTilt.setFromAxisAngle(zAxis, -swayZ * 0.45);
      q.copy(qYaw).multiply(qTilt);

      m.compose(pos.set(headX, headY, z), q, s.set(0.92, 1.04, 0.94));
      headRef.current?.setMatrixAt(i, m);
      headRef.current?.setColorAt(i, c.set(skinColor));

      // Varied hair cap / headscarf volume per person
      const hairScaleY = 0.96 + hash01(i, 9) * 0.22;
      const hairScaleX = 0.96 + hash01(i, 10) * 0.14;
      m.compose(pos.set(headX, headY + 0.028, z - 0.012), q, s.set(hairScaleX, hairScaleY, 1.02));
      hairRef.current?.setMatrixAt(i, m);
      hairRef.current?.setColorAt(i, c.set(hairColor));

      // Crisp forward eyes on front face (+Z in head local space)
      const cosH = Math.cos(headYaw);
      const sinH = Math.sin(headYaw);
      for (const side of [-1, 1] as const) {
        const idx2 = i * 2 + (side > 0 ? 1 : 0);
        const exLocal = side * 0.062;
        const ezLocal = 0.168;
        const ex = headX + exLocal * cosH + ezLocal * sinH;
        const ez = z - exLocal * sinH + ezLocal * cosH;
        m.compose(pos.set(ex, headY + 0.018, ez), q, s.set(1, 1, 1));
        eyeRef.current?.setMatrixAt(idx2, m);
      }

      // 5. Shoulder-pivoted sleeved arms + skin hands
      const armLen = 0.46 * h;
      const cosB = Math.cos(baseYaw);
      const sinB = Math.sin(baseYaw);
      qYaw.setFromAxisAngle(upAxis, baseYaw);

      for (const side of [-1, 1] as const) {
        const idx2 = i * 2 + (side > 0 ? 1 : 0);
        // Natural alternating wave when cheering; relaxed slight swing when idle
        const wave = Math.sin(tSec * 4.4 + phase + (side > 0 ? 0 : 1.1)) * 0.24 * arms;
        const idleSwing = Math.sin(tSec * 1.85 + phase + (side > 0 ? 0 : Math.PI)) * 0.08;
        // 0 = hanging straight down; ~2.55 rad = raised overhead cheering
        const armAngle = side * (0.16 + idleSwing + arms * 2.38 + wave);

        const shLocalX = side * (0.215 * widthScale);
        const shX = x - Math.sin(swayZ) * 0.22 * h + shLocalX * cosB;
        const shY = shoulderY - 0.03 * h;
        const shZ = z - shLocalX * sinB;

        // Arm midpoint along the rotated arm vector (pointing down at angle 0)
        const dirX = Math.sin(armAngle);
        const dirY = -Math.cos(armAngle);
        const midX = shX + dirX * (armLen * 0.5) * cosB;
        const midY = shY + dirY * (armLen * 0.5);
        const midZ = shZ - dirX * (armLen * 0.5) * sinB;

        qTilt.setFromAxisAngle(zAxis, armAngle);
        q.copy(qYaw).multiply(qTilt);
        m.compose(pos.set(midX, midY, midZ), q, s.set(1, h, 1));
        armRef.current?.setMatrixAt(idx2, m);
        armRef.current?.setColorAt(idx2, c.set(outfitColor));

        // Skin-toned hand at the wrist tip
        const handX = shX + dirX * (armLen * 0.98) * cosB;
        const handY = shY + dirY * (armLen * 0.98);
        const handZ = shZ - dirX * (armLen * 0.98) * sinB;
        m.compose(pos.set(handX, handY, handZ), q, s.set(1, 1, 1));
        handRef.current?.setMatrixAt(idx2, m);
        handRef.current?.setColorAt(idx2, c.set(skinColor));
      }
    }

    for (const ref of [shadowRef, legRef, shoeRef, torsoRef, neckRef, headRef, hairRef, eyeRef, armRef, handRef]) {
      if (!ref.current) continue;
      ref.current.instanceMatrix.needsUpdate = true;
      if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group position={[spec.pos[0], 0, spec.pos[1]]} rotation={[0, spec.rotY ?? 0, 0]}>
      <instancedMesh ref={shadowRef} args={[SHADOW_GEO, undefined, n]}>
        <meshBasicMaterial color="#0F172A" transparent opacity={0.16} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={legRef} args={[LEG_GEO, undefined, n * 2]} castShadow receiveShadow>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
      <instancedMesh ref={shoeRef} args={[SHOE_GEO, undefined, n * 2]} receiveShadow>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
      <instancedMesh ref={torsoRef} args={[TORSO_GEO, undefined, n]} castShadow receiveShadow>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
      <instancedMesh ref={neckRef} args={[NECK_GEO, undefined, n]}>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
      <instancedMesh ref={headRef} args={[HEAD_GEO, undefined, n]} castShadow>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
      <instancedMesh ref={hairRef} args={[HAIR_GEO, undefined, n]} castShadow>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
      <instancedMesh ref={eyeRef} args={[EYE_GEO, undefined, n * 2]}>
        <meshBasicMaterial color="#1D1D1F" />
      </instancedMesh>
      <instancedMesh ref={armRef} args={[ARM_GEO, undefined, n * 2]} castShadow>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
      <instancedMesh ref={handRef} args={[HAND_GEO, undefined, n * 2]}>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
    </group>
  );
};

/** Background crowds (stadium, rally, market, audience) as illustrated cel-shaded instanced figures. */
export const Crowd3D: React.FC<{ crowds: CrowdSpec[]; frame: number; durationFrames: number; fps: number }> = ({ crowds, frame, durationFrames, fps }) => (
  <>
    {crowds.map((c, i) => (
      <CrowdBlock
        key={i}
        spec={c}
        tSec={frame / Math.max(1, fps)}
        {...(c.cheerAtPct !== undefined ? { cheerS: (c.cheerAtPct * Math.max(1, durationFrames - 1)) / Math.max(1, fps) } : {})}
      />
    ))}
  </>
);
