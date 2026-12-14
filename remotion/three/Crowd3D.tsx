import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { CrowdSpec, SceneEra } from "../../src/script/scriptJson.js";
import {
  CROWD_CHARACTER_SCALE,
  crowdMemberTraits,
  crowdMotion,
  evaluateCrowdMember,
  shadeHex,
  type Vec3,
} from "../lib/crowd3d";
import { useRenderStyle } from "./RenderStyleContext";
import { toonGradient } from "./toon";

export { CROWD_CHARACTER_SCALE, crowdMotion };

// --- Sculpted, low-poly procedural instanced geometries (CPU-friendly, zero external assets) ---

function makeLathe(points: Array<[number, number]>, segments = 12): THREE.LatheGeometry {
  return new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );
}

// Anatomical tapered torso: waist -> ribcage -> broad chest -> sloped shoulders
const TORSO_GEO = makeLathe(
  [
    [0.165, -0.29],
    [0.188, -0.22],
    [0.178, -0.08],
    [0.215, 0.08],
    [0.225, 0.21],
    [0.185, 0.28],
    [0.09, 0.3],
  ],
  12,
);

// Layered outerwear shell (jackets, vests, cloaks)
const OUTERWEAR_GEO = makeLathe(
  [
    [0.195, -0.32],
    [0.212, -0.18],
    [0.205, -0.02],
    [0.236, 0.14],
    [0.24, 0.23],
    [0.195, 0.285],
    [0.105, 0.305],
  ],
  12,
);

// Front apron / shawl / lapel panel
const PANEL_GEO = new THREE.BoxGeometry(0.16, 0.36, 0.035);
const TIE_GEO = new THREE.ConeGeometry(0.032, 0.22, 4);
TIE_GEO.rotateX(Math.PI);

// Draped flared skirt / robe
const SKIRT_GEO = makeLathe(
  [
    [0.315, -0.34],
    [0.285, -0.16],
    [0.235, 0.06],
    [0.198, 0.22],
    [0.182, 0.33],
  ],
  14,
);

const BELT_GEO = new THREE.CylinderGeometry(0.196, 0.202, 0.075, 12);
const COLLAR_GEO = new THREE.TorusGeometry(0.118, 0.032, 6, 12);
COLLAR_GEO.rotateX(Math.PI / 2);

// Two-segment articulated leg parts (unit-normalized height ~1.0 so we scale Y to exact joint distance)
const THIGH_GEO = new THREE.CapsuleGeometry(0.078, 0.84, 3, 8);
const CALF_GEO = new THREE.CapsuleGeometry(0.062, 0.86, 3, 8);

// Rounded shoe (capsule toe + heel, lying along +Z)
const SHOE_GEO = new THREE.CapsuleGeometry(0.048, 0.13, 3, 8);
SHOE_GEO.rotateX(Math.PI / 2);

const NECK_GEO = new THREE.CylinderGeometry(0.06, 0.072, 0.12, 8);

// Sculpted oval head with jaw/chin taper and fuller cranium
const HEAD_GEO = makeLathe(
  [
    [0.001, -0.185],
    [0.088, -0.165],
    [0.135, -0.11],
    [0.162, -0.02],
    [0.172, 0.06],
    [0.158, 0.135],
    [0.105, 0.178],
    [0.001, 0.192],
  ],
  14,
);

const NOSE_GEO = new THREE.ConeGeometry(0.022, 0.056, 6);
NOSE_GEO.rotateX(Math.PI * 0.42);
const EAR_GEO = new THREE.SphereGeometry(0.032, 8, 6);

// Hair & facial hair parts
const HAIR_CAP_GEO = new THREE.SphereGeometry(0.186, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6);
const HAIR_CURLY_GEO = new THREE.DodecahedronGeometry(0.198, 1);
const HAIR_BANGS_GEO = new THREE.CapsuleGeometry(0.036, 0.13, 3, 8);
HAIR_BANGS_GEO.rotateZ(Math.PI / 2);
const HAIR_BACK_GEO = new THREE.CapsuleGeometry(0.13, 0.28, 3, 8);
const HAIR_PONY_GEO = new THREE.CapsuleGeometry(0.055, 0.18, 3, 8);
const MUSTACHE_GEO = new THREE.CapsuleGeometry(0.013, 0.052, 3, 6);
MUSTACHE_GEO.rotateZ(Math.PI / 2);
const BEARD_GEO = new THREE.SphereGeometry(0.142, 10, 8, 0, Math.PI * 2, Math.PI * 0.46, Math.PI * 0.54);

// Headwear parts (crown, full brim, forward baseball-cap visor)
const HAT_CROWN_GEO = new THREE.CylinderGeometry(0.165, 0.196, 0.145, 12);
const HAT_BRIM_GEO = new THREE.CylinderGeometry(0.305, 0.315, 0.028, 14);
const CAP_VISOR_GEO = new THREE.CylinderGeometry(0.17, 0.18, 0.02, 10, 1, false, -Math.PI * 0.42, Math.PI * 0.84);

// Expressive facial features
const EYE_SCLERA_GEO = new THREE.SphereGeometry(0.024, 8, 6);
const EYE_IRIS_GEO = new THREE.SphereGeometry(0.015, 8, 6);
const BROW_GEO = new THREE.CapsuleGeometry(0.0085, 0.036, 3, 6);
BROW_GEO.rotateZ(Math.PI / 2);
const MOUTH_GEO = new THREE.CapsuleGeometry(0.014, 0.032, 3, 6);
MOUTH_GEO.rotateZ(Math.PI / 2);
const GLASSES_LENS_GEO = new THREE.TorusGeometry(0.033, 0.005, 6, 12);

