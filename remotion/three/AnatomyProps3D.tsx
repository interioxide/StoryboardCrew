import React from "react";
import * as THREE from "three";
import type { Prop3dSpec } from "../../src/script/scriptJson.js";
import { Inked } from "./Inked";
import { toonGradient } from "./toon";

let cachedBodyShellGeo: THREE.ExtrudeGeometry | null = null;
/**
 * Sculpted, anatomically proportioned single-piece 3D human body silhouette
 * (head, jaw, neck, trapezius, deltoids, arms, hands, ribcage, tapered waist,
 * hips, thighs, knees, calves, ankles, feet) — zero overlapping capsule seams.
 */
function getHumanSilhouetteGeo(): THREE.ExtrudeGeometry {
  if (cachedBodyShellGeo) return cachedBodyShellGeo;
  const s = new THREE.Shape();

  // Start at top crown of head (x = 0, y = 3.35) and trace RIGHT side (+X) down to right foot
  s.moveTo(0, 3.35);
  // Cranium -> temple -> cheekbone -> jaw -> neck
  s.bezierCurveTo(0.14, 3.35, 0.20, 3.24, 0.19, 3.12);
  s.bezierCurveTo(0.19, 3.01, 0.15, 2.92, 0.095, 2.86);
  // Neck -> trapezius -> shoulder deltoid
  s.bezierCurveTo(0.095, 2.78, 0.11, 2.71, 0.15, 2.67);
  s.bezierCurveTo(0.24, 2.63, 0.37, 2.60, 0.44, 2.52);
  // Outer upper arm -> elbow -> forearm -> wrist -> hand
  s.bezierCurveTo(0.49, 2.44, 0.51, 2.26, 0.54, 2.08);
  s.bezierCurveTo(0.57, 1.90, 0.61, 1.74, 0.63, 1.62);
  // Hand (rounded silhouette with subtle thumb curve)
  s.bezierCurveTo(0.66, 1.54, 0.65, 1.44, 0.60, 1.43);
  s.bezierCurveTo(0.55, 1.43, 0.52, 1.50, 0.52, 1.59);
  // Inner forearm -> inner upper arm -> armpit
  s.bezierCurveTo(0.49, 1.74, 0.45, 1.94, 0.41, 2.14);
  s.bezierCurveTo(0.39, 2.24, 0.37, 2.34, 0.35, 2.37);
  // Ribcage -> tapered waist -> hip/pelvis
  s.bezierCurveTo(0.34, 2.22, 0.28, 2.04, 0.27, 1.92);
  s.bezierCurveTo(0.27, 1.80, 0.34, 1.71, 0.35, 1.58);
  // Outer thigh -> knee -> calf -> ankle -> outer foot
  s.bezierCurveTo(0.36, 1.38, 0.31, 1.14, 0.26, 0.94);
  s.bezierCurveTo(0.28, 0.78, 0.28, 0.58, 0.23, 0.38);
  s.bezierCurveTo(0.20, 0.25, 0.19, 0.14, 0.22, 0.06);
  // Right foot sole
  s.bezierCurveTo(0.24, 0.02, 0.21, 0.0, 0.15, 0.0);
  s.lineTo(0.09, 0.0);
  // Inner right ankle -> calf -> knee -> inner thigh -> pelvis arch
  s.bezierCurveTo(0.075, 0.08, 0.09, 0.22, 0.105, 0.38);
  s.bezierCurveTo(0.115, 0.56, 0.11, 0.76, 0.09, 0.94);
  s.bezierCurveTo(0.085, 1.14, 0.075, 1.36, 0.045, 1.49);
  s.bezierCurveTo(0.025, 1.53, -0.025, 1.53, -0.045, 1.49);
  // Mirror LEFT side (-X) back up from pelvis arch to left foot -> left arm -> crown
  s.bezierCurveTo(-0.075, 1.36, -0.085, 1.14, -0.09, 0.94);
  s.bezierCurveTo(-0.11, 0.76, -0.115, 0.56, -0.105, 0.38);
  s.bezierCurveTo(-0.09, 0.22, -0.075, 0.08, -0.09, 0.0);
  s.lineTo(-0.15, 0.0);
  s.bezierCurveTo(-0.21, 0.0, -0.24, 0.02, -0.22, 0.06);
  s.bezierCurveTo(-0.19, 0.14, -0.20, 0.25, -0.23, 0.38);
  s.bezierCurveTo(-0.28, 0.58, -0.28, 0.78, -0.26, 0.94);
  s.bezierCurveTo(-0.31, 1.14, -0.36, 1.38, -0.35, 1.58);
  s.bezierCurveTo(-0.34, 1.71, -0.27, 1.80, -0.27, 1.92);
  s.bezierCurveTo(-0.28, 2.04, -0.34, 2.22, -0.35, 2.37);
  s.bezierCurveTo(-0.37, 2.34, -0.39, 2.24, -0.41, 2.14);
  s.bezierCurveTo(-0.45, 1.94, -0.49, 1.74, -0.52, 1.59);
  s.bezierCurveTo(-0.52, 1.50, -0.55, 1.43, -0.60, 1.43);
  s.bezierCurveTo(-0.65, 1.44, -0.66, 1.54, -0.63, 1.62);
  s.bezierCurveTo(-0.61, 1.74, -0.57, 1.90, -0.54, 2.08);
  s.bezierCurveTo(-0.51, 2.26, -0.49, 2.44, -0.44, 2.52);
  s.bezierCurveTo(-0.37, 2.60, -0.24, 2.63, -0.15, 2.67);
  s.bezierCurveTo(-0.11, 2.71, -0.095, 2.78, -0.095, 2.86);
  s.bezierCurveTo(-0.15, 2.92, -0.19, 3.01, -0.19, 3.12);
  s.bezierCurveTo(-0.20, 3.24, -0.14, 3.35, 0, 3.35);
  s.closePath();

  const depth = 0.14;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    curveSegments: 16,
    bevelEnabled: true,
    bevelThickness: 0.13,
    bevelSize: 0.045,
    bevelSegments: 5,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  cachedBodyShellGeo = geo;
  return geo;
}

