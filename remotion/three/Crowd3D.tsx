import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { CrowdSpec, SceneEra } from "../../src/script/scriptJson.js";
import { toonGradient } from "./toon";

/** Per-member organic bob and cheer/wave intensity at time `tSec` (starts at `cheerS`): [lift, armsUp 0..1]. */
/** Uniform scale bringing 3D crowd figures (~1.66u base) up to match 2D Character2D3D height (~2.06u). */
export const CROWD_CHARACTER_SCALE = 1.24;

export function crowdMotion(i: number, tSec: number, cheerS: number | undefined): [number, number] {
  const phase = (i * 1.6180339) % (Math.PI * 2);
  const idle = Math.sin(tSec * 1.85 + phase) * 0.015;
  if (cheerS === undefined) return [idle, 0];
  // Staggered human reaction delay (0..0.38s) so crowd members don't snap up on the exact same frame
  const stagger = (i * 0.137) % 0.38;
  const elapsed = tSec - (cheerS + stagger);
  if (elapsed <= 0) return [idle, 0];
  const k = Math.min(1, elapsed / 0.34);
  const smoothK = k * k * (3 - 2 * k);
  const bounce = Math.pow(Math.sin(elapsed * 2.7 + phase), 2) * 0.08 * smoothK;
  return [idle + bounce, smoothK];
}

// Shared lightweight instanced geometries (CPU-friendly: ~16 draw calls per crowd block regardless of crowd size)
const LEG_GEO = new THREE.CapsuleGeometry(0.078, 0.54, 3, 8);
const SKIRT_GEO = new THREE.CylinderGeometry(0.185, 0.30, 0.66, 12);
const SHOE_GEO = new THREE.BoxGeometry(0.135, 0.085, 0.24);
const TORSO_GEO = new THREE.CylinderGeometry(0.19, 0.225, 0.58, 10);
const BELT_GEO = new THREE.CylinderGeometry(0.224, 0.228, 0.08, 10);
const COLLAR_GEO = new THREE.TorusGeometry(0.125, 0.032, 6, 12);
COLLAR_GEO.rotateX(Math.PI / 2);

const NECK_GEO = new THREE.CylinderGeometry(0.064, 0.072, 0.11, 8);
const HEAD_GEO = new THREE.SphereGeometry(0.18, 12, 10);
const HAIR_GEO = new THREE.SphereGeometry(0.196, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62);
const LONG_HAIR_GEO = new THREE.CapsuleGeometry(0.135, 0.28, 3, 8);
const BEARD_GEO = new THREE.SphereGeometry(0.145, 10, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55);
const HAT_CROWN_GEO = new THREE.CylinderGeometry(0.175, 0.205, 0.15, 12);
const HAT_BRIM_GEO = new THREE.CylinderGeometry(0.32, 0.33, 0.032, 14);

const EYE_GEO = new THREE.SphereGeometry(0.02, 6, 6);
const BROW_GEO = new THREE.BoxGeometry(0.048, 0.013, 0.014);
const MOUTH_GEO = new THREE.SphereGeometry(0.026, 8, 6);

const UPPER_ARM_GEO = new THREE.CapsuleGeometry(0.056, 0.22, 3, 8);
const FOREARM_GEO = new THREE.CapsuleGeometry(0.05, 0.20, 3, 8);
const HAND_GEO = new THREE.SphereGeometry(0.054, 8, 6);
const SHADOW_GEO = new THREE.CircleGeometry(0.33, 14);
SHADOW_GEO.rotateX(-Math.PI / 2);

const SKINS = ["#F1C9A5", "#E2B48A", "#D19E72", "#B88257", "#8E5E3E"];
const HAIRS = ["#261C15", "#4A3222", "#6E4A2E", "#1E222B", "#8C6A4A", "#A6A198", "#7D3C22"];
const TROUSERS = ["#3B3530", "#4A4640", "#2F3542", "#5C4B3B", "#3A443D", "#4F3F36"];
const COLLAR_COLORS = ["#F2EAD8", "#E4D9BF", "#D8CBB0", "#CBD5E1", "#E6C994"];
const BELT_COLORS = ["#3B2618", "#4A3222", "#26201D", "#6B4423", "#2B3442"];
const HISTORICAL_HATS = ["#E8DFC8", "#D8CBB0", "#6E4A2E", "#5C4B3B", "#4A5D4E", "#7C3E24", "#8C7B5E"];
const MODERN_HATS = ["#1E293B", "#334155", "#7F1D1D", "#1E3A5F", "#3F6212", "#475569"];