// Two-segment articulated arms (unit-normalized height ~1.0)
const UPPER_ARM_GEO = new THREE.CapsuleGeometry(0.055, 0.86, 3, 8);
const FOREARM_GEO = new THREE.CapsuleGeometry(0.047, 0.86, 3, 8);
const HAND_GEO = new THREE.SphereGeometry(0.048, 8, 6);

// Handheld crowd props (pole/shaft + placard/flag/phone/umbrella/torch head)
const PROP_POLE_GEO = new THREE.CylinderGeometry(0.016, 0.018, 0.72, 6);
const PROP_HEAD_GEO = new THREE.BoxGeometry(0.42, 0.3, 0.028);
const UMBRELLA_CANOPY_GEO = new THREE.ConeGeometry(0.44, 0.18, 10);

const SHADOW_GEO = new THREE.CircleGeometry(0.34, 14);
SHADOW_GEO.rotateX(-Math.PI / 2);

const UP_AXIS = new THREE.Vector3(0, 1, 0);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);

type CrowdMatKind = "cloth" | "skin" | "hair" | "leather" | "sclera" | "iris" | "mouth" | "glasses" | "propHead";

const CrowdMaterial: React.FC<{
  kind: CrowdMatKind;
  shadingMode: "pbr" | "toon";
  grad: THREE.DataTexture;
}> = ({ kind, shadingMode, grad }) => {
  if (kind === "sclera") {
    return shadingMode === "pbr" ? (
      <meshStandardMaterial color="#F8FAFC" roughness={0.28} metalness={0} envMapIntensity={0.6} />
    ) : (
      <meshBasicMaterial color="#F8FAFC" />
    );
  }
  if (kind === "iris") {
    return shadingMode === "pbr" ? (
      <meshStandardMaterial color="#18181B" roughness={0.18} metalness={0.05} envMapIntensity={0.85} />
    ) : (
      <meshBasicMaterial color="#18181B" />
    );
  }
  if (kind === "mouth") {
    return shadingMode === "pbr" ? (
      <meshStandardMaterial color="#5E2B2A" roughness={0.72} metalness={0} />
    ) : (
      <meshBasicMaterial color="#5E2B2A" />
    );
  }
  if (kind === "glasses") {
    return shadingMode === "pbr" ? (
      <meshStandardMaterial color="#1E293B" roughness={0.32} metalness={0.55} envMapIntensity={0.9} />
    ) : (
      <meshBasicMaterial color="#1E293B" />
    );
  }

  // Colored InstancedMesh materials MUST keep base color="#FFFFFF" so instanceColor is not darkened
  if (shadingMode === "toon") {
    return <meshToonMaterial color="#FFFFFF" gradientMap={grad} />;
  }

  if (kind === "cloth") {
    return (
      <meshPhysicalMaterial
        color="#FFFFFF"
        roughness={0.9}
        metalness={0}
        sheen={0.42}
        sheenRoughness={0.78}
        sheenColor="#F8FAFC"
        envMapIntensity={0.48}
      />
    );
  }
  if (kind === "skin") {
    return <meshStandardMaterial color="#FFFFFF" roughness={0.68} metalness={0} envMapIntensity={0.55} />;
  }
  if (kind === "hair") {
    return <meshStandardMaterial color="#FFFFFF" roughness={0.52} metalness={0.05} envMapIntensity={0.65} />;
  }
  if (kind === "propHead") {
    return <meshStandardMaterial color="#FFFFFF" roughness={0.55} metalness={0.08} envMapIntensity={0.75} />;
  }
  // leather / shoes / belts / poles
  return <meshStandardMaterial color="#FFFFFF" roughness={0.46} metalness={0.08} envMapIntensity={0.75} />;
};