let cachedAortaGeo: THREE.TubeGeometry | null = null;
function getAortaGeo(): THREE.TubeGeometry {
  if (cachedAortaGeo) return cachedAortaGeo;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.04, 0.25, 0.04),
    new THREE.Vector3(0.16, 0.68, 0.02),
    new THREE.Vector3(-0.08, 0.86, -0.02),
    new THREE.Vector3(-0.28, 0.64, -0.06),
    new THREE.Vector3(-0.26, 0.05, -0.1),
  ]);
  cachedAortaGeo = new THREE.TubeGeometry(curve, 22, 0.11, 10, false);
  return cachedAortaGeo;
}

let cachedColonGeo: THREE.TubeGeometry | null = null;
function getColonGeo(): THREE.TubeGeometry {
  if (cachedColonGeo) return cachedColonGeo;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.46, -0.68, 0.02),
    new THREE.Vector3(-0.48, -0.08, 0.04),
    new THREE.Vector3(-0.32, 0.1, 0.06),
    new THREE.Vector3(0.32, 0.08, 0.06),
    new THREE.Vector3(0.48, -0.1, 0.04),
    new THREE.Vector3(0.46, -0.64, 0.02),
    new THREE.Vector3(0.14, -0.78, 0.0),
    new THREE.Vector3(0.0, -0.96, -0.02),
  ]);
  cachedColonGeo = new THREE.TubeGeometry(curve, 30, 0.115, 10, false);
  return cachedColonGeo;
}

