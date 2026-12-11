import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { toonGradient } from "./toon";

export type GrainStyle = "wheat" | "rye" | "rice" | "ergot-rye";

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

function hash01(i: number, salt: number): number {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

let cachedCurvedStemGeo: THREE.TubeGeometry | null = null;
let cachedLeafBladeGeo: THREE.ExtrudeGeometry | null = null;

function getCurvedStemGeo(): THREE.TubeGeometry {
  if (cachedCurvedStemGeo) return cachedCurvedStemGeo;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.5, 0),
    new THREE.Vector3(0.015, -0.15, 0.01),
    new THREE.Vector3(0.035, 0.18, 0.02),
    new THREE.Vector3(0.08, 0.48, 0.03),
  ]);
  cachedCurvedStemGeo = new THREE.TubeGeometry(curve, 14, 0.022, 8, false);
  return cachedCurvedStemGeo;
}

function getLeafBladeGeo(): THREE.ExtrudeGeometry {
  if (cachedLeafBladeGeo) return cachedLeafBladeGeo;
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.18, 0.22, 0.36, 0.06);
  s.quadraticCurveTo(0.18, 0.14, 0, -0.04);
  s.closePath();
  cachedLeafBladeGeo = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: false, curveSegments: 10 });
  cachedLeafBladeGeo.translate(0, 0, -0.007);
  return cachedLeafBladeGeo;
}

/**
 * Macro-ready botanical 3D grain stalk (wheat, rye, rice, or ergot-infected rye) normalized to
 * a 1-unit height centered at y = 0 (scaled by `size`). Features a gracefully arching straw stem,
 * culm nodes, narrow arching leaf blades, 14 braided overlapping teardrop spikelets, delicate
 * upward-fanning golden awns, and optional dark purple-black ergot sclerotia spurs.
 */