/** Helper to orient a unit-Y bone mesh cleanly from `a` to `b` with zero joint gap. */
function composeBone(
  a: Vec3,
  b: Vec3,
  radiusScale: number,
  outMatrix: THREE.Matrix4,
  tmpDir: THREE.Vector3,
  tmpPos: THREE.Vector3,
  tmpQuat: THREE.Quaternion,
  tmpScale: THREE.Vector3,
): void {
  tmpDir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = tmpDir.length();
  if (len < 1e-4) {
    outMatrix.compose(tmpPos.set(a[0], -10, a[2]), tmpQuat.identity(), tmpScale.set(0, 0, 0));
    return;
  }
  tmpDir.divideScalar(len);
  tmpQuat.setFromUnitVectors(UP_AXIS, tmpDir);
  tmpPos.set((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5);
  outMatrix.compose(tmpPos, tmpQuat, tmpScale.set(radiusScale, len, radiusScale));
}

/**
 * Realistic instanced 3D background crowd with sculpted anatomy, PBR/toon shading,
 * era-accurate layered clothing, varied hair & headwear, expressive blinking faces,
 * 2-segment knee-and-elbow limbs, focal lookAt tracking, and optional handheld props.
 */
const CrowdBlock: React.FC<{ spec: CrowdSpec; tSec: number; cheerS?: number; era?: SceneEra }> = ({
  spec,
  tSec,
  cheerS,
  era,
}) => {
  const { shadingMode } = useRenderStyle();
  const rows = spec.rows ?? 3;
  const cols = spec.cols ?? 6;
  const n = rows * cols;
  const behavior = spec.behavior ?? "watch";

  const shadowRef = useRef<THREE.InstancedMesh>(null);
  const thighRef = useRef<THREE.InstancedMesh>(null);
  const calfRef = useRef<THREE.InstancedMesh>(null);
  const skirtRef = useRef<THREE.InstancedMesh>(null);
  const shoeRef = useRef<THREE.InstancedMesh>(null);
  const torsoRef = useRef<THREE.InstancedMesh>(null);
  const outerwearRef = useRef<THREE.InstancedMesh>(null);
  const panelRef = useRef<THREE.InstancedMesh>(null);
  const tieRef = useRef<THREE.InstancedMesh>(null);
  const beltRef = useRef<THREE.InstancedMesh>(null);
  const collarRef = useRef<THREE.InstancedMesh>(null);
  const neckRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);
  const noseRef = useRef<THREE.InstancedMesh>(null);
  const earRef = useRef<THREE.InstancedMesh>(null);
  const hairCapRef = useRef<THREE.InstancedMesh>(null);
  const hairCurlyRef = useRef<THREE.InstancedMesh>(null);
  const hairBangsRef = useRef<THREE.InstancedMesh>(null);
  const hairBackRef = useRef<THREE.InstancedMesh>(null);
  const hairPonyRef = useRef<THREE.InstancedMesh>(null);
  const mustacheRef = useRef<THREE.InstancedMesh>(null);
  const beardRef = useRef<THREE.InstancedMesh>(null);
  const hatCrownRef = useRef<THREE.InstancedMesh>(null);
  const hatBrimRef = useRef<THREE.InstancedMesh>(null);
  const capVisorRef = useRef<THREE.InstancedMesh>(null);
  const scleraRef = useRef<THREE.InstancedMesh>(null);
  const irisRef = useRef<THREE.InstancedMesh>(null);
  const browRef = useRef<THREE.InstancedMesh>(null);
  const mouthRef = useRef<THREE.InstancedMesh>(null);
  const glassesRef = useRef<THREE.InstancedMesh>(null);
  const upperArmRef = useRef<THREE.InstancedMesh>(null);
  const forearmClothRef = useRef<THREE.InstancedMesh>(null);
  const forearmSkinRef = useRef<THREE.InstancedMesh>(null);
  const handRef = useRef<THREE.InstancedMesh>(null);
  const propPoleRef = useRef<THREE.InstancedMesh>(null);
  const propHeadRef = useRef<THREE.InstancedMesh>(null);
  const umbrellaRef = useRef<THREE.InstancedMesh>(null);

  const grad = useMemo(() => toonGradient(3), []);

  const traitsList = useMemo(
    () =>
      Array.from({ length: n }, (_, i) =>
        crowdMemberTraits(i, {
          ...(spec.colors ? { colors: spec.colors } : {}),
          ...(era ? { era } : {}),
          behavior,
          ...(spec.props ? { props: spec.props } : {}),
        }),
      ),
    [n, spec.colors, era, behavior, spec.props],
  );

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const qYaw = new THREE.Quaternion();
    const qPitch = new THREE.Quaternion();
    const qTilt = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const pos = new THREE.Vector3();
    const dir = new THREE.Vector3();
    const zeroScale = new THREE.Vector3(0, 0, 0);
    const c = new THREE.Color();

    const hide = (mesh: THREE.InstancedMesh | null, idx: number) => {
      if (!mesh) return;
      m.compose(pos.set(0, -10, 0), q.identity(), zeroScale);
      mesh.setMatrixAt(idx, m);
    };

    for (let i = 0; i < n; i++) {
      const tr = traitsList[i]!;
      const pose = evaluateCrowdMember(i, spec, tr, tSec, cheerS);
      const h = tr.heightScale;
      const w = tr.widthScale;

      // 1. Grounded contact shadow disc
      m.compose(pos.set(pose.x, 0.015, pose.z), q.identity(), s.set(w * (pose.isSeated ? 1.1 : 1), 1, 0.86));
      shadowRef.current?.setMatrixAt(i, m);

      // 2. Two-segment articulated legs (thigh + calf) or draped skirt + rounded shoes
      qYaw.setFromAxisAngle(UP_AXIS, pose.hipYaw);
      if (tr.wearsSkirt && !pose.isSeated) {
        qTilt.setFromAxisAngle(Z_AXIS, pose.torsoSwayZ * 0.55);
        q.copy(qYaw).multiply(qTilt);
        m.compose(pos.set(pose.x, pose.hipY - 0.31 * h, pose.z), q, s.set(w, h, 0.9));
        skirtRef.current?.setMatrixAt(i, m);
        skirtRef.current?.setColorAt(i, c.set(tr.skirtColor));
      } else if (tr.wearsSkirt && pose.isSeated) {
        qPitch.setFromAxisAngle(X_AXIS, 0.55);
        q.copy(qYaw).multiply(qPitch);
        m.compose(pos.set(pose.x + Math.sin(pose.hipYaw) * 0.12, pose.hipY - 0.12 * h, pose.z + Math.cos(pose.hipYaw) * 0.12), q, s.set(w * 1.05, h * 0.72, 0.92));
        skirtRef.current?.setMatrixAt(i, m);
        skirtRef.current?.setColorAt(i, c.set(tr.skirtColor));
      } else {
        hide(skirtRef.current, i);
      }

      for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
        const idx2 = i * 2 + sideIdx;
        const leg = pose.legs[sideIdx]!;

        if (tr.wearsSkirt && !pose.isSeated) {
          hide(thighRef.current, idx2);
          hide(calfRef.current, idx2);
        } else {
          composeBone(leg.hip, leg.knee, w * 0.96, m, dir, pos, q, s);
          thighRef.current?.setMatrixAt(idx2, m);
          thighRef.current?.setColorAt(idx2, c.set(tr.wearsSkirt ? tr.skirtColor : tr.trouserColor));

          composeBone(leg.knee, leg.ankle, w * 0.92, m, dir, pos, q, s);
          calfRef.current?.setMatrixAt(idx2, m);
          calfRef.current?.setColorAt(idx2, c.set(tr.wearsSkirt ? tr.skinColor : shadeHex(tr.trouserColor, -8)));
        }

        // Rounded shoe with foot pitch
        qPitch.setFromAxisAngle(X_AXIS, leg.footPitch);
        q.copy(qYaw).multiply(qPitch);
        m.compose(pos.set(leg.shoePos[0], leg.shoePos[1], leg.shoePos[2]), q, s.set(1.05, 0.88, 1.05));
        shoeRef.current?.setMatrixAt(idx2, m);
        shoeRef.current?.setColorAt(idx2, c.set(tr.shoeColor));
      }

      // 3. Sculpted torso + outerwear / apron / tie / belt / collar
      qYaw.setFromAxisAngle(UP_AXIS, pose.shoulderYaw);
      qPitch.setFromAxisAngle(X_AXIS, pose.torsoLeanX);
      qTilt.setFromAxisAngle(Z_AXIS, pose.torsoSwayZ);
      q.copy(qYaw).multiply(qPitch).multiply(qTilt);

      const cosSh = Math.cos(pose.shoulderYaw);
      const sinSh = Math.sin(pose.shoulderYaw);

      m.compose(pos.set(pose.x, pose.torsoY, pose.z), q, s.set(w * pose.breathScale, h, 0.84 * pose.breathScale));
      torsoRef.current?.setMatrixAt(i, m);
      torsoRef.current?.setColorAt(i, c.set(tr.outfitColor));

      // Outerwear shell (jacket / vest / cloak / shawl)
      if (tr.outerwear === "jacket" || tr.outerwear === "vest" || tr.outerwear === "cloak") {
        const shellH = tr.outerwear === "vest" ? h * 0.86 : tr.outerwear === "cloak" ? h * 1.08 : h * 0.98;
        m.compose(
          pos.set(pose.x - sinSh * 0.012, pose.torsoY - (tr.outerwear === "cloak" ? 0.02 * h : 0), pose.z - cosSh * 0.012),
          q,
          s.set(w * 1.05 * pose.breathScale, shellH, 0.88 * pose.breathScale),
        );
        outerwearRef.current?.setMatrixAt(i, m);
        outerwearRef.current?.setColorAt(i, c.set(tr.outerwearColor));
      } else {
        hide(outerwearRef.current, i);
      }

      // Front panel (apron or draped shawl)
      if (tr.outerwear === "apron" || tr.outerwear === "shawl") {
        const panelY = tr.outerwear === "apron" ? pose.hipY + 0.08 * h : pose.shoulderY - 0.06 * h;
        const panelZ = 0.19 * pose.breathScale;
        m.compose(
          pos.set(pose.x + sinSh * panelZ, panelY, pose.z + cosSh * panelZ),
          q,
          s.set(tr.outerwear === "shawl" ? w * 2.1 : w * 1.15, tr.outerwear === "shawl" ? h * 0.55 : h * 1.05, 1),
        );
        panelRef.current?.setMatrixAt(i, m);
        panelRef.current?.setColorAt(i, c.set(tr.outerwearColor));
      } else {
        hide(panelRef.current, i);
      }

      // Necktie (vintage/modern)
      if (tr.collarStyle === "tie") {
        const tieZ = 0.195 * pose.breathScale;
        m.compose(pos.set(pose.x + sinSh * tieZ, pose.torsoY + 0.1 * h, pose.z + cosSh * tieZ), q, s.set(1, h, 0.6));
        tieRef.current?.setMatrixAt(i, m);
        tieRef.current?.setColorAt(i, c.set(shadeHex(tr.collarColor, -65)));
      } else {
        hide(tieRef.current, i);
      }

      // Waist belt
      m.compose(pos.set(pose.x + Math.sin(pose.torsoSwayZ) * 0.02, pose.hipY + 0.035 * h, pose.z), q, s.set(w * 1.03, h, 0.88));
      beltRef.current?.setMatrixAt(i, m);
      beltRef.current?.setColorAt(i, c.set(tr.beltColor));

      // Collar / scarf
      const collarScale = tr.collarStyle === "scarf" ? 1.22 : tr.collarStyle === "collared" ? 1.06 : 0.92;
      m.compose(
        pos.set(pose.x - Math.sin(pose.torsoSwayZ) * 0.16 * h, pose.shoulderY - 0.015 * h, pose.z),
        q,
        s.set(w * collarScale, tr.collarStyle === "scarf" ? 1.45 : 1, 0.94 * collarScale),
      );
      collarRef.current?.setMatrixAt(i, m);
      collarRef.current?.setColorAt(i, c.set(tr.collarColor));

      // 4. Neck, sculpted head, nose, ears, hair, facial hair, headwear, blinking eyes, brows, mouth, glasses
      m.compose(pos.set(pose.neckPos[0], pose.neckPos[1], pose.neckPos[2]), q, s.set(1, h, 1));
      neckRef.current?.setMatrixAt(i, m);
      neckRef.current?.setColorAt(i, c.set(tr.skinColor));

      qYaw.setFromAxisAngle(UP_AXIS, pose.headYaw);
      qPitch.setFromAxisAngle(X_AXIS, pose.headPitch);
      qTilt.setFromAxisAngle(Z_AXIS, pose.headTiltZ);
      q.copy(qYaw).multiply(qPitch).multiply(qTilt);

      const cosH = Math.cos(pose.headYaw);
      const sinH = Math.sin(pose.headYaw);
      const [hx, hy, hz] = pose.headPos;

      const headLocalToWorld = (lx: number, ly: number, lz: number): Vec3 => [
        hx + lx * cosH + lz * sinH,
        hy + ly,
        hz - lx * sinH + lz * cosH,
      ];

      m.compose(pos.set(hx, hy, hz), q, s.set(0.96, 1.02, 0.96));
      headRef.current?.setMatrixAt(i, m);
      headRef.current?.setColorAt(i, c.set(tr.skinColor));

      // Sculpted nose
      const [nx, ny, nz] = headLocalToWorld(0, -0.008, 0.168);
      m.compose(pos.set(nx, ny, nz), q, s.set(1, 1, 1));
      noseRef.current?.setMatrixAt(i, m);
      noseRef.current?.setColorAt(i, c.set(shadeHex(tr.skinColor, -8)));

      // Ears (left & right)
      for (const side of [-1, 1] as const) {
        const idx2 = i * 2 + (side > 0 ? 1 : 0);
        const [ex, ey, ez] = headLocalToWorld(side * 0.162, 0.004, -0.005);
        m.compose(pos.set(ex, ey, ez), q, s.set(0.55, 1.15, 0.78));
        earRef.current?.setMatrixAt(idx2, m);
        earRef.current?.setColorAt(idx2, c.set(shadeHex(tr.skinColor, -6)));
      }

      // Hair crown cap (hidden when bald)
      if (tr.hairStyle !== "bald") {
        const [hcx, hcy, hcz] = headLocalToWorld(0, 0.025, -0.012);
        const capW = tr.hairStyle === "bob" ? 1.08 : 1.0;
        const capH = tr.hairStyle === "curly" ? 1.12 : 1.02;
        m.compose(pos.set(hcx, hcy, hcz), q, s.set(capW, capH, 1.02));
        hairCapRef.current?.setMatrixAt(i, m);
        hairCapRef.current?.setColorAt(i, c.set(tr.hairColor));
      } else {
        hide(hairCapRef.current, i);
      }

      // Curly / wavy hair volume
      if (tr.hasCurlyVolume && tr.hatKind === "none") {
        const [vx, vy, vz] = headLocalToWorld(0, 0.055, -0.025);
        m.compose(pos.set(vx, vy, vz), q, s.set(1.06, 0.94, 1.02));
        hairCurlyRef.current?.setMatrixAt(i, m);
        hairCurlyRef.current?.setColorAt(i, c.set(tr.hairColor));
      } else {
        hide(hairCurlyRef.current, i);
      }

      // Bangs / fringe
      if (tr.hasBangs) {
        const [bx, by, bz] = headLocalToWorld(0, 0.095, 0.125);
        m.compose(pos.set(bx, by, bz), q, s.set(1.05, 0.9, 0.72));
        hairBangsRef.current?.setMatrixAt(i, m);
        hairBangsRef.current?.setColorAt(i, c.set(tr.hairColor));
      } else {
        hide(hairBangsRef.current, i);
      }

      // Long / bob back drape
      if (tr.hasLongBack) {
        const [lx, ly, lz] = headLocalToWorld(0, tr.hairStyle === "bob" ? -0.06 : -0.125, -0.092);
        m.compose(pos.set(lx, ly, lz), q, s.set(1.18, tr.hairStyle === "bob" ? 0.68 : 1.08, 0.72));
        hairBackRef.current?.setMatrixAt(i, m);
        hairBackRef.current?.setColorAt(i, c.set(tr.hairColor));
      } else {
        hide(hairBackRef.current, i);
      }

      // Ponytail or bun
      if (tr.hasPonytail || tr.hasBun) {
        const [px, py, pz] = headLocalToWorld(0, tr.hasBun ? 0.115 : -0.02, tr.hasBun ? -0.145 : -0.175);
        m.compose(pos.set(px, py, pz), q, s.set(tr.hasBun ? 1.35 : 0.95, tr.hasBun ? 0.52 : 1.05, tr.hasBun ? 1.35 : 0.95));
        hairPonyRef.current?.setMatrixAt(i, m);
        hairPonyRef.current?.setColorAt(i, c.set(tr.hairColor));
      } else {
        hide(hairPonyRef.current, i);
      }

      // Mustache & beard
      if (tr.hasMustache) {
        const [mx, my, mz] = headLocalToWorld(0, -0.042, 0.156);
        m.compose(pos.set(mx, my, mz), q, s.set(1.05, 0.9, 0.75));
        mustacheRef.current?.setMatrixAt(i, m);
        mustacheRef.current?.setColorAt(i, c.set(tr.hairColor));
      } else {
        hide(mustacheRef.current, i);
      }

      if (tr.hasBeard) {
        const [bx, by, bz] = headLocalToWorld(0, -0.042, 0.042);
        m.compose(pos.set(bx, by, bz), q, s.set(0.94, 1.04, 0.92));
        beardRef.current?.setMatrixAt(i, m);
        beardRef.current?.setColorAt(i, c.set(tr.hairColor));
      } else {
        hide(beardRef.current, i);
      }

      // Era-matched headwear (headscarf, hood, beret, wide-brim, fedora, baseball cap)
      if (tr.hatKind !== "none") {
        if (tr.hatKind === "headscarf" || tr.hatKind === "hood") {
          const [cx, cy, cz] = headLocalToWorld(0, 0.068, -0.024);
          m.compose(pos.set(cx, cy, cz), q, s.set(1.08, tr.hatKind === "hood" ? 1.15 : 0.96, 1.1));
          hatCrownRef.current?.setMatrixAt(i, m);
          hatCrownRef.current?.setColorAt(i, c.set(tr.hatColor));
          hide(hatBrimRef.current, i);
          hide(capVisorRef.current, i);
        } else if (tr.hatKind === "beret") {
          const [cx, cy, cz] = headLocalToWorld(0.012, 0.132, -0.01);
          m.compose(pos.set(cx, cy, cz), q, s.set(1.2, 0.58, 1.14));
          hatCrownRef.current?.setMatrixAt(i, m);
          hatCrownRef.current?.setColorAt(i, c.set(tr.hatColor));
          hide(hatBrimRef.current, i);
          hide(capVisorRef.current, i);
        } else if (tr.hatKind === "cap") {
          const [cx, cy, cz] = headLocalToWorld(0, 0.11, -0.008);
          m.compose(pos.set(cx, cy, cz), q, s.set(0.98, 0.78, 1.0));
          hatCrownRef.current?.setMatrixAt(i, m);
          hatCrownRef.current?.setColorAt(i, c.set(tr.hatColor));
          hide(hatBrimRef.current, i);
          const [vx, vy, vz] = headLocalToWorld(0, 0.072, 0.092);
          m.compose(pos.set(vx, vy, vz), q, s.set(1.02, 1.0, 1.15));
          capVisorRef.current?.setMatrixAt(i, m);
          capVisorRef.current?.setColorAt(i, c.set(shadeHex(tr.hatColor, -22)));
        } else {
          // wide-brim or fedora
          const isFedora = tr.hatKind === "fedora";
          const [cx, cy, cz] = headLocalToWorld(0, 0.158, 0);
          m.compose(pos.set(cx, cy, cz), q, s.set(isFedora ? 0.9 : 0.96, isFedora ? 0.92 : 1.02, isFedora ? 0.94 : 0.96));
          hatCrownRef.current?.setMatrixAt(i, m);
          hatCrownRef.current?.setColorAt(i, c.set(tr.hatColor));
          const [bx, by, bz] = headLocalToWorld(0, 0.102, 0);
          m.compose(pos.set(bx, by, bz), q, s.set(isFedora ? 0.88 : 1.08, 1.0, isFedora ? 0.92 : 1.08));
          hatBrimRef.current?.setMatrixAt(i, m);
          hatBrimRef.current?.setColorAt(i, c.set(shadeHex(tr.hatColor, -16)));
          hide(capVisorRef.current, i);
        }
      } else {
        hide(hatCrownRef.current, i);
        hide(hatBrimRef.current, i);
        hide(capVisorRef.current, i);
      }

      // Expressive face: sclera + iris with blinking, angled brows, mouth, optional glasses
      const eyeOpenY = Math.max(0.08, 1 - pose.face.blink * 0.92);
      for (const side of [-1, 1] as const) {
        const idx2 = i * 2 + (side > 0 ? 1 : 0);
        const [sx, sy, sz] = headLocalToWorld(side * 0.056, 0.018, 0.154);
        m.compose(pos.set(sx, sy, sz), q, s.set(1.05, eyeOpenY, 0.55));
        scleraRef.current?.setMatrixAt(idx2, m);

        const [ix, iy, iz] = headLocalToWorld(side * 0.056, 0.018, 0.167);
        m.compose(pos.set(ix, iy, iz), q, s.set(0.95, eyeOpenY, 0.65));
        irisRef.current?.setMatrixAt(idx2, m);

        const [bx, by, bz] = headLocalToWorld(side * 0.056, 0.056 + pose.face.browLift, 0.158);
        qTilt.setFromAxisAngle(Z_AXIS, side * pose.face.browTilt);
        const qBrow = q.clone().multiply(qTilt);
        m.compose(pos.set(bx, by, bz), qBrow, s.set(1, 1, 0.9));
        browRef.current?.setMatrixAt(idx2, m);
        browRef.current?.setColorAt(idx2, c.set(tr.hairColor));

        if (tr.hasGlasses) {
          const [gx, gy, gz] = headLocalToWorld(side * 0.056, 0.018, 0.174);
          m.compose(pos.set(gx, gy, gz), q, s.set(1, 0.88, 1));
          glassesRef.current?.setMatrixAt(idx2, m);
        } else {
          hide(glassesRef.current, idx2);
        }
      }

      const [mox, moy, moz] = headLocalToWorld(0, -0.068, 0.154);
      m.compose(pos.set(mox, moy, moz), q, s.set(pose.face.mouthWidth, pose.face.mouthOpen, 0.6));
      mouthRef.current?.setMatrixAt(i, m);

      // 5. Two-segment articulated arms (upper arm + clothed/skin forearm + hand)
      const sleeveColor = tr.outerwear === "jacket" || tr.outerwear === "cloak" ? tr.outerwearColor : tr.outfitColor;
      const exposesForearm = tr.sleeveStyle === "short" || tr.sleeveStyle === "rolled";

      for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
        const idx2 = i * 2 + sideIdx;
        const arm = pose.arms[sideIdx]!;

        composeBone(arm.shoulder, arm.elbow, w * 0.92, m, dir, pos, q, s);
        upperArmRef.current?.setMatrixAt(idx2, m);
        upperArmRef.current?.setColorAt(idx2, c.set(sleeveColor));

        if (exposesForearm) {
          hide(forearmClothRef.current, idx2);
          composeBone(arm.elbow, arm.wrist, w * 0.88, m, dir, pos, q, s);
          forearmSkinRef.current?.setMatrixAt(idx2, m);
          forearmSkinRef.current?.setColorAt(idx2, c.set(tr.skinColor));
        } else {
          hide(forearmSkinRef.current, idx2);
          composeBone(arm.elbow, arm.wrist, w * 0.9, m, dir, pos, q, s);
          forearmClothRef.current?.setMatrixAt(idx2, m);
          forearmClothRef.current?.setColorAt(idx2, c.set(shadeHex(sleeveColor, 10)));
        }

        m.compose(pos.set(arm.wrist[0], arm.wrist[1], arm.wrist[2]), q, s.set(0.95, 1.05, 0.88));
        handRef.current?.setMatrixAt(idx2, m);
        handRef.current?.setColorAt(idx2, c.set(tr.skinColor));
      }

      // 6. Optional handheld crowd prop attached cleanly to right wrist
      if (tr.heldProp !== "none") {
        const rw = pose.arms[1].wrist;
        qYaw.setFromAxisAngle(UP_AXIS, pose.shoulderYaw);
        if (tr.heldProp === "phone") {
          hide(propPoleRef.current, i);
          hide(umbrellaRef.current, i);
          qPitch.setFromAxisAngle(X_AXIS, -0.22);
          q.copy(qYaw).multiply(qPitch);
          m.compose(pos.set(rw[0], rw[1] + 0.06, rw[2]), q, s.set(0.22, 0.44, 0.65));
          propHeadRef.current?.setMatrixAt(i, m);
          propHeadRef.current?.setColorAt(i, c.set("#93C5FD"));
        } else if (tr.heldProp === "umbrella") {
          m.compose(pos.set(rw[0], rw[1] + 0.34, rw[2]), qYaw, s.set(0.8, 1.05, 0.8));
          propPoleRef.current?.setMatrixAt(i, m);
          propPoleRef.current?.setColorAt(i, c.set("#334155"));
          m.compose(pos.set(rw[0], rw[1] + 0.72, rw[2]), qYaw, s.set(1.0, 1.0, 1.0));
          umbrellaRef.current?.setMatrixAt(i, m);
          umbrellaRef.current?.setColorAt(i, c.set(tr.propColor));
          hide(propHeadRef.current, i);
        } else if (tr.heldProp === "torch") {
          m.compose(pos.set(rw[0], rw[1] + 0.22, rw[2]), qYaw, s.set(1.15, 0.68, 1.15));
          propPoleRef.current?.setMatrixAt(i, m);
          propPoleRef.current?.setColorAt(i, c.set("#5C3A21"));
          const flicker = 0.9 + Math.sin(tSec * 14 + tr.phase) * 0.14;
          m.compose(pos.set(rw[0], rw[1] + 0.48, rw[2]), qYaw, s.set(0.26 * flicker, 0.48 * flicker, 3.5 * flicker));
          propHeadRef.current?.setMatrixAt(i, m);
          propHeadRef.current?.setColorAt(i, c.set("#FF9F1C"));
          hide(umbrellaRef.current, i);
        } else {
          // sign or flag
          const isFlag = tr.heldProp === "flag";
          m.compose(pos.set(rw[0], rw[1] + 0.34, rw[2]), qYaw, s.set(1, 1.05, 1));
          propPoleRef.current?.setMatrixAt(i, m);
          propPoleRef.current?.setColorAt(i, c.set("#785A3A"));
          const flutter = isFlag ? Math.sin(tSec * 6.5 + tr.phase) * 0.18 : 0;
          qTilt.setFromAxisAngle(UP_AXIS, pose.shoulderYaw + flutter);
          const offX = isFlag ? Math.cos(pose.shoulderYaw) * 0.2 : 0;
          const offZ = isFlag ? -Math.sin(pose.shoulderYaw) * 0.2 : 0;
          m.compose(
            pos.set(rw[0] + offX, rw[1] + (isFlag ? 0.56 : 0.62), rw[2] + offZ),
            qTilt,
            s.set(isFlag ? 1.0 : 1.18, isFlag ? 0.85 : 0.95, 1),
          );
          propHeadRef.current?.setMatrixAt(i, m);
          propHeadRef.current?.setColorAt(i, c.set(isFlag ? tr.propColor : "#F1ECE1"));
          hide(umbrellaRef.current, i);
        }
      } else {
        hide(propPoleRef.current, i);
        hide(propHeadRef.current, i);
        hide(umbrellaRef.current, i);
      }
    }

    for (const ref of [
      shadowRef,
      thighRef,
      calfRef,
      skirtRef,
      shoeRef,
      torsoRef,
      outerwearRef,
      panelRef,
      tieRef,
      beltRef,
      collarRef,
      neckRef,
      headRef,
      noseRef,
      earRef,
      hairCapRef,
      hairCurlyRef,
      hairBangsRef,
      hairBackRef,
      hairPonyRef,
      mustacheRef,
      beardRef,
      hatCrownRef,
      hatBrimRef,
      capVisorRef,
      scleraRef,
      irisRef,
      browRef,
      mouthRef,
      glassesRef,
      upperArmRef,
      forearmClothRef,
      forearmSkinRef,
      handRef,
      propPoleRef,
      propHeadRef,
      umbrellaRef,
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
        <meshBasicMaterial color="#0F172A" transparent opacity={0.18} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={thighRef} args={[THIGH_GEO, undefined, n * 2]} castShadow receiveShadow>
        <CrowdMaterial kind="cloth" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={calfRef} args={[CALF_GEO, undefined, n * 2]} castShadow receiveShadow>
        <CrowdMaterial kind="cloth" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={skirtRef} args={[SKIRT_GEO, undefined, n]} castShadow receiveShadow>
        <CrowdMaterial kind="cloth" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={shoeRef} args={[SHOE_GEO, undefined, n * 2]} receiveShadow>
        <CrowdMaterial kind="leather" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={torsoRef} args={[TORSO_GEO, undefined, n]} castShadow receiveShadow>
        <CrowdMaterial kind="cloth" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={outerwearRef} args={[OUTERWEAR_GEO, undefined, n]} castShadow receiveShadow>
        <CrowdMaterial kind="cloth" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={panelRef} args={[PANEL_GEO, undefined, n]} receiveShadow>
        <CrowdMaterial kind="cloth" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={tieRef} args={[TIE_GEO, undefined, n]}>
        <CrowdMaterial kind="cloth" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={beltRef} args={[BELT_GEO, undefined, n]}>
        <CrowdMaterial kind="leather" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={collarRef} args={[COLLAR_GEO, undefined, n]}>
        <CrowdMaterial kind="cloth" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={neckRef} args={[NECK_GEO, undefined, n]}>
        <CrowdMaterial kind="skin" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={headRef} args={[HEAD_GEO, undefined, n]} castShadow>
        <CrowdMaterial kind="skin" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={noseRef} args={[NOSE_GEO, undefined, n]}>
        <CrowdMaterial kind="skin" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={earRef} args={[EAR_GEO, undefined, n * 2]}>
        <CrowdMaterial kind="skin" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={hairCapRef} args={[HAIR_CAP_GEO, undefined, n]} castShadow>
        <CrowdMaterial kind="hair" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={hairCurlyRef} args={[HAIR_CURLY_GEO, undefined, n]} castShadow>
        <CrowdMaterial kind="hair" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={hairBangsRef} args={[HAIR_BANGS_GEO, undefined, n]}>
        <CrowdMaterial kind="hair" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={hairBackRef} args={[HAIR_BACK_GEO, undefined, n]} castShadow>
        <CrowdMaterial kind="hair" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={hairPonyRef} args={[HAIR_PONY_GEO, undefined, n]} castShadow>
        <CrowdMaterial kind="hair" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={mustacheRef} args={[MUSTACHE_GEO, undefined, n]}>
        <CrowdMaterial kind="hair" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={beardRef} args={[BEARD_GEO, undefined, n]}>
        <CrowdMaterial kind="hair" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={hatCrownRef} args={[HAT_CROWN_GEO, undefined, n]} castShadow>
        <CrowdMaterial kind="cloth" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={hatBrimRef} args={[HAT_BRIM_GEO, undefined, n]} castShadow>
        <CrowdMaterial kind="cloth" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={capVisorRef} args={[CAP_VISOR_GEO, undefined, n]}>
        <CrowdMaterial kind="cloth" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={scleraRef} args={[EYE_SCLERA_GEO, undefined, n * 2]}>
        <CrowdMaterial kind="sclera" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={irisRef} args={[EYE_IRIS_GEO, undefined, n * 2]}>
        <CrowdMaterial kind="iris" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={browRef} args={[BROW_GEO, undefined, n * 2]}>
        <CrowdMaterial kind="hair" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={mouthRef} args={[MOUTH_GEO, undefined, n]}>
        <CrowdMaterial kind="mouth" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={glassesRef} args={[GLASSES_LENS_GEO, undefined, n * 2]}>
        <CrowdMaterial kind="glasses" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={upperArmRef} args={[UPPER_ARM_GEO, undefined, n * 2]} castShadow>
        <CrowdMaterial kind="cloth" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={forearmClothRef} args={[FOREARM_GEO, undefined, n * 2]} castShadow>
        <CrowdMaterial kind="cloth" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={forearmSkinRef} args={[FOREARM_GEO, undefined, n * 2]} castShadow>
        <CrowdMaterial kind="skin" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={handRef} args={[HAND_GEO, undefined, n * 2]}>
        <CrowdMaterial kind="skin" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={propPoleRef} args={[PROP_POLE_GEO, undefined, n]} castShadow>
        <CrowdMaterial kind="leather" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={propHeadRef} args={[PROP_HEAD_GEO, undefined, n]} castShadow>
        <CrowdMaterial kind="propHead" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
      <instancedMesh ref={umbrellaRef} args={[UMBRELLA_CANOPY_GEO, undefined, n]} castShadow>
        <CrowdMaterial kind="cloth" shadingMode={shadingMode} grad={grad} />
      </instancedMesh>
    </group>
  );
};

/** Background crowds (stadium, rally, market, audience) as realistic instanced 3D figures. */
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
        {...(era ? { era } : {})}
        {...(c.cheerAtPct !== undefined ? { cheerS: (c.cheerAtPct * Math.max(1, durationFrames - 1)) / Math.max(1, fps) } : {})}
      />
    ))}
  </>
);
