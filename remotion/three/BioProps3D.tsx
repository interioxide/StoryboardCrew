import React, { useMemo } from "react";
import * as THREE from "three";
import type { BioPropType, Prop3dSpec } from "../../src/script/scriptJson.js";
import { Inked } from "./Inked";
import { toonGradient } from "./toon";
import { getMembraneTexture } from "./bioMaterials";
import { AnatomyProp3D } from "./AnatomyProps3D";

const BIO_PROP_SET = new Set<string>([
  "red-blood-cell",
  "white-blood-cell",
  "virus",
  "bacteria",
  "dna-helix",
  "neuron",
  "cell",
  "body-silhouette",
  "organ-heart",
  "organ-lungs",
  "organ-brain",
  "organ-digestive",
] satisfies readonly BioPropType[]);

export function isBioProp(type: Prop3dSpec["type"]): boolean {
  return BIO_PROP_SET.has(type);
}

/** Cached biconcave disc geometry for red blood cells (erythrocyte profile revolved around Y). */
let cachedRbcGeo: THREE.LatheGeometry | null = null;
function getRbcGeo(): THREE.LatheGeometry {
  if (cachedRbcGeo) return cachedRbcGeo;
  const pts: THREE.Vector2[] = [];
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    // Parametric closed upper+lower profile from top center -> outer rim -> bottom center
    const theta = (i / steps) * Math.PI; // 0 = top center, PI/2 = outer rim, PI = bottom center
    const r = Math.sin(theta) * 0.62;
    const rawY = Math.cos(theta);
    // Biconcave pinch near the center (r -> 0) and plump rounded rim near r = 0.72 * maxR
    const normR = r / 0.62;
    const pinch = 0.28 + 0.72 * Math.sin(normR * Math.PI * 0.72);
    const y = rawY * 0.24 * pinch;
    pts.push(new THREE.Vector2(Math.max(0.002, r), y));
  }
  cachedRbcGeo = new THREE.LatheGeometry(pts, 24);
  cachedRbcGeo.computeVertexNormals();
  return cachedRbcGeo;
}

/** 12 normalized icosahedron vertex directions for uniform virus spike placement. */
const PHI = (1 + Math.sqrt(5)) / 2;
const VIRUS_DIRS: THREE.Vector3[] = [
  [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
  [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
  [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1],
].map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());

const VIRUS_SPIKES: Array<{ pos: [number, number, number]; quat: THREE.Quaternion }> = VIRUS_DIRS.map(dir => {
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  return {
    pos: [dir.x * 0.56, dir.y * 0.56, dir.z * 0.56],
    quat,
  };
});

/** Cached DNA double-helix backbone tubes (two intertwined strands). */
let cachedDnaStrands: [THREE.TubeGeometry, THREE.TubeGeometry] | null = null;
function getDnaStrands(): [THREE.TubeGeometry, THREE.TubeGeometry] {
  if (cachedDnaStrands) return cachedDnaStrands;
  const makeStrand = (phase: number) => {
    const pts: THREE.Vector3[] = [];
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const angle = u * Math.PI * 3.2 + phase;
      const y = (u - 0.5) * 2.6;
      pts.push(new THREE.Vector3(Math.cos(angle) * 0.44, y, Math.sin(angle) * 0.44));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.068, 8, false);
  };
  cachedDnaStrands = [makeStrand(0), makeStrand(Math.PI)];
  return cachedDnaStrands;
}

const WBC_LOBES: Array<[number, number, number, number]> = [
  [0.44, 0.22, 0.18, 0.34],
  [-0.42, 0.28, -0.15, 0.32],
  [0.18, -0.44, 0.26, 0.35],
  [-0.25, -0.36, -0.32, 0.30],
  [0.36, -0.14, -0.38, 0.31],
  [-0.38, 0.06, 0.36, 0.33],
  [0.05, 0.48, -0.12, 0.32],
  [0.02, -0.12, 0.48, 0.30],
];

const DENDRITE_ANGLES: Array<[number, number, number]> = [
  [-0.95, 0.65, 0.25],
  [-1.05, -0.45, -0.2],
  [-0.75, 0.85, -0.55],
  [-0.65, -0.82, 0.45],
  [-0.3, 0.92, 0.35],
  [-0.35, -0.88, -0.4],
];

/**
 * Reusable biological 3D props for microscopic & internal-body science explainers.
 * Stylized bold-inked toon cores paired with soft translucent membranes and deterministic motion.
 */