export const GrainStalk3D: React.FC<{
  size?: [number, number, number];
  color?: string;
  grainStyle?: GrainStyle;
}> = ({ size = [0.42, 1.55, 0.42], color = "#D6B254", grainStyle = "wheat" }) => {
  const stemGeo = useMemo(() => getCurvedStemGeo(), []);
  const leafGeo = useMemo(() => getLeafBladeGeo(), []);
  const grad = useMemo(() => toonGradient(3), []);

  const isErgot = grainStyle === "ergot-rye";
  const isRice = grainStyle === "rice";
  const stemColor = useMemo(() => shadeHex(color, -18), [color]);
  const kernelLight = useMemo(() => shadeHex(color, 18), [color]);
  const leafColor = isRice ? "#7C9A48" : "#9BA055";
  const awnColor = useMemo(() => shadeHex(color, 26), [color]);

  // 14 alternating spiral spikelets forming a braided herringbone grain ear
  const spikelets = useMemo(() => {
    const arr: Array<{ y: number; side: number; rotY: number; ergot: boolean }> = [];
    for (let i = 0; i < 14; i++) {
      const t = i / 13;
      const y = 0.08 + t * 0.38;
      const side = i % 2 === 0 ? 1 : -1;
      const rotY = (i * 0.55) % (Math.PI * 2);
      const ergot = isErgot && (i === 3 || i === 6 || i === 9 || i === 11);
      arr.push({ y, side, rotY, ergot });
    }
    return arr;
  }, [isErgot]);

  // Keep proportions botanical even if a caller passes narrow width/depth
  const scaleX = Math.max(size[0], size[1] * 0.24);
  const scaleZ = Math.max(size[2], size[1] * 0.24);

  return (
    <group scale={[scaleX, size[1], scaleZ]} rotation={[0, 0, isRice ? -0.18 : -0.06]}>
      {/* Gracefully arching straw culm (stem) */}
      <mesh geometry={stemGeo} castShadow receiveShadow>
        <meshToonMaterial gradientMap={grad} color={stemColor} />
      </mesh>
      {/* Subtle stem culm nodes */}
      {[-0.22, 0.02].map((ny, i) => (
        <mesh key={i} position={[0.02 + i * 0.012, ny, 0.012]}>
          <cylinderGeometry args={[0.032, 0.032, 0.028, 8]} />
          <meshToonMaterial gradientMap={grad} color={shadeHex(stemColor, -18)} />
        </mesh>
      ))}
      {/* Two narrow arching leaf blades */}
      <mesh geometry={leafGeo} position={[0.015, -0.24, 0.01]} rotation={[0.1, 0.4, 0.22]} scale={[1.15, 0.9, 1]} castShadow>
        <meshToonMaterial gradientMap={grad} color={leafColor} />
      </mesh>
      <mesh geometry={leafGeo} position={[0.03, -0.05, 0.015]} rotation={[-0.1, Math.PI + 0.5, 0.18]} scale={[0.95, 0.78, 1]} castShadow>
        <meshToonMaterial gradientMap={grad} color={leafColor} />
      </mesh>

      {/* Braided spikelet head (ear of grain) */}
      <group position={[0.055, 0, 0.022]}>
        {spikelets.map((sp, i) => {
          const xOff = sp.side * (sp.ergot ? 0.088 : 0.048);
          const tiltZ = -sp.side * (sp.ergot ? 0.68 : 0.44);
          return (
            <group key={i} position={[xOff, sp.y, Math.sin(sp.rotY) * 0.03]} rotation={[0, sp.rotY * 0.35, tiltZ]}>
              {sp.ergot ? (
                /* Curved dark purple-black ergot sclerotium spur protruding from the rye ear */
                <group>
                  <mesh castShadow>
                    <capsuleGeometry args={[0.028, 0.115, 4, 8]} />
                    <meshToonMaterial gradientMap={grad} color="#3A1D38" />
                  </mesh>
                  <mesh position={[0, 0.04, 0.018]} scale={[0.5, 0.7, 0.5]}>
                    <sphereGeometry args={[0.024, 6, 6]} />
                    <meshBasicMaterial color="#6D3B68" transparent opacity={0.55} />
                  </mesh>
                </group>
              ) : (
                /* Plump golden teardrop kernel + fine upward-sweeping awn whisker */
                <group>
                  <mesh castShadow scale={[0.85, 1.35, 0.78]}>
                    <sphereGeometry args={[isRice ? 0.032 : 0.042, 8, 6]} />
                    <meshToonMaterial gradientMap={grad} color={i % 2 === 0 ? color : kernelLight} />
                  </mesh>
                  {/* Delicate golden awn bristle fanning upward */}
                  <mesh position={[sp.side * 0.014, 0.125, 0]} rotation={[0, 0, -sp.side * 0.12]}>
                    <cylinderGeometry args={[0.003, 0.006, 0.21, 5]} />
                    <meshBasicMaterial color={awnColor} />
                  </mesh>
                </group>
              )}
            </group>
          );
        })}
        {/* Crown tip kernel + top awns */}
        <mesh position={[0.01, 0.48, 0]} scale={[0.75, 1.3, 0.75]} castShadow>
          <sphereGeometry args={[0.038, 8, 6]} />
          <meshToonMaterial gradientMap={grad} color={kernelLight} />
        </mesh>
        {[-0.18, 0, 0.18].map((ang, i) => (
          <mesh key={`ta-${i}`} position={[0.01 + ang * 0.12, 0.58, 0]} rotation={[0, 0, -ang]}>
            <cylinderGeometry args={[0.003, 0.006, 0.2, 5]} />
            <meshBasicMaterial color={awnColor} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

// Shared lightweight instanced geometries for lush swaying grain fields
const PATCH_STEM_GEO = new THREE.CylinderGeometry(0.016, 0.024, 0.78, 6);
const PATCH_LEAF_GEO = new THREE.ConeGeometry(0.045, 0.44, 5);
const PATCH_EAR_GEO = new THREE.CapsuleGeometry(0.048, 0.28, 4, 8);
const PATCH_AWN_GEO = new THREE.ConeGeometry(0.038, 0.22, 5);
const PATCH_ERGOT_GEO = new THREE.CapsuleGeometry(0.022, 0.08, 3, 6);

/**
 * Lush swaying 3D grain field patch (wheat, rye, rice, or ergot-rye) rendered via InstancedMesh
 * for CPU-friendly rendering. Replaces flat traffic-cone spikes with organic layered stalks,
 * arching leaves, golden braided ears, and delicate wind-sway.
 */
export const GrainPatch3D: React.FC<{
  size?: [number, number, number];
  color?: string;
  grainStyle?: GrainStyle;
  frame?: number;
}> = ({ size = [4.2, 1.25, 2.2], color = "#D2AE50", grainStyle = "wheat", frame = 0 }) => {
  const [w, h, d] = size;
  const count = Math.max(18, Math.min(64, Math.round(w * d * 5.2)));
  const isErgot = grainStyle === "ergot-rye";
  const isRice = grainStyle === "rice";

  const stemRef = useRef<THREE.InstancedMesh>(null);
  const leafRef = useRef<THREE.InstancedMesh>(null);
  const earRef = useRef<THREE.InstancedMesh>(null);
  const awnRef = useRef<THREE.InstancedMesh>(null);
  const ergotRef = useRef<THREE.InstancedMesh>(null);
  const grad = useMemo(() => toonGradient(3), []);

  const stemCol = useMemo(() => shadeHex(color, -22), [color]);
  const leafCol = isRice ? "#789844" : "#9BA055";
  const earLight = useMemo(() => shadeHex(color, 18), [color]);
  const awnCol = useMemo(() => shadeHex(color, 28), [color]);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const qYaw = new THREE.Quaternion();
    const qLean = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const pos = new THREE.Vector3();
    const zero = new THREE.Vector3(0, 0, 0);
    const c = new THREE.Color();
    const up = new THREE.Vector3(0, 1, 0);
    const zAxis = new THREE.Vector3(0, 0, 1);

    const tSec = frame / 30;
    for (let i = 0; i < count; i++) {
      const gx = (hash01(i, 1) - 0.5) * w;
      const gz = (hash01(i, 2) - 0.5) * d;
      const sh = (0.76 + hash01(i, 3) * 0.42) * h;
      const yaw = hash01(i, 4) * Math.PI * 2;
      const baseLean = (hash01(i, 5) - 0.5) * 0.24 + (isRice ? 0.14 : 0);
      const wind = Math.sin(tSec * 2.1 + gx * 0.7 + gz * 0.5) * 0.085;
      const lean = baseLean + wind;

      qYaw.setFromAxisAngle(up, yaw);
      qLean.setFromAxisAngle(zAxis, lean);
      q.copy(qYaw).multiply(qLean);

      const tipShiftX = -Math.sin(lean) * Math.cos(yaw) * (sh * 0.52);
      const tipShiftZ = Math.sin(lean) * Math.sin(yaw) * (sh * 0.52);

      // 1. Straw stem
      m.compose(pos.set(gx + tipShiftX * 0.45, sh * 0.36, gz + tipShiftZ * 0.45), q, s.set(1, sh, 1));
      stemRef.current?.setMatrixAt(i, m);
      stemRef.current?.setColorAt(i, c.set(i % 2 === 0 ? stemCol : shadeHex(stemCol, 10)));

      // 2. Arching leaf blade
      qLean.setFromAxisAngle(zAxis, lean + 0.65);
      q.copy(qYaw).multiply(qLean);
      m.compose(pos.set(gx + tipShiftX * 0.25, sh * 0.34, gz + tipShiftZ * 0.25), q, s.set(1, sh * 0.85, 0.45));
      leafRef.current?.setMatrixAt(i, m);
      leafRef.current?.setColorAt(i, c.set(leafCol));

      // 3. Plump braided golden grain ear at top of stalk
      qLean.setFromAxisAngle(zAxis, lean * 1.35);
      q.copy(qYaw).multiply(qLean);
      const earY = sh * 0.78;
      m.compose(pos.set(gx + tipShiftX, earY, gz + tipShiftZ), q, s.set(1, Math.max(0.75, sh * 0.8), 1));
      earRef.current?.setMatrixAt(i, m);
      earRef.current?.setColorAt(i, c.set(i % 3 === 0 ? earLight : color));

      // 4. Delicate golden awn tuft crowning each ear
      m.compose(pos.set(gx + tipShiftX * 1.18, earY + sh * 0.19, gz + tipShiftZ * 1.18), q, s.set(1, 1, 1));
      awnRef.current?.setMatrixAt(i, m);
      awnRef.current?.setColorAt(i, c.set(awnCol));

      // 5. Optional dark purple ergot spur on infected fields
      if (isErgot && hash01(i, 9) < 0.35) {
        qLean.setFromAxisAngle(zAxis, lean + 0.75);
        q.copy(qYaw).multiply(qLean);
        m.compose(pos.set(gx + tipShiftX + 0.04, earY + 0.02, gz + tipShiftZ), q, s.set(1, 1, 1));
        ergotRef.current?.setMatrixAt(i, m);
      } else {
        m.compose(pos.set(gx, -10, gz), q.identity(), zero);
        ergotRef.current?.setMatrixAt(i, m);
      }
    }

    for (const ref of [stemRef, leafRef, earRef, awnRef, ergotRef]) {
      if (!ref.current) continue;
      ref.current.instanceMatrix.needsUpdate = true;
      if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group>
      <instancedMesh ref={stemRef} args={[PATCH_STEM_GEO, undefined, count]} castShadow>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
      <instancedMesh ref={leafRef} args={[PATCH_LEAF_GEO, undefined, count]}>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
      <instancedMesh ref={earRef} args={[PATCH_EAR_GEO, undefined, count]} castShadow receiveShadow>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
      <instancedMesh ref={awnRef} args={[PATCH_AWN_GEO, undefined, count]}>
        <meshToonMaterial gradientMap={grad} />
      </instancedMesh>
      <instancedMesh ref={ergotRef} args={[PATCH_ERGOT_GEO, undefined, count]}>
        <meshToonMaterial gradientMap={grad} color="#3A1D38" />
      </instancedMesh>
    </group>
  );
};