function hash01(i: number, salt: number): number {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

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

/**
 * Illustrated cel-shaded 3D background crowd with realistic human proportions, era-accurate clothing
 * (tunics, waist belts, collars/scarves, mixed trousers & flared skirts/robes, grounded shoes),
 * varied hairstyles + long hair + beards + era headwear (headscarves, berets, wide-brim hats, caps),
 * expressive faces (eyes, brows, animated mouths), and 2-joint bent-elbow arms performing diverse
 * human actions (watching, hands-on-hips, folded arms, pointing, clapping, fist-pumping, waving, dancing).
 */
const CrowdBlock: React.FC<{ spec: CrowdSpec; tSec: number; cheerS?: number; era?: SceneEra }> = ({
  spec,
  tSec,
  cheerS,
  era,
}) => {
  const rows = spec.rows ?? 3;
  const cols = spec.cols ?? 6;
  const n = rows * cols;
  const spacing = spec.spacing ?? 0.85;
  const behavior = spec.behavior ?? "watch";
  const isHistorical = era === "ancient" || era === "medieval" || era === "renaissance" || era === "early-modern";

  const shadowRef = useRef<THREE.InstancedMesh>(null);
  const legRef = useRef<THREE.InstancedMesh>(null);
  const skirtRef = useRef<THREE.InstancedMesh>(null);
  const shoeRef = useRef<THREE.InstancedMesh>(null);
  const torsoRef = useRef<THREE.InstancedMesh>(null);
  const beltRef = useRef<THREE.InstancedMesh>(null);
  const collarRef = useRef<THREE.InstancedMesh>(null);
  const neckRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);
  const hairRef = useRef<THREE.InstancedMesh>(null);
  const longHairRef = useRef<THREE.InstancedMesh>(null);
  const beardRef = useRef<THREE.InstancedMesh>(null);
  const hatCrownRef = useRef<THREE.InstancedMesh>(null);
  const hatBrimRef = useRef<THREE.InstancedMesh>(null);
  const eyeRef = useRef<THREE.InstancedMesh>(null);
  const browRef = useRef<THREE.InstancedMesh>(null);
  const mouthRef = useRef<THREE.InstancedMesh>(null);
  const upperArmRef = useRef<THREE.InstancedMesh>(null);
  const forearmRef = useRef<THREE.InstancedMesh>(null);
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
    const qArm = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const pos = new THREE.Vector3();
    const zeroScale = new THREE.Vector3(0, 0, 0);
    const c = new THREE.Color();
    const upAxis = new THREE.Vector3(0, 1, 0);
    const xAxis = new THREE.Vector3(1, 0, 0);
    const zAxis = new THREE.Vector3(0, 0, 1);

    const hatPalette = isHistorical ? HISTORICAL_HATS : MODERN_HATS;

    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / cols);
      const k = i % cols;

      // Natural organic crowd staggering (never a rigid grid); keep spacing calibrated in world units under CROWD_CHARACTER_SCALE
      const localSpacing = Math.max(0.62, spacing / CROWD_CHARACTER_SCALE);
      const jitterX = (hash01(i, 1) - 0.5) * 0.22;
      const jitterZ = (hash01(i, 2) - 0.5) * 0.2;
      const baseX = (k - (cols - 1) / 2) * localSpacing + (r % 2 ? localSpacing * 0.48 : 0) + jitterX;
      const z = -r * localSpacing * 0.92 + jitterZ;

      // Realistic adult height & build variation (~1.58–1.86 u)
      const h = 0.88 + hash01(i, 3) * 0.2;
      const widthScale = 0.88 + hash01(i, 4) * 0.24;
      const phase = (i * 1.6180339) % (Math.PI * 2);
      const archetype = i % 5;

      // Demographics & wardrobe traits (deterministic per member)
      const wearsSkirt = hash01(i, 11) < (isHistorical ? 0.46 : 0.34);
      const hasLongHair = wearsSkirt ? hash01(i, 12) < 0.78 : hash01(i, 12) < 0.16;
      const hasBeard = !wearsSkirt && hash01(i, 13) < (isHistorical ? 0.42 : 0.22);
      const hatRoll = hash01(i, 14);
      const hatChance = isHistorical ? 0.48 : 0.26;
      const hasHat = hatRoll < hatChance;
      // 0 = headscarf/wimple or beanie, 1 = beret/cap, 2 = wide-brim hat/fedora
      const hatKind = Math.floor(hash01(i, 15) * 3);

      const outfitColor = colors[i % colors.length]!;
      const skirtColor = hash01(i, 16) < 0.55 ? shadeHex(outfitColor, -18) : TROUSERS[i % TROUSERS.length]!;
      const skinColor = SKINS[Math.floor(hash01(i, 6) * SKINS.length)]!;
      const hairColor = HAIRS[Math.floor(hash01(i, 7) * HAIRS.length)]!;
      const trouserColor = TROUSERS[Math.floor(hash01(i, 8) * TROUSERS.length)]!;
      const collarColor = COLLAR_COLORS[i % COLLAR_COLORS.length]!;
      const beltColor = BELT_COLORS[i % BELT_COLORS.length]!;
      const hatColor = hatPalette[Math.floor(hash01(i, 17) * hatPalette.length)]!;

      // Behavior & motion blend
      const [baseLift, cheerK] = crowdMotion(i, tSec, cheerS);
      const isDancing = behavior === "dance";
      const isCheering = behavior === "cheer" || behavior === "protest";
      const isMarching = behavior === "march";
      const energy = isCheering ? 1 : cheerK;

      // Dance groove vs cheer bounce vs watch/march
      const dancePhase = tSec * Math.PI * 1.45 + phase;
      const danceSway = isDancing ? Math.sin(dancePhase) : 0;
      const dancePlie = isDancing ? Math.pow(Math.cos(dancePhase), 2) : 0;

      const hipShiftX = isDancing ? danceSway * 0.11 : 0;
      const x = baseX + hipShiftX;
      const lift = isDancing
        ? -0.042 * dancePlie + 0.012
        : isMarching
          ? Math.abs(Math.sin(tSec * 5.2 + phase * 0.25)) * 0.045
          : baseLift + (isCheering ? Math.pow(Math.sin(tSec * 2.7 + phase), 2) * 0.07 : 0);

      const swayZ = isDancing
        ? -danceSway * 0.095
        : Math.sin(tSec * 1.55 + phase) * (0.028 + energy * 0.045);

      const baseYaw = (hash01(i, 5) - 0.5) * 0.44 + Math.sin(tSec * 0.85 + phase) * 0.1;
      const cosB = Math.cos(baseYaw);
      const sinB = Math.sin(baseYaw);

      // 1. Grounded contact shadow disc
      m.compose(pos.set(x, 0.015, z), q.identity(), s.set(widthScale, 1, 0.84));
      shadowRef.current?.setMatrixAt(i, m);

      // 2. Grounded legs / flared skirt + shoes
      const hipY = 0.74 * h + lift * 0.7;
      qYaw.setFromAxisAngle(upAxis, baseYaw);

      if (wearsSkirt) {
        qTilt.setFromAxisAngle(zAxis, swayZ * 0.55);
        q.copy(qYaw).multiply(qTilt);
        m.compose(pos.set(x, 0.43 * h + lift * 0.35, z), q, s.set(widthScale, h, 0.88));
        skirtRef.current?.setMatrixAt(i, m);
        skirtRef.current?.setColorAt(i, c.set(skirtColor));
      } else {
        m.compose(pos.set(x, -10, z), q.identity(), zeroScale);
        skirtRef.current?.setMatrixAt(i, m);
      }

      for (const side of [-1, 1] as const) {
        const idx2 = i * 2 + (side > 0 ? 1 : 0);
        const legOffX = side * 0.11 * widthScale;
        const lx = x + legOffX * cosB;
        const lz = z - legOffX * sinB;

        const stride = isMarching
          ? Math.sin(tSec * 5.2 + phase * 0.25) * 0.26 * side
          : isDancing
            ? Math.max(0, side * danceSway) * 0.22 * side
            : 0;

        if (wearsSkirt) {
          m.compose(pos.set(lx, -10, lz), q.identity(), zeroScale);
          legRef.current?.setMatrixAt(idx2, m);
        } else {
          const legRotZ = side * 0.045 - swayZ * 0.35;
          qTilt.setFromAxisAngle(zAxis, legRotZ);
          qArm.setFromAxisAngle(xAxis, stride);
          q.copy(qYaw).multiply(qTilt).multiply(qArm);
          m.compose(pos.set(lx, 0.39 * h + lift * 0.3, lz), q, s.set(1, h, 1));
          legRef.current?.setMatrixAt(idx2, m);
          legRef.current?.setColorAt(idx2, c.set(trouserColor));
        }

        // Grounded shoe peeking below trousers or skirt hem
        const footLift = isDancing ? Math.max(0, side * danceSway) * 0.035 : isMarching ? Math.max(0, stride) * 0.08 : 0;
        m.compose(pos.set(lx + sinB * 0.045, 0.044 + footLift, lz + cosB * 0.045), qYaw, s.set(1, 1, 1));
        shoeRef.current?.setMatrixAt(idx2, m);
        shoeRef.current?.setColorAt(idx2, c.set("#1F1B1A"));
      }

      // 3. Sculpted tapered torso + waist belt + collar/scarf
      const torsoY = hipY + 0.29 * h;
      qTilt.setFromAxisAngle(zAxis, swayZ);
      q.copy(qYaw).multiply(qTilt);

      m.compose(pos.set(x, torsoY, z), q, s.set(widthScale, h, 0.84));
      torsoRef.current?.setMatrixAt(i, m);
      torsoRef.current?.setColorAt(i, c.set(outfitColor));

      m.compose(pos.set(x + Math.sin(swayZ) * 0.02, hipY + 0.04 * h, z), q, s.set(widthScale * 1.03, h, 0.87));
      beltRef.current?.setMatrixAt(i, m);
      beltRef.current?.setColorAt(i, c.set(beltColor));

      const shoulderY = hipY + 0.56 * h;
      m.compose(pos.set(x - Math.sin(swayZ) * 0.16 * h, shoulderY - 0.015 * h, z), q, s.set(widthScale, 1, 0.92));
      collarRef.current?.setMatrixAt(i, m);
      collarRef.current?.setColorAt(i, c.set(collarColor));

      // 4. Neck, oval head, layered hair, beard, era headwear & expressive face
      const headX = x - Math.sin(swayZ) * 0.28 * h;
      const headY = shoulderY + 0.21 * h;

      m.compose(pos.set(x - Math.sin(swayZ) * 0.18 * h, shoulderY + 0.045 * h, z), q, s.set(1, h, 1));
      neckRef.current?.setMatrixAt(i, m);
      neckRef.current?.setColorAt(i, c.set(skinColor));

      const headYaw = baseYaw + Math.sin(tSec * 1.15 + phase * 1.7) * 0.14;
      const headTiltZ = isDancing ? danceSway * 0.065 : -swayZ * 0.45;
      qYaw.setFromAxisAngle(upAxis, headYaw);
      qTilt.setFromAxisAngle(zAxis, headTiltZ);
      q.copy(qYaw).multiply(qTilt);

      const cosH = Math.cos(headYaw);
      const sinH = Math.sin(headYaw);

      m.compose(pos.set(headX, headY, z), q, s.set(0.92, 1.04, 0.94));
      headRef.current?.setMatrixAt(i, m);
      headRef.current?.setColorAt(i, c.set(skinColor));

      // Hair crown cap
      const hairScaleY = 0.96 + hash01(i, 9) * 0.22;
      const hairScaleX = 0.96 + hash01(i, 10) * 0.14;
      m.compose(pos.set(headX - sinH * 0.014, headY + 0.026, z - cosH * 0.014), q, s.set(hairScaleX, hairScaleY, 1.03));
      hairRef.current?.setMatrixAt(i, m);
      hairRef.current?.setColorAt(i, c.set(hairColor));

      // Optional long back-hair drape
      if (hasLongHair) {
        m.compose(pos.set(headX - sinH * 0.09, headY - 0.12, z - cosH * 0.09), q, s.set(1.18, 1.05, 0.72));
        longHairRef.current?.setMatrixAt(i, m);
        longHairRef.current?.setColorAt(i, c.set(hairColor));
      } else {
        m.compose(pos.set(headX, -10, z), q.identity(), zeroScale);
        longHairRef.current?.setMatrixAt(i, m);
      }

      // Optional beard on male crowd members
      if (hasBeard) {
        m.compose(pos.set(headX + sinH * 0.045, headY - 0.04, z + cosH * 0.045), q, s.set(0.95, 1.05, 0.92));
        beardRef.current?.setMatrixAt(i, m);
        beardRef.current?.setColorAt(i, c.set(hairColor));
      } else {
        m.compose(pos.set(headX, -10, z), q.identity(), zeroScale);
        beardRef.current?.setMatrixAt(i, m);
      }

      // Era-accurate headwear (headscarf/cap/beret/wide-brim hat)
      if (hasHat) {
        if (hatKind === 0) {
          // Headscarf / wimple (historical) or snug beanie (modern)
          m.compose(pos.set(headX - sinH * 0.02, headY + 0.075, z - cosH * 0.02), q, s.set(1.06, 0.95, 1.08));
          hatCrownRef.current?.setMatrixAt(i, m);
          hatCrownRef.current?.setColorAt(i, c.set(hatColor));
          m.compose(pos.set(headX, -10, z), q.identity(), zeroScale);
          hatBrimRef.current?.setMatrixAt(i, m);
        } else if (hatKind === 1) {
          // Soft beret / newsboy cap
          m.compose(pos.set(headX, headY + 0.135, z), q, s.set(1.18, 0.62, 1.12));
          hatCrownRef.current?.setMatrixAt(i, m);
          hatCrownRef.current?.setColorAt(i, c.set(hatColor));
          m.compose(pos.set(headX + sinH * 0.05, headY + 0.105, z + cosH * 0.05), q, s.set(0.75, 0.85, 0.78));
          hatBrimRef.current?.setMatrixAt(i, m);
          hatBrimRef.current?.setColorAt(i, c.set(shadeHex(hatColor, -18)));
        } else {
          // Wide-brim straw/felt hat or fedora
          m.compose(pos.set(headX, headY + 0.165, z), q, s.set(0.95, 1.05, 0.95));
          hatCrownRef.current?.setMatrixAt(i, m);
          hatCrownRef.current?.setColorAt(i, c.set(hatColor));
          m.compose(pos.set(headX, headY + 0.105, z), q, s.set(1.06, 1.0, 1.06));
          hatBrimRef.current?.setMatrixAt(i, m);
          hatBrimRef.current?.setColorAt(i, c.set(shadeHex(hatColor, -14)));
        }
      } else {
        m.compose(pos.set(headX, -10, z), q.identity(), zeroScale);
        hatCrownRef.current?.setMatrixAt(i, m);
        hatBrimRef.current?.setMatrixAt(i, m);
      }

      // Expressive face: eyes, reacting brows, and animated mouth
      const browLift = energy * 0.014 + (isDancing ? 0.006 : 0);
      for (const side of [-1, 1] as const) {
        const idx2 = i * 2 + (side > 0 ? 1 : 0);
        const exLocal = side * 0.058;
        const ezLocal = 0.164;
        const ex = headX + exLocal * cosH + ezLocal * sinH;
        const ez = z - exLocal * sinH + ezLocal * cosH;

        m.compose(pos.set(ex, headY + 0.015, ez), q, s.set(1, 1, 1));
        eyeRef.current?.setMatrixAt(idx2, m);

        m.compose(pos.set(ex, headY + 0.055 + browLift, ez + cosH * 0.004), q, s.set(1, 1, 1));
        browRef.current?.setMatrixAt(idx2, m);
        browRef.current?.setColorAt(idx2, c.set(hairColor));
      }

      const mouthOpen = energy > 0.25 ? 0.8 + Math.abs(Math.sin(tSec * 5.5 + phase)) * 0.7 : isDancing ? 0.65 : 0.38;
      const mx = headX + 0.162 * sinH;
      const mz = z + 0.162 * cosH;
      m.compose(pos.set(mx, headY - 0.056, mz), q, s.set(1.15, mouthOpen, 0.6));
      mouthRef.current?.setMatrixAt(i, m);

      // 5. Two-joint articulated arms (upper arm + forearm + skin hand) with diverse realistic actions
      const upperLen = 0.27 * h;
      const foreLen = 0.25 * h;
      qYaw.setFromAxisAngle(upAxis, baseYaw);

      for (const side of [-1, 1] as const) {
        const idx2 = i * 2 + (side > 0 ? 1 : 0);

        // Compute upper-arm Z angle (0 = down, +side*pi = straight up), elbow bend Z, and forward pitch X
        let upperZ = side * 0.14;
        let elbowZ = -side * 0.18;
        let fwdX = 0.08;

        if (isDancing) {
          // Graceful opposing phase-lagged dance arms with bent elbows
          const armWave = Math.sin(dancePhase - 0.45);
          const liftAmt = side < 0 ? Math.max(0, armWave) : Math.max(0, -armWave);
          const lowAmt = side < 0 ? Math.max(0, -armWave) : Math.max(0, armWave);
          upperZ = side * (0.48 + liftAmt * 0.78 - lowAmt * 0.18);
          elbowZ = side * (0.58 + Math.sin(dancePhase - 1.0) * 0.26);
          fwdX = 0.28 + liftAmt * 0.18;
        } else if (energy > 0.05) {
          if (archetype === 1) {
            // Rhythmic clapping in front of chest!
            const clap = Math.abs(Math.sin(tSec * 5.6 + phase));
            upperZ = side * (0.38 + (1 - energy) * -0.2);
            elbowZ = -side * (1.15 - clap * 0.42) * energy;
            fwdX = 0.68 * energy;
          } else if (archetype === 2 || behavior === "protest") {
            // Single-arm fist pump (right arm pumping high, left on hip)
            const pump = Math.sin(tSec * 5.2 + phase) * 0.22;
            if (side > 0) {
              upperZ = side * (2.35 + pump) * energy + side * 0.15 * (1 - energy);
              elbowZ = -side * 0.35 * energy;
              fwdX = 0.25 * energy;
            } else {
              upperZ = side * 0.52;
              elbowZ = -side * 1.15;
              fwdX = 0.08;
            }
          } else if (archetype === 4) {
            // Pointing excitedly toward center action + other arm gesturing
            if (side > 0) {
              upperZ = side * (1.28 + Math.sin(tSec * 3.5 + phase) * 0.12) * energy;
              elbowZ = -side * 0.12;
              fwdX = 0.65 * energy;
            } else {
              upperZ = side * (0.55 + Math.sin(tSec * 3.2 + phase) * 0.18);
              elbowZ = -side * 0.65;
              fwdX = 0.22;
            }
          } else {
            // Enthusiastic double-arm wave with soft bent elbows
            const wave = Math.sin(tSec * 4.5 + phase + (side > 0 ? 0 : 1.05)) * 0.26;
            upperZ = side * (0.16 + energy * (2.22 + wave));
            elbowZ = -side * (0.28 + Math.cos(tSec * 4.5 + phase) * 0.18) * energy;
            fwdX = 0.22 * energy;
          }
        } else if (isMarching) {
          const swing = Math.sin(tSec * 5.2 + phase * 0.25) * 0.45 * side;
          upperZ = side * 0.12;
          elbowZ = -side * 0.22;
          fwdX = 0.15 + swing;
        } else {
          // Realistic idle spectator stances (no robotic identical hanging arms!)
          const idleBreath = Math.sin(tSec * 1.85 + phase) * 0.05;
          if (archetype === 1) {
            // Hands on hips
            upperZ = side * (0.54 + idleBreath);
            elbowZ = -side * 1.18;
            fwdX = 0.06;
          } else if (archetype === 2) {
            // Folded/crossed arms in front
            upperZ = side * 0.24;
            elbowZ = -side * 1.32;
            fwdX = 0.34;
          } else if (archetype === 3 && side > 0) {
            // Curious onlooker pointing slightly forward
            upperZ = side * (0.82 + idleBreath * 1.4);
            elbowZ = -side * 0.28;
            fwdX = 0.48;
          } else if (archetype === 4 && side > 0) {
            // Hand raised near chin thinking/watching
            upperZ = side * 0.32;
            elbowZ = -side * 1.95;
            fwdX = 0.42;
          } else {
            // Relaxed natural standing arms
            upperZ = side * (0.16 + idleBreath);
            elbowZ = -side * 0.2;
            fwdX = 0.08 + idleBreath;
          }
        }

        // Shoulder world position
        const shLocalX = side * (0.215 * widthScale);
        const shX = x - Math.sin(swayZ) * 0.22 * h + shLocalX * cosB;
        const shY = shoulderY - 0.03 * h;
        const shZ = z - shLocalX * sinB;

        // Upper arm vector (starts pointing down [0, -1, 0], rotated by upperZ around Z and fwdX around X)
        const uLocalX = Math.sin(upperZ);
        const uLocalY = -Math.cos(upperZ) * Math.cos(fwdX);
        const uLocalZ = Math.cos(upperZ) * Math.sin(fwdX);

        const uWorldX = uLocalX * cosB + uLocalZ * sinB;
        const uWorldY = uLocalY;
        const uWorldZ = -uLocalX * sinB + uLocalZ * cosB;

        const elbowX = shX + uWorldX * upperLen;
        const elbowY = shY + uWorldY * upperLen;
        const elbowZPos = shZ + uWorldZ * upperLen;

        qTilt.setFromAxisAngle(zAxis, upperZ);
        qArm.setFromAxisAngle(xAxis, -fwdX);
        q.copy(qYaw).multiply(qArm).multiply(qTilt);
        m.compose(
          pos.set((shX + elbowX) * 0.5, (shY + elbowY) * 0.5, (shZ + elbowZPos) * 0.5),
          q,
          s.set(1, h, 1),
        );
        upperArmRef.current?.setMatrixAt(idx2, m);
        upperArmRef.current?.setColorAt(idx2, c.set(outfitColor));

        // Forearm vector (adds elbowZ bend + slightly more forward reach)
        const fAngleZ = upperZ + elbowZ;
        const fAngleX = fwdX + 0.18;
        const fLocalX = Math.sin(fAngleZ);
        const fLocalY = -Math.cos(fAngleZ) * Math.cos(fAngleX);
        const fLocalZ = Math.cos(fAngleZ) * Math.sin(fAngleX);

        const fWorldX = fLocalX * cosB + fLocalZ * sinB;
        const fWorldY = fLocalY;
        const fWorldZ = -fLocalX * sinB + fLocalZ * cosB;

        const wristX = elbowX + fWorldX * foreLen;
        const wristY = elbowY + fWorldY * foreLen;
        const wristZ = elbowZPos + fWorldZ * foreLen;

        qTilt.setFromAxisAngle(zAxis, fAngleZ);
        qArm.setFromAxisAngle(xAxis, -fAngleX);
        q.copy(qYaw).multiply(qArm).multiply(qTilt);
        m.compose(
          pos.set((elbowX + wristX) * 0.5, (elbowY + wristY) * 0.5, (elbowZPos + wristZ) * 0.5),
          q,
          s.set(1, h, 1),
        );
        forearmRef.current?.setMatrixAt(idx2, m);
        forearmRef.current?.setColorAt(idx2, c.set(shadeHex(outfitColor, 10)));

        // Skin-toned hand at wrist tip
        m.compose(pos.set(wristX, wristY, wristZ), q, s.set(1, 1, 1));
        handRef.current?.setMatrixAt(idx2, m);
        handRef.current?.setColorAt(idx2, c.set(skinColor));
      }
    }

    for (const ref of [
      shadowRef,
      legRef,
      skirtRef,
      shoeRef,
      torsoRef,
      beltRef,
      collarRef,
      neckRef,
      headRef,
      hairRef,
      longHairRef,
      beardRef,
      hatCrownRef,
      hatBrimRef,
      eyeRef,
      browRef,
      mouthRef,
      upperArmRef,
      forearmRef,
      handRef,
    ]) {
      if (!ref.current) continue;
      ref.current.instanceMatrix.needsUpdate = true;
      if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group
      position={[spec.pos[0], 0, spec.pos[1]]}
      rotation={[0, spec.rotY ?? 0, 0]}
      scale={[CROWD_CHARACTER_SCALE, CROWD_CHARACTER_SCALE, CROWD_CHARACTER_SCALE]}
    >
      <instancedMesh ref={shadowRef} args={[SHADOW_GEO, undefined, n]}>
        <meshBasicMaterial color="#0F172A" transparent opacity={0.16} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={legRef} args={[LEG_GEO, undefined, n * 2]} castShadow receiveShadow>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
      <instancedMesh ref={skirtRef} args={[SKIRT_GEO, undefined, n]} castShadow receiveShadow>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
      <instancedMesh ref={shoeRef} args={[SHOE_GEO, undefined, n * 2]} receiveShadow>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
      <instancedMesh ref={torsoRef} args={[TORSO_GEO, undefined, n]} castShadow receiveShadow>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
      <instancedMesh ref={beltRef} args={[BELT_GEO, undefined, n]}>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
      <instancedMesh ref={collarRef} args={[COLLAR_GEO, undefined, n]}>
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
      <instancedMesh ref={longHairRef} args={[LONG_HAIR_GEO, undefined, n]} castShadow>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
      <instancedMesh ref={beardRef} args={[BEARD_GEO, undefined, n]}>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
      <instancedMesh ref={hatCrownRef} args={[HAT_CROWN_GEO, undefined, n]} castShadow>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
      <instancedMesh ref={hatBrimRef} args={[HAT_BRIM_GEO, undefined, n]} castShadow>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
      <instancedMesh ref={eyeRef} args={[EYE_GEO, undefined, n * 2]}>
        <meshBasicMaterial color="#1D1D1F" />
      </instancedMesh>
      <instancedMesh ref={browRef} args={[BROW_GEO, undefined, n * 2]}>
        <meshBasicMaterial />
      </instancedMesh>
      <instancedMesh ref={mouthRef} args={[MOUTH_GEO, undefined, n]}>
        <meshBasicMaterial color="#5B2A29" />
      </instancedMesh>
      <instancedMesh ref={upperArmRef} args={[UPPER_ARM_GEO, undefined, n * 2]} castShadow>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
      <instancedMesh ref={forearmRef} args={[FOREARM_GEO, undefined, n * 2]} castShadow>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
      <instancedMesh ref={handRef} args={[HAND_GEO, undefined, n * 2]}>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
    </group>
  );
};

/** Background crowds (stadium, rally, market, audience) as illustrated cel-shaded instanced figures. */
export const Crowd3D: React.FC<{
  crowds: CrowdSpec[];
  frame: number;
  durationFrames: number;
  fps: number;
  era?: SceneEra;
}> = ({ crowds, frame, durationFrames, fps, era }) => (
  <>
    {crowds.map((c, i) => (
      <CrowdBlock
        key={i}
        spec={c}
        tSec={frame / Math.max(1, fps)}
        era={era}
        {...(c.cheerAtPct !== undefined ? { cheerS: (c.cheerAtPct * Math.max(1, durationFrames - 1)) / Math.max(1, fps) } : {})}
      />
    ))}
  </>
);