let cachedSmallIntestineGeo: THREE.TubeGeometry | null = null;
function getSmallIntestineGeo(): THREE.TubeGeometry {
  if (cachedSmallIntestineGeo) return cachedSmallIntestineGeo;
  const pts: THREE.Vector3[] = [];
  const rows = 5;
  for (let r = 0; r < rows; r++) {
    const y = -0.12 - r * 0.135;
    const dir = r % 2 === 0 ? 1 : -1;
    pts.push(new THREE.Vector3(-0.26 * dir, y, 0.08));
    pts.push(new THREE.Vector3(0, y - 0.03, 0.12));
    pts.push(new THREE.Vector3(0.26 * dir, y - 0.06, 0.08));
  }
  cachedSmallIntestineGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.068, 8, false);
  return cachedSmallIntestineGeo;
}

const HeartModel: React.FC<{ color?: string; tSec: number; seed: number; glow?: boolean }> = ({ color, tSec, seed, glow = false }) => {
  const heartCol = color ?? "#DC2626";
  // Realistic lub-dub double cardiac beat
  const phase = (tSec * 1.2 + seed) * Math.PI * 2;
  const beat = 1 + 0.065 * Math.pow(Math.max(0, Math.sin(phase)), 3) + 0.035 * Math.pow(Math.max(0, Math.sin(phase * 2 - 1.0)), 3);
  const emInt = glow ? 0.45 : 0.14;
  return (
    <group scale={[beat, beat, beat]}>
      <Inked thickness={0.028}>
        {/* Main muscular ventricular body (slightly tilted left apex) */}
        <mesh position={[0.04, -0.06, 0]} rotation={[0, 0, -0.26]} scale={[0.92, 1.15, 0.82]} castShadow>
          <sphereGeometry args={[0.52, 18, 14]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={heartCol} emissive={heartCol} emissiveIntensity={emInt} />
        </mesh>
        {/* Lower pointed apex */}
        <mesh position={[0.2, -0.5, 0.02]} rotation={[0, 0, -0.34]} castShadow>
          <coneGeometry args={[0.38, 0.56, 14]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={heartCol} emissive={heartCol} emissiveIntensity={emInt} />
        </mesh>
        {/* Right & Left Atria */}
        <mesh position={[-0.28, 0.24, 0.06]}>
          <sphereGeometry args={[0.26, 12, 10]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#B91C1C" emissive={heartCol} emissiveIntensity={emInt} />
        </mesh>
        <mesh position={[0.24, 0.28, -0.04]}>
          <sphereGeometry args={[0.24, 12, 10]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#EF4444" emissive={heartCol} emissiveIntensity={emInt} />
        </mesh>
        {/* Aortic Arch + 3 superior branches */}
        <mesh geometry={getAortaGeo()}>
          <meshToonMaterial gradientMap={toonGradient(3)} color="#EF4444" emissive="#EF4444" emissiveIntensity={emInt} />
        </mesh>
        {[-0.14, -0.02, 0.1].map((bx, i) => (
          <mesh key={i} position={[bx, 0.96, -0.01]} rotation={[0, 0, -bx * 0.6]}>
            <cylinderGeometry args={[0.036, 0.044, 0.22, 8]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#EF4444" />
          </mesh>
        ))}
        {/* Superior Vena Cava (blue deoxygenated blood) */}
        <mesh position={[-0.36, 0.58, -0.02]} rotation={[0, 0, 0.1]}>
          <cylinderGeometry args={[0.095, 0.11, 0.62, 10]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#2563EB" />
        </mesh>
        {/* Pulmonary artery curving forward */}
        <mesh position={[0.02, 0.44, 0.22]} rotation={[0.25, 0, 0.62]}>
          <cylinderGeometry args={[0.08, 0.095, 0.54, 10]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#3B82F6" />
        </mesh>
      </Inked>
    </group>
  );
};

const LungsModel: React.FC<{ color?: string; tSec: number; seed: number; glow?: boolean }> = ({ color, tSec, seed, glow = false }) => {
  const lungCol = color ?? "#FB7185";
  const breath = 1 + Math.sin(tSec * 1.45 + seed) * 0.065;
  const emInt = glow ? 0.42 : 0.1;
  return (
    <group>
      <Inked thickness={0.026}>
        {/* Trachea with cartilage rings */}
        <mesh position={[0, 0.62, 0]}>
          <cylinderGeometry args={[0.11, 0.12, 0.72, 12]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#FDE2E4" />
        </mesh>
        {[0.4, 0.54, 0.68, 0.82].map((ry, i) => (
          <mesh key={i} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.12, 0.024, 6, 14]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#FCA5A5" />
          </mesh>
        ))}
        {/* Primary bronchi */}
        <mesh position={[-0.22, 0.24, 0]} rotation={[0, 0, 0.65]}>
          <cylinderGeometry args={[0.075, 0.085, 0.42, 8]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#FDE2E4" />
        </mesh>
        <mesh position={[0.22, 0.24, 0]} rotation={[0, 0, -0.65]}>
          <cylinderGeometry args={[0.075, 0.085, 0.42, 8]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#FDE2E4" />
        </mesh>
        {/* Left & Right lung lobes (breathing scale) */}
        <group scale={[breath, 1 + (breath - 1) * 0.5, breath]}>
          {/* Right lung (viewer left) */}
          <mesh position={[-0.48, -0.06, 0]} rotation={[0, 0, 0.12]} scale={[0.78, 1.32, 0.72]} castShadow>
            <sphereGeometry args={[0.48, 16, 14]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={lungCol} emissive={lungCol} emissiveIntensity={emInt} />
          </mesh>
          <mesh position={[-0.56, -0.44, 0.02]} rotation={[0, 0, 0.08]} scale={[0.92, 0.58, 0.7]}>
            <sphereGeometry args={[0.42, 14, 12]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#F43F5E" emissive={lungCol} emissiveIntensity={emInt} />
          </mesh>
          {/* Left lung (viewer right, slightly narrower for cardiac notch) */}
          <mesh position={[0.48, -0.06, 0]} rotation={[0, 0, -0.12]} scale={[0.74, 1.3, 0.72]} castShadow>
            <sphereGeometry args={[0.47, 16, 14]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={lungCol} emissive={lungCol} emissiveIntensity={emInt} />
          </mesh>
          <mesh position={[0.56, -0.44, 0.02]} rotation={[0, 0, -0.08]} scale={[0.88, 0.56, 0.7]}>
            <sphereGeometry args={[0.4, 14, 12]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#F43F5E" emissive={lungCol} emissiveIntensity={emInt} />
          </mesh>
        </group>
      </Inked>
    </group>
  );
};

const BRAIN_SPARKS: Array<[number, number, number]> = [
  [-0.36, 0.28, 0.32],
  [0.34, 0.22, 0.34],
  [-0.18, 0.42, 0.12],
  [0.24, 0.36, -0.16],
  [0.02, 0.14, 0.48],
];

const BrainModel: React.FC<{ color?: string; tSec: number; seed: number; glow?: boolean }> = ({ color, tSec, seed, glow = false }) => {
  const brainCol = color ?? "#F9A8D4";
  const emInt = glow ? 0.38 : 0.1;
  return (
    <group>
      <Inked thickness={0.026}>
        {/* Left & Right Cerebral Hemispheres */}
        <mesh position={[-0.25, 0.14, 0]} scale={[0.86, 0.92, 1.18]} castShadow>
          <sphereGeometry args={[0.46, 16, 14]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={brainCol} emissive={brainCol} emissiveIntensity={emInt} />
        </mesh>
        <mesh position={[0.25, 0.14, 0]} scale={[0.86, 0.92, 1.18]} castShadow>
          <sphereGeometry args={[0.46, 16, 14]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={brainCol} emissive={brainCol} emissiveIntensity={emInt} />
        </mesh>
        {/* Stylized cortical gyri folds */}
        {[-0.32, 0.32].map((hx, side) => (
          <group key={side}>
            <mesh position={[hx, 0.32, 0.14]} rotation={[0.4, side === 0 ? 0.4 : -0.4, 0]}>
              <torusGeometry args={[0.16, 0.065, 8, 14, Math.PI * 1.1]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#F472B6" />
            </mesh>
            <mesh position={[hx * 1.1, 0.08, 0.24]} rotation={[0.2, side === 0 ? 0.6 : -0.6, 0.3]}>
              <torusGeometry args={[0.15, 0.06, 8, 14, Math.PI]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#F472B6" />
            </mesh>
          </group>
        ))}
        {/* Cerebellum tucked under rear */}
        <mesh position={[0, -0.26, -0.28]} scale={[1.15, 0.72, 0.85]}>
          <sphereGeometry args={[0.28, 12, 10]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#EC4899" />
        </mesh>
        {/* Brainstem */}
        <mesh position={[0, -0.52, -0.08]} rotation={[0.2, 0, 0]}>
          <cylinderGeometry args={[0.11, 0.085, 0.48, 10]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#FBCFE8" />
        </mesh>
      </Inked>
      {/* Firing synapse sparks across cortex */}
      {BRAIN_SPARKS.map(([sx, sy, sz], i) => {
        const pulse = Math.max(0, Math.sin(tSec * 4.2 + i * 1.35 + seed));
        if (pulse < 0.35) return null;
        const r = 0.05 + pulse * 0.06;
        return (
          <mesh key={i} position={[sx, sy, sz]}>
            <sphereGeometry args={[r, 8, 8]} />
            <meshBasicMaterial color={i % 2 === 0 ? "#FEF08A" : "#38BDF8"} transparent opacity={pulse * 0.85} depthWrite={false} />
          </mesh>
        );
      })}
    </group>
  );
};

const DigestiveModel: React.FC<{ color?: string; tSec: number; seed: number; glow?: boolean }> = ({ color, tSec, seed, glow = false }) => {
  const stomachCol = color ?? "#FB923C";
  const wave = 1 + Math.sin(tSec * 1.8 + seed) * 0.035;
  const emInt = glow ? 0.38 : 0.1;
  return (
    <group scale={[wave, 1, wave]}>
      <Inked thickness={0.026}>
        {/* Esophagus */}
        <mesh position={[0.04, 0.86, 0]}>
          <cylinderGeometry args={[0.075, 0.085, 0.56, 10]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#FDBA74" />
        </mesh>
        {/* Curved J-shaped stomach */}
        <mesh position={[0.24, 0.44, 0.06]} rotation={[0, 0, -0.42]} scale={[1.18, 0.82, 0.78]} castShadow>
          <sphereGeometry args={[0.34, 16, 12]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={stomachCol} emissive={stomachCol} emissiveIntensity={emInt} />
        </mesh>
        {/* Small intestine coil */}
        <mesh geometry={getSmallIntestineGeo()}>
          <meshToonMaterial gradientMap={toonGradient(3)} color="#FDBA74" emissive={stomachCol} emissiveIntensity={emInt * 0.6} />
        </mesh>
        {/* Large intestine / colon frame */}
        <mesh geometry={getColonGeo()}>
          <meshToonMaterial gradientMap={toonGradient(3)} color="#EA580C" emissive={stomachCol} emissiveIntensity={emInt} />
        </mesh>
      </Inked>
    </group>
  );
};

/**
 * Full-body translucent anatomical silhouette with internal glowing organs (heart, lungs, brain, digestive)
 * plus standalone hero cutaway organ props.
 */
export const AnatomyProp3D: React.FC<{ prop: Prop3dSpec; tSec: number }> = ({ prop, tSec }) => {
  const seed = prop.x * 1.7 + prop.z * 2.3 + (prop.y ?? 0) * 1.1;
  const bob = Math.sin(tSec * 1.4 + seed) * 0.08;

  if (prop.type === "organ-heart") {
    return (
      <group position={[0, 1.45 + bob, 0]} rotation={[0, Math.sin(tSec * 0.5 + seed) * 0.25, 0]}>
        <HeartModel color={prop.color} tSec={tSec} seed={seed} />
      </group>
    );
  }

  if (prop.type === "organ-lungs") {
    return (
      <group position={[0, 1.45 + bob, 0]} rotation={[0, Math.sin(tSec * 0.4 + seed) * 0.2, 0]}>
        <LungsModel color={prop.color} tSec={tSec} seed={seed} />
      </group>
    );
  }

  if (prop.type === "organ-brain") {
    return (
      <group position={[0, 1.45 + bob, 0]} rotation={[0.08, tSec * 0.35 + seed, 0]}>
        <BrainModel color={prop.color} tSec={tSec} seed={seed} />
      </group>
    );
  }

  if (prop.type === "organ-digestive") {
    return (
      <group position={[0, 1.45 + bob, 0]} rotation={[0, Math.sin(tSec * 0.4 + seed) * 0.18, 0]}>
        <DigestiveModel color={prop.color} tSec={tSec} seed={seed} />
      </group>
    );
  }

  if (prop.type === "body-silhouette") {
    const shellCol = prop.color ?? "#38BDF8";
    const hi = prop.highlightOrgan ?? "heart";
    const ringPulse = 1 + Math.sin(tSec * 4.5) * 0.14;
    const highlightPos: [number, number, number] | null =
      hi === "brain"
        ? [0, 3.12, 0.22]
        : hi === "heart"
          ? [0.06, 2.2, 0.22]
          : hi === "lungs"
            ? [0, 2.26, 0.22]
            : hi === "digestive"
              ? [0, 1.76, 0.22]
              : null;

    const bodyGeo = getHumanSilhouetteGeo();

    return (
      <group position={[0, 0.02, 0]}>
        {/* Internal anatomical organs proportioned inside the sculpted human silhouette */}
        <group position={[0, 3.12, 0]} scale={0.25}>
          <BrainModel tSec={tSec} seed={seed} glow={hi === "brain"} />
        </group>
        <group position={[0, 2.28, -0.02]} scale={0.34}>
          <LungsModel tSec={tSec} seed={seed} glow={hi === "lungs"} />
        </group>
        <group position={[0.06, 2.2, 0.06]} scale={0.22}>
          <HeartModel tSec={tSec} seed={seed} glow={hi === "heart"} />
        </group>
        <group position={[0, 1.76, 0.02]} scale={0.25}>
          <DigestiveModel tSec={tSec} seed={seed} glow={hi === "digestive"} />
        </group>

        {/* Subtle glowing central spine & vascular axis */}
        <mesh position={[0, 2.18, -0.08]}>
          <cylinderGeometry args={[0.02, 0.02, 1.48, 8]} />
          <meshBasicMaterial color="#BAE6FD" transparent opacity={0.32} depthWrite={false} />
        </mesh>

        {/* Highlight target reticle ring over the focused organ */}
        {highlightPos && (
          <mesh position={highlightPos} scale={[ringPulse, ringPulse, 1]}>
            <ringGeometry args={[0.21, 0.26, 24]} />
            <meshBasicMaterial color="#FEF08A" transparent opacity={0.88} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
        )}

        {/* Single continuous sculpted translucent human body shell (no capsule seams) */}
        <mesh geometry={bodyGeo}>
          <meshStandardMaterial
            color={shellCol}
            emissive={shellCol}
            emissiveIntensity={0.24}
            roughness={0.22}
            metalness={0.05}
            transparent
            opacity={0.28}
            depthWrite={false}
          />
        </mesh>
        {/* Soft outer fresnel-style rim glow contour */}
        <mesh geometry={bodyGeo} scale={[1.03, 1.01, 1.04]}>
          <meshBasicMaterial
            color="#7DD3FC"
            transparent
            opacity={0.14}
            depthWrite={false}
            side={THREE.BackSide}
          />
        </mesh>
      </group>
    );
  }

  return null;
};