export const BioProp3D: React.FC<{ prop: Prop3dSpec; tSec: number }> = ({ prop, tSec }) => {
  const c = prop.color;
  // Deterministic per-prop phase offset so neighboring cells don't move identically
  const seed = (prop.x * 1.7 + prop.z * 2.3 + (prop.y ?? 0) * 1.1);
  const bob = Math.sin(tSec * 1.6 + seed) * 0.14;
  const memTex = useMemo(
    () => (prop.type === "cell" || prop.type === "white-blood-cell" ? getMembraneTexture(c ?? "#BAE6FD") : null),
    [prop.type, c],
  );

  if (prop.type === "red-blood-cell") {
    const geo = getRbcGeo();
    const bodyCol = c ?? "#EF4444";
    return (
      <group
        position={[0, 1.2 + bob, 0]}
        rotation={[
          0.35 + Math.sin(tSec * 0.9 + seed) * 0.28,
          tSec * 0.45 + seed,
          Math.cos(tSec * 0.7 + seed) * 0.24,
        ]}
      >
        <Inked thickness={0.032}>
          <mesh geometry={geo} castShadow receiveShadow>
            <meshToonMaterial gradientMap={toonGradient(3)} color={bodyCol} emissive={bodyCol} emissiveIntensity={0.22} />
          </mesh>
        </Inked>
      </group>
    );
  }

  if (prop.type === "white-blood-cell") {
    const bodyCol = c ?? "#E0F2FE";
    const pulse = 1 + Math.sin(tSec * 2.2 + seed) * 0.045;
    return (
      <group position={[0, 1.3 + bob * 0.8, 0]} rotation={[0, tSec * 0.22 + seed, 0]} scale={[pulse, 1 / Math.sqrt(pulse), pulse]}>
        {/* Multi-lobed purple nucleus visible inside */}
        <Inked thickness={0.028}>
          <mesh position={[-0.14, 0.06, 0.02]}>
            <sphereGeometry args={[0.28, 12, 10]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#6366F1" />
          </mesh>
          <mesh position={[0.16, -0.04, 0.08]}>
            <sphereGeometry args={[0.24, 12, 10]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#4F46E5" />
          </mesh>
          <mesh position={[0.02, 0.14, -0.14]}>
            <sphereGeometry args={[0.22, 12, 10]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#7C3AED" />
          </mesh>
        </Inked>
        {/* Translucent organic bumpy leukocyte membrane */}
        <mesh>
          <sphereGeometry args={[0.64, 18, 14]} />
          <meshStandardMaterial
            color={bodyCol}
            map={memTex ?? undefined}
            emissive={bodyCol}
            emissiveIntensity={0.22}
            roughness={0.25}
            transparent
            opacity={0.44}
            depthWrite={false}
          />
        </mesh>
        {WBC_LOBES.map(([lx, ly, lz, lr], i) => {
          const lp = 1 + Math.sin(tSec * 2.6 + i * 1.1 + seed) * 0.12;
          return (
            <mesh key={i} position={[lx * lp, ly * lp, lz * lp]}>
              <sphereGeometry args={[lr, 12, 10]} />
              <meshStandardMaterial
                color={bodyCol}
                emissive={bodyCol}
                emissiveIntensity={0.18}
                roughness={0.28}
                transparent
                opacity={0.48}
                depthWrite={false}
              />
            </mesh>
          );
        })}
      </group>
    );
  }

  if (prop.type === "virus") {
    const capsidCol = c ?? "#10B981";
    return (
      <group
        position={[0, 1.3 + bob, 0]}
        rotation={[tSec * 0.32 + seed, tSec * 0.48 + seed, Math.sin(tSec * 0.6 + seed) * 0.2]}
      >
        <Inked thickness={0.032}>
          {/* Faceted icosahedron capsid */}
          <mesh castShadow>
            <icosahedronGeometry args={[0.56, 0]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={capsidCol} />
          </mesh>
          {/* 12 radial spike proteins */}
          {VIRUS_SPIKES.map((sp, i) => (
            <group key={i} position={sp.pos} quaternion={sp.quat}>
              <mesh position={[0, 0.12, 0]}>
                <cylinderGeometry args={[0.045, 0.032, 0.24, 8]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color="#E11D48" />
              </mesh>
              <mesh position={[0, 0.26, 0]} scale={[1.25, 0.72, 1.25]}>
                <sphereGeometry args={[0.095, 10, 8]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color="#FB7185" emissive="#F43F5E" emissiveIntensity={0.25} />
              </mesh>
            </group>
          ))}
        </Inked>
      </group>
    );
  }

  if (prop.type === "bacteria") {
    const bodyCol = c ?? "#84CC16";
    const swimPitch = Math.sin(tSec * 3.4 + seed) * 0.08;
    return (
      <group
        position={[0, 1.25 + bob, 0]}
        rotation={[swimPitch, Math.sin(tSec * 1.1 + seed) * 0.18, Math.PI / 2 + swimPitch * 0.6]}
      >
        <Inked thickness={0.03}>
          {/* Pill-shaped bacillus body */}
          <mesh castShadow>
            <capsuleGeometry args={[0.3, 0.76, 8, 16]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={bodyCol} />
          </mesh>
          {/* Nucleoid accent band */}
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.31, 0.31, 0.14, 14]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#4D7C0F" />
          </mesh>
        </Inked>
        {/* Faint translucent glycocalyx capsule */}
        <mesh scale={[1.14, 1.08, 1.14]}>
          <capsuleGeometry args={[0.3, 0.76, 8, 14]} />
          <meshStandardMaterial color="#ECFCCB" emissive={bodyCol} emissiveIntensity={0.18} transparent opacity={0.22} depthWrite={false} />
        </mesh>
        {/* 3 undulating whip-like flagella trailing from bottom (-Y in local rotated space) */}
        {[-0.1, 0, 0.1].map((fx, fi) => (
          <group key={fi} position={[fx, -0.66, (fi - 1) * 0.06]}>
            {[0, 1, 2, 3, 4].map(seg => {
              const wave = Math.sin(tSec * 7.5 - seg * 0.95 + fi * 1.4 + seed) * 0.12;
              return (
                <mesh
                  key={seg}
                  position={[wave, -0.14 - seg * 0.22, Math.cos(tSec * 6.5 - seg * 0.8 + fi) * 0.06]}
                  rotation={[0, 0, wave * 1.8]}
                >
                  <cylinderGeometry args={[0.024, 0.018, 0.24, 6]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color="#BEF264" />
                </mesh>
              );
            })}
          </group>
        ))}
      </group>
    );
  }

  if (prop.type === "dna-helix") {
    const [strandA, strandB] = getDnaStrands();
    const colA = c ?? "#38BDF8";
    const colB = "#F472B6";
    const rungColors: Array<[string, string]> = [
      ["#FACC15", "#34D399"],
      ["#FB923C", "#A78BFA"],
    ];
    return (
      <group position={[0, 1.6 + bob * 0.5, 0]} rotation={[0.14, tSec * 0.72 + seed, 0.12]}>
        <Inked thickness={0.024}>
          <mesh geometry={strandA} castShadow>
            <meshToonMaterial gradientMap={toonGradient(3)} color={colA} emissive={colA} emissiveIntensity={0.22} />
          </mesh>
          <mesh geometry={strandB} castShadow>
            <meshToonMaterial gradientMap={toonGradient(3)} color={colB} emissive={colB} emissiveIntensity={0.22} />
          </mesh>
          {/* 10 base-pair rungs connecting the two backbones */}
          {Array.from({ length: 10 }, (_, i) => {
            const u = (i + 0.5) / 10;
            const angle = u * Math.PI * 3.2;
            const y = (u - 0.5) * 2.6;
            const [leftC, rightC] = rungColors[i % 2]!;
            return (
              <group key={i} position={[0, y, 0]} rotation={[0, -angle, 0]}>
                <mesh position={[0.2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.036, 0.036, 0.42, 8]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={leftC} />
                </mesh>
                <mesh position={[-0.2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.036, 0.036, 0.42, 8]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={rightC} />
                </mesh>
              </group>
            );
          })}
        </Inked>
      </group>
    );
  }

  if (prop.type === "neuron") {
    const somaCol = c ?? "#38BDF8";
    // Action potential impulse traveling from soma (-0.4) to axon terminal (+2.3)
    const pulseU = (tSec * 0.65 + Math.abs(seed) * 0.17) % 1;
    const pulseX = -0.3 + pulseU * 2.55;
    return (
      <group position={[-0.5, 1.45 + bob * 0.6, 0]} rotation={[0, Math.sin(tSec * 0.35 + seed) * 0.12, 0]}>
        <Inked thickness={0.028}>
          {/* Cell body (soma) */}
          <mesh position={[-0.35, 0, 0]} castShadow>
            <dodecahedronGeometry args={[0.42, 1]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={somaCol} emissive={somaCol} emissiveIntensity={0.2} />
          </mesh>
          {/* Glowing nucleus */}
          <mesh position={[-0.35, 0, 0.24]}>
            <sphereGeometry args={[0.17, 10, 10]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#FEF08A" emissive="#FACC15" emissiveIntensity={0.55} />
          </mesh>
          {/* Branching dendrites */}
          {DENDRITE_ANGLES.map(([dx, dy, dz], i) => {
            const dir = new THREE.Vector3(dx, dy, dz).normalize();
            const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
            return (
              <group key={i} position={[-0.35 + dir.x * 0.34, dir.y * 0.34, dir.z * 0.34]} quaternion={q}>
                <mesh position={[0, 0.26, 0]}>
                  <cylinderGeometry args={[0.022, 0.072, 0.56, 8]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={somaCol} />
                </mesh>
              </group>
            );
          })}
          {/* Axon core */}
          <mesh position={[0.95, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.055, 0.068, 2.35, 10]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={somaCol} />
          </mesh>
          {/* 4 plump myelin-sheath segments */}
          {[0.25, 0.78, 1.31, 1.84].map((mx, i) => (
            <mesh key={i} position={[mx, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <capsuleGeometry args={[0.125, 0.24, 6, 12]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#E0F2FE" />
            </mesh>
          ))}
          {/* Axon terminal branches */}
          {[[0.36, 0.28, 0.14], [0.42, -0.24, -0.12], [0.34, 0.04, -0.32]].map(([tx, ty, tz], i) => (
            <mesh key={i} position={[2.12 + tx * 0.5, ty * 0.5, tz * 0.5]}>
              <sphereGeometry args={[0.095, 8, 8]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#7DD3FC" emissive="#38BDF8" emissiveIntensity={0.35} />
            </mesh>
          ))}
        </Inked>
        {/* Traveling glowing action-potential electric impulse */}
        <group position={[pulseX, 0, 0]}>
          <mesh>
            <sphereGeometry args={[0.18, 10, 10]} />
            <meshBasicMaterial color="#FEF9C3" />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.32, 10, 10]} />
            <meshBasicMaterial color="#FACC15" transparent opacity={0.38} depthWrite={false} />
          </mesh>
        </group>
      </group>
    );
  }

  if (prop.type === "cell") {
    const membraneCol = c ?? "#38BDF8";
    return (
      <group position={[0, 1.45 + bob, 0]} rotation={[0, tSec * 0.24 + seed, 0]}>
        {/* Inner organelles (inked toon) */}
        <Inked thickness={0.026}>
          {/* Central nucleus + nucleolus */}
          <mesh position={[-0.08, 0.06, 0]}>
            <sphereGeometry args={[0.34, 14, 12]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#6366F1" />
          </mesh>
          <mesh position={[-0.02, 0.1, 0.22]}>
            <sphereGeometry args={[0.14, 10, 10]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#312E81" />
          </mesh>
          {/* 3 bean-shaped mitochondria */}
          {[
            [0.44, 0.24, 0.18, 0.5],
            [-0.46, -0.22, 0.22, -0.6],
            [0.24, -0.44, -0.24, 1.1],
          ].map(([mx, my, mz, rz], i) => (
            <mesh key={i} position={[mx!, my!, mz!]} rotation={[0.3, i * 0.9, rz!]}>
              <capsuleGeometry args={[0.09, 0.18, 6, 10]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#F97316" />
            </mesh>
          ))}
          {/* Stacked Golgi apparatus arcs */}
          {[0, 1, 2].map(i => (
            <mesh key={i} position={[0.36 + i * 0.07, -0.14, 0.28]} rotation={[0.2, 0.4, -0.4]}>
              <torusGeometry args={[0.16 + i * 0.04, 0.032, 6, 14, Math.PI * 0.85]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#22C55E" />
            </mesh>
          ))}
        </Inked>
        {/* Translucent outer cell membrane with subtle emissive rim */}
        <mesh>
          <sphereGeometry args={[0.92, 22, 16]} />
          <meshStandardMaterial
            color={membraneCol}
            map={memTex ?? undefined}
            emissive={membraneCol}
            emissiveIntensity={0.24}
            roughness={0.2}
            transparent
            opacity={0.34}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Soft outer fresnel-style glow shell */}
        <mesh>
          <sphereGeometry args={[0.97, 20, 14]} />
          <meshBasicMaterial color={membraneCol} transparent opacity={0.12} depthWrite={false} side={THREE.BackSide} />
        </mesh>
      </group>
    );
  }

  return <AnatomyProp3D prop={prop} tSec={tSec} />;
};
