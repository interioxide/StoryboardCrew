import React, { useMemo } from "react";
import * as THREE from "three";
import type { Prop3dSpec, UnderwaterPropType } from "../../src/script/scriptJson.js";
import {
  getOctopusSkinTexture,
  getShipwreckWoodTexture,
  getTurtleShellTexture,
  getUnderwaterGlowTexture,
} from "./underwaterMaterials";

const UNDERWATER_PROP_SET = new Set<string>([
  "jellyfish",
  "octopus",
  "sea-turtle",
  "manta-ray",
  "anglerfish",
  "submarine",
  "coral-reef",
  "kelp-forest",
  "shipwreck",
  "hydrothermal-vent",
] satisfies readonly UnderwaterPropType[]);

export function isUnderwaterProp(type: Prop3dSpec["type"]): boolean {
  return UNDERWATER_PROP_SET.has(type);
}

/** Grounded seabed props that rest at y = 0 rather than swimming in mid-water. */
const SEABED_GROUNDED = new Set<string>(["coral-reef", "kelp-forest", "shipwreck", "hydrothermal-vent"]);

export function isSeabedProp(type: Prop3dSpec["type"]): boolean {
  return SEABED_GROUNDED.has(type);
}

/**
 * Builds a single continuous, smoothly tapering S-curved octopus tentacle mesh
 * (zero disconnected segments) plus matching underside suction-cup anchor points.
 */
let cachedOctoArm: { geo: THREE.BufferGeometry; suckers: Array<[number, number, number, number]> } | null = null;
function getOctopusArmGeo(): { geo: THREE.BufferGeometry; suckers: Array<[number, number, number, number]> } {
  if (cachedOctoArm) return cachedOctoArm;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.14, -0.06, 0),
    new THREE.Vector3(0.42, -0.26, 0.04),
    new THREE.Vector3(0.72, -0.52, -0.05),
    new THREE.Vector3(1.02, -0.68, 0.05),
    new THREE.Vector3(1.24, -0.56, 0.02),
  ]);
  const tubularSegs = 24;
  const radialSegs = 10;
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    const pt = curve.getPointAt(u);
    // Smooth organic taper from muscular base (0.105) to fine curled tip (0.016)
    const radius = 0.105 * Math.pow(1 - u, 0.85) + 0.016;
    const N = frames.normals[i]!;
    const B = frames.binormals[i]!;
    for (let j = 0; j <= radialSegs; j++) {
      const v = (j / radialSegs) * Math.PI * 2;
      const cos = Math.cos(v);
      const sin = Math.sin(v);
      const vx = pt.x + radius * (cos * N.x + sin * B.x);
      const vy = pt.y + radius * (cos * N.y + sin * B.y);
      const vz = pt.z + radius * (cos * N.z + sin * B.z);
      positions.push(vx, vy, vz);
      uvs.push(u * 3, j / radialSegs);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = (i + 1) * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + (j + 1);
      const d = i * (radialSegs + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // 6 evenly spaced underside suction cups along the arm
  const suckers: Array<[number, number, number, number]> = [];
  for (let k = 1; k <= 6; k++) {
    const u = k * 0.14;
    const pt = curve.getPointAt(u);
    const r = (0.105 * Math.pow(1 - u, 0.85) + 0.016) * 0.55;
    suckers.push([pt.x, pt.y - r * 1.15, pt.z, r * 0.72]);
  }

  cachedOctoArm = { geo, suckers };
  return cachedOctoArm;
}

/**
 * Realistic underwater & deep-sea 3D creatures and objects:
 * jellyfish, octopus, sea-turtle, manta-ray, anglerfish,
 * submarine, coral-reef, kelp-forest, shipwreck, and hydrothermal-vent.
 */
export const UnderwaterProp3D: React.FC<{ prop: Prop3dSpec; tSec: number }> = ({ prop, tSec }) => {
  const c = prop.color;
  const seed = prop.x * 1.7 + prop.z * 2.3 + (prop.y ?? 0) * 1.1;
  const swimBob = Math.sin(tSec * 1.5 + seed) * 0.14;

  const glowTex = useMemo(
    () =>
      prop.type === "jellyfish" || prop.type === "anglerfish" || prop.type === "hydrothermal-vent"
        ? getUnderwaterGlowTexture(
            prop.type === "hydrothermal-vent"
              ? "#1E293B"
              : prop.type === "anglerfish"
                ? "#38BDF8"
                : (c ?? "#E879F9"),
          )
        : null,
    [prop.type, c],
  );

  const turtleTex = useMemo(() => (prop.type === "sea-turtle" ? getTurtleShellTexture(c ?? "#15803D") : null), [prop.type, c]);
  const octoTex = useMemo(() => (prop.type === "octopus" ? getOctopusSkinTexture(c ?? "#EA580C") : null), [prop.type, c]);
  const wreckTex = useMemo(() => (prop.type === "shipwreck" ? getShipwreckWoodTexture(c ?? "#57412F") : null), [prop.type, c]);

  if (prop.type === "jellyfish") {
    const bellCol = c ?? "#E879F9";
    const pulse = Math.sin(tSec * 2.6 + seed);
    const bellScaleXZ = 1 + pulse * 0.14;
    const bellScaleY = 1 - pulse * 0.12;
    const rise = Math.sin(tSec * 1.3 + seed) * 0.22;
    return (
      <group position={[0, 1.85 + rise, 0]} rotation={[0.12, tSec * 0.2 + seed, Math.sin(tSec * 0.9 + seed) * 0.1]}>
        {/* Translucent bioluminescent umbrella bell */}
        <mesh scale={[bellScaleXZ, bellScaleY, bellScaleXZ]}>
          <sphereGeometry args={[0.58, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
          <meshStandardMaterial
            color={bellCol}
            emissive={bellCol}
            emissiveIntensity={0.55}
            roughness={0.18}
            transparent
            opacity={0.52}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        {/* Glowing inner bell core */}
        <mesh position={[0, 0.16, 0]} scale={[0.55 * bellScaleXZ, 0.45 * bellScaleY, 0.55 * bellScaleXZ]}>
          <sphereGeometry args={[0.45, 16, 12]} />
          <meshBasicMaterial color="#F5D0FE" transparent opacity={0.48} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        {glowTex && (
          <sprite position={[0, 0.2, 0]} scale={[2.1, 2.1, 1]}>
            <spriteMaterial map={glowTex} color={bellCol} transparent opacity={0.4} blending={THREE.AdditiveBlending} depthWrite={false} />
          </sprite>
        )}
        {/* 8 graceful undulating tentacles */}
        {Array.from({ length: 8 }, (_, ti) => {
          const ang = (ti / 8) * Math.PI * 2;
          const r = ti % 2 === 0 ? 0.36 : 0.18;
          return (
            <group key={ti} position={[Math.cos(ang) * r, -0.02, Math.sin(ang) * r]}>
              {[0, 1, 2, 3, 4].map(seg => {
                const waveX = Math.sin(tSec * 3.2 - seg * 0.75 + ti) * 0.12;
                const waveZ = Math.cos(tSec * 2.8 - seg * 0.65 + ti) * 0.1;
                return (
                  <mesh key={seg} position={[waveX, -0.14 - seg * 0.24, waveZ]} rotation={[waveZ, 0, -waveX * 1.4]}>
                    <cylinderGeometry args={[0.022 - seg * 0.003, 0.014 - seg * 0.002, 0.26, 6]} />
                    <meshBasicMaterial color={ti % 2 === 0 ? "#F0ABFC" : "#38BDF8"} transparent opacity={0.72 - seg * 0.1} depthWrite={false} />
                  </mesh>
                );
              })}
            </group>
          );
        })}
      </group>
    );
  }

  if (prop.type === "octopus") {
    const bodyCol = c ?? "#EA580C";
    return (
      <group position={[0, 1.5 + swimBob, 0]} rotation={[0.1, Math.sin(tSec * 0.5 + seed) * 0.22, 0]}>
        {/* Bulbous organic mantle */}
        <mesh position={[0, 0.36, -0.08]} rotation={[-0.25, 0, 0]} scale={[0.9, 1.2, 0.95]} castShadow>
          <sphereGeometry args={[0.42, 24, 18]} />
          <meshStandardMaterial color={octoTex ? "#FFFFFF" : bodyCol} map={octoTex ?? undefined} bumpMap={octoTex ?? undefined} bumpScale={0.025} roughness={0.42} metalness={0.05} />
        </mesh>
        {/* Head & eyes */}
        <mesh position={[0, -0.04, 0.08]} castShadow>
          <sphereGeometry args={[0.3, 20, 14]} />
          <meshStandardMaterial color={octoTex ? "#FFFFFF" : bodyCol} map={octoTex ?? undefined} roughness={0.42} />
        </mesh>
        {[-0.17, 0.17].map((ex, i) => (
          <group key={i} position={[ex, 0.04, 0.28]}>
            <mesh>
              <sphereGeometry args={[0.075, 12, 10]} />
              <meshStandardMaterial color="#FEF08A" roughness={0.2} />
            </mesh>
            <mesh position={[0, 0, 0.06]}>
              <boxGeometry args={[0.08, 0.024, 0.02]} />
              <meshBasicMaterial color="#0F172A" />
            </mesh>
          </group>
        ))}
        {/* 8 continuous smoothly tapering organic tentacles with underside suction cups */}
        {(() => {
          const { geo: armGeo, suckers } = getOctopusArmGeo();
          return Array.from({ length: 8 }, (_, ti) => {
            const ang = (ti / 8) * Math.PI * 2;
            const swayZ = Math.sin(tSec * 2.2 + ti * 0.9 + seed) * 0.14;
            const swayY = Math.cos(tSec * 1.7 + ti * 1.1 + seed) * 0.08;
            return (
              <group key={ti} position={[0, -0.08, 0]} rotation={[0, ang + swayY, swayZ]}>
                <mesh geometry={armGeo} castShadow>
                  <meshStandardMaterial
                    color={octoTex ? "#FFFFFF" : bodyCol}
                    map={octoTex ?? undefined}
                    bumpMap={octoTex ?? undefined}
                    bumpScale={0.02}
                    roughness={0.44}
                  />
                </mesh>
                {suckers.map(([sx, sy, sz, sr], si) => (
                  <mesh key={si} position={[sx, sy, sz]}>
                    <sphereGeometry args={[sr, 8, 6]} />
                    <meshStandardMaterial color="#FED7AA" roughness={0.55} />
                  </mesh>
                ))}
              </group>
            );
          });
        })()}
      </group>
    );
  }

  if (prop.type === "sea-turtle") {
    const shellCol = c ?? "#15803D";
    const flap = Math.sin(tSec * 2.4 + seed) * 0.42;
    return (
      <group position={[0, 1.55 + swimBob, 0]} rotation={[0.08, 0, Math.sin(tSec * 1.1 + seed) * 0.08]}>
        {/* Domed textured hexagonal-scute carapace shell */}
        <mesh scale={[1.25, 0.48, 0.96]} castShadow receiveShadow>
          <sphereGeometry args={[0.62, 26, 18]} />
          <meshStandardMaterial color={turtleTex ? "#FFFFFF" : shellCol} map={turtleTex ?? undefined} bumpMap={turtleTex ?? undefined} bumpScale={0.03} roughness={0.55} metalness={0.08} />
        </mesh>
        {/* Warm underbelly plastron */}
        <mesh position={[0, -0.12, 0]} scale={[1.1, 0.22, 0.86]}>
          <sphereGeometry args={[0.58, 16, 10]} />
          <meshStandardMaterial color="#D9F99D" roughness={0.7} />
        </mesh>
        {/* Head extending +X */}
        <mesh position={[0.88, -0.02, 0]} scale={[1.25, 0.85, 0.85]} castShadow>
          <sphereGeometry args={[0.2, 16, 12]} />
          <meshStandardMaterial color="#4D7C0F" roughness={0.55} />
        </mesh>
        {[-0.12, 0.12].map((ez, i) => (
          <mesh key={i} position={[1.0, 0.05, ez]}>
            <sphereGeometry args={[0.042, 8, 8]} />
            <meshStandardMaterial color="#0F172A" roughness={0.15} />
          </mesh>
        ))}
        {/* Sweeping front flippers */}
        {[-1, 1].map(side => (
          <group key={side} position={[0.35, -0.06, side * 0.54]} rotation={[side * flap, -side * 0.3, 0]}>
            <mesh position={[0.05, 0, side * 0.42]} scale={[0.42, 0.12, 1.1]}>
              <sphereGeometry args={[0.45, 14, 10]} />
              <meshStandardMaterial color="#3F6212" roughness={0.55} />
            </mesh>
          </group>
        ))}
        {/* Rear flippers */}
        {[-1, 1].map(side => (
          <mesh key={side} position={[-0.72, -0.08, side * 0.34]} rotation={[0, side * 0.4, 0]} scale={[0.45, 0.1, 0.55]}>
            <sphereGeometry args={[0.35, 10, 8]} />
            <meshStandardMaterial color="#3F6212" roughness={0.55} />
          </mesh>
        ))}
      </group>
    );
  }

  if (prop.type === "manta-ray") {
    const bodyCol = c ?? "#1E3A5F";
    const wingBeat = Math.sin(tSec * 2.1 + seed) * 0.32;
    return (
      <group position={[0, 1.65 + swimBob, 0]} rotation={[0.06, 0, Math.sin(tSec * 0.8 + seed) * 0.1]}>
        {/* Central hydrodynamic body */}
        <mesh scale={[1.3, 0.22, 0.72]} castShadow>
          <sphereGeometry args={[0.56, 20, 12]} />
          <meshStandardMaterial color={bodyCol} roughness={0.42} metalness={0.12} />
        </mesh>
        {/* Broad undulating pectoral wings */}
        {[-1, 1].map(side => (
          <group key={side} position={[0.05, 0, side * 0.3]} rotation={[side * wingBeat, -side * 0.25, 0]}>
            <mesh position={[0, 0, side * 0.62]} scale={[0.92, 0.08, 1.35]} castShadow>
              <coneGeometry args={[0.56, 0.85, 4]} />
              <meshStandardMaterial color={bodyCol} roughness={0.42} metalness={0.12} />
            </mesh>
          </group>
        ))}
        {/* Cephalic horn fins */}
        {[-0.22, 0.22].map((fz, i) => (
          <mesh key={i} position={[0.76, -0.02, fz]} rotation={[0, 0, Math.PI / 2]}>
            <coneGeometry args={[0.065, 0.36, 8]} />
            <meshStandardMaterial color="#334155" roughness={0.45} />
          </mesh>
        ))}
        {/* Long slender whip tail */}
        <mesh position={[-1.25, -0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.01, 0.045, 1.35, 8]} />
          <meshStandardMaterial color={bodyCol} roughness={0.45} />
        </mesh>
      </group>
    );
  }

  if (prop.type === "anglerfish") {
    const bodyCol = c ?? "#1E1B4B";
    const lurePulse = 1 + Math.sin(tSec * 4.5 + seed) * 0.18;
    return (
      <group position={[0, 1.45 + swimBob, 0]} rotation={[0.05, Math.sin(tSec * 0.7 + seed) * 0.16, 0]}>
        {/* Bulbous abyssal predator body */}
        <mesh scale={[1.15, 0.95, 0.82]} castShadow>
          <sphereGeometry args={[0.54, 22, 16]} />
          <meshStandardMaterial color={bodyCol} roughness={0.72} metalness={0.1} />
        </mesh>
        {/* Lower jaw & needle teeth */}
        <mesh position={[0.38, -0.22, 0]} rotation={[0, 0, 0.3]} scale={[0.72, 0.36, 0.75]}>
          <sphereGeometry args={[0.42, 14, 10]} />
          <meshStandardMaterial color="#312E81" roughness={0.7} />
        </mesh>
        {[-0.18, -0.08, 0.02, 0.12, 0.2].map((tz, i) => (
          <mesh key={i} position={[0.56 - Math.abs(tz) * 0.4, -0.08, tz]} rotation={[0, 0, -0.22]}>
            <coneGeometry args={[0.022, 0.18, 6]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.25} />
          </mesh>
        ))}
        {/* Eerie glowing yellow eyes */}
        {[-0.24, 0.24].map((ez, i) => (
          <mesh key={i} position={[0.36, 0.18, ez]}>
            <sphereGeometry args={[0.068, 10, 10]} />
            <meshBasicMaterial color="#FEF08A" />
          </mesh>
        ))}
        {/* Tail fin waving */}
        <mesh position={[-0.78, 0, 0]} rotation={[0, Math.sin(tSec * 5 + seed) * 0.35, Math.PI / 2]}>
          <coneGeometry args={[0.34, 0.46, 4]} />
          <meshStandardMaterial color="#312E81" roughness={0.68} />
        </mesh>
        {/* Curved dorsal illicium stalk + glowing bioluminescent esca lure */}
        <mesh position={[0.42, 0.56, 0]} rotation={[0, 0, -0.65]}>
          <torusGeometry args={[0.36, 0.024, 8, 18, Math.PI * 0.85]} />
          <meshStandardMaterial color="#475569" roughness={0.6} />
        </mesh>
        <group position={[0.84, 0.46, 0]}>
          <mesh scale={[lurePulse, lurePulse, lurePulse]}>
            <sphereGeometry args={[0.1, 14, 10]} />
            <meshBasicMaterial color="#E0F2FE" />
          </mesh>
          {glowTex && (
            <sprite scale={[1.25 * lurePulse, 1.25 * lurePulse, 1]}>
              <spriteMaterial map={glowTex} color="#38BDF8" transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} />
            </sprite>
          )}
          <pointLight intensity={1.4} distance={10} color="#7DD3FC" />
        </group>
      </group>
    );
  }

  if (prop.type === "submarine") {
    const hullCol = c ?? "#EAB308";
    return (
      <group position={[0, 1.55 + swimBob * 0.65, 0]} rotation={[0.04, 0, Math.sin(tSec * 0.9 + seed) * 0.04]}>
        {/* Main yellow/titanium cylindrical pressure hull */}
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <capsuleGeometry args={[0.48, 1.15, 14, 24]} />
          <meshStandardMaterial color={hullCol} roughness={0.34} metalness={0.48} />
        </mesh>
        {/* Front hemispherical acrylic viewport dome + warm cabin glow */}
        <mesh position={[0.84, 0.02, 0]}>
          <sphereGeometry args={[0.38, 22, 16]} />
          <meshStandardMaterial color="#0EA5E9" emissive="#FDE68A" emissiveIntensity={0.48} roughness={0.08} metalness={0.35} transparent opacity={0.82} />
        </mesh>
        {/* Conning tower / hatch */}
        <mesh position={[0.05, 0.58, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.28, 0.42, 16]} />
          <meshStandardMaterial color={hullCol} roughness={0.36} metalness={0.48} />
        </mesh>
        {/* Bottom skids */}
        {[-0.36, 0.36].map((sz, i) => (
          <mesh key={i} position={[0, -0.56, sz]}>
            <boxGeometry args={[1.35, 0.07, 0.08]} />
            <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.68} />
          </mesh>
        ))}
        {/* Rear spinning thruster propeller */}
        <group position={[-1.12, 0, 0]} rotation={[tSec * 11, 0, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.09, 0.09, 0.16, 10]} />
            <meshStandardMaterial color="#475569" roughness={0.35} metalness={0.75} />
          </mesh>
          {[0, 1, 2].map(bi => (
            <mesh key={bi} rotation={[(bi * Math.PI * 2) / 3, 0, 0]}>
              <boxGeometry args={[0.04, 0.42, 0.1]} />
              <meshStandardMaterial color="#94A3B8" roughness={0.3} metalness={0.75} />
            </mesh>
          ))}
        </group>
        {/* Dual volumetric translucent underwater headlight cones */}
        {[-0.24, 0.24].map((lz, i) => (
          <group key={i} position={[1.05, -0.18, lz]}>
            <mesh>
              <sphereGeometry args={[0.065, 10, 8]} />
              <meshBasicMaterial color="#FEF9C3" />
            </mesh>
            <mesh position={[1.35, -0.14, 0]} rotation={[0, 0, Math.PI / 2 - 0.1]}>
              <coneGeometry args={[0.62, 2.7, 16, 1, true]} />
              <meshBasicMaterial color="#FEF08A" transparent opacity={0.14} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} />
            </mesh>
          </group>
        ))}
        <pointLight position={[1.3, -0.1, 0]} intensity={1.5} distance={14} color="#FEF3C7" />
      </group>
    );
  }

  if (prop.type === "coral-reef") {
    return (
      <group position={[0, 0, 0]}>
        {/* Limestone reef mound */}
        <mesh position={[0, 0.28, 0]} scale={[1.6, 0.55, 1.3]} receiveShadow>
          <dodecahedronGeometry args={[0.82, 1]} />
          <meshStandardMaterial color="#64748B" roughness={0.92} />
        </mesh>
        {/* Branching pink staghorn coral */}
        {[-0.45, -0.18, 0.12].map((cx, i) => (
          <group key={i} position={[cx, 0.45, 0.18 - i * 0.14]} rotation={[0.12 * i, i * 0.8, (i - 1) * 0.28]}>
            <mesh position={[0, 0.36, 0]} castShadow>
              <capsuleGeometry args={[0.075, 0.56, 6, 10]} />
              <meshStandardMaterial color={c ?? "#FB7185"} roughness={0.68} />
            </mesh>
            <mesh position={[0.14, 0.52, 0]} rotation={[0, 0, -0.55]}>
              <capsuleGeometry args={[0.055, 0.34, 6, 8]} />
              <meshStandardMaterial color="#F43F5E" roughness={0.68} />
            </mesh>
          </group>
        ))}
        {/* Purple brain coral dome */}
        <mesh position={[0.52, 0.46, 0.22]} scale={[1, 0.78, 0.95]} castShadow>
          <sphereGeometry args={[0.34, 16, 12]} />
          <meshStandardMaterial color="#A855F7" roughness={0.78} />
        </mesh>
        {/* Golden fan coral */}
        <mesh position={[0.28, 0.88, -0.25]} rotation={[0.1, 0.4, -0.15]} scale={[0.9, 1.1, 0.12]}>
          <sphereGeometry args={[0.42, 14, 10]} />
          <meshStandardMaterial color="#F59E0B" roughness={0.65} />
        </mesh>
        {/* Glowing teal sea anemone */}
        <group position={[-0.58, 0.48, -0.22]}>
          {[0, 1, 2, 3, 4, 5].map(ai => {
            const ang = (ai / 6) * Math.PI * 2;
            const sway = Math.sin(tSec * 2.5 + ai) * 0.18;
            return (
              <mesh key={ai} position={[Math.cos(ang) * 0.14, 0.16, Math.sin(ang) * 0.14]} rotation={[sway, 0, -Math.cos(ang) * 0.3]}>
                <capsuleGeometry args={[0.04, 0.24, 6, 8]} />
                <meshStandardMaterial color="#2DD4BF" emissive="#14B8A6" emissiveIntensity={0.28} roughness={0.45} />
              </mesh>
            );
          })}
        </group>
      </group>
    );
  }

  if (prop.type === "kelp-forest") {
    const kelpCol = c ?? "#15803D";
    return (
      <group position={[0, 0, 0]}>
        {[[-0.55, -0.15, 1.15], [-0.15, 0.22, 1.35], [0.28, -0.25, 1.05], [0.62, 0.15, 1.2]].map(([kx, kz, kh], ki) => (
          <group key={ki} position={[kx!, 0, kz!]}>
            {[0, 1, 2, 3, 4, 5].map(seg => {
              const sway = Math.sin(tSec * 1.8 + seg * 0.55 + ki * 1.4 + seed) * (0.08 + seg * 0.05);
              return (
                <group key={seg} position={[sway, 0.25 + seg * 0.45 * kh!, 0]}>
                  <mesh rotation={[0, ki * 0.7, -sway * 0.6]}>
                    <cylinderGeometry args={[0.032, 0.04, 0.48 * kh!, 8]} />
                    <meshStandardMaterial color={kelpCol} roughness={0.68} />
                  </mesh>
                  {/* Translucent undulating kelp blades */}
                  <mesh position={[seg % 2 === 0 ? 0.18 : -0.18, 0.08, 0]} rotation={[0.2, ki + seg, seg % 2 === 0 ? -0.45 : 0.45]} scale={[1.2, 0.35, 0.08]}>
                    <sphereGeometry args={[0.22, 10, 8]} />
                    <meshStandardMaterial color="#22C55E" roughness={0.55} />
                  </mesh>
                </group>
              );
            })}
          </group>
        ))}
      </group>
    );
  }

  if (prop.type === "shipwreck") {
    const woodCol = c ?? "#57412F";
    return (
      <group position={[0, 0.15, 0]} rotation={[0.14, 0, -0.22]}>
        {/* Tilted sunken weathered-plank wooden hull */}
        <mesh position={[0, 0.55, 0]} scale={[2.2, 0.95, 1.05]} castShadow receiveShadow>
          <boxGeometry args={[1.35, 0.9, 1.05]} />
          <meshStandardMaterial color={wreckTex ? "#FFFFFF" : woodCol} map={wreckTex ?? undefined} bumpMap={wreckTex ?? undefined} bumpScale={0.04} roughness={0.88} />
        </mesh>
        {/* Pointed weathered bow */}
        <mesh position={[1.75, 0.62, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <coneGeometry args={[0.56, 0.95, 4]} />
          <meshStandardMaterial color={wreckTex ? "#FFFFFF" : "#443224"} map={wreckTex ?? undefined} roughness={0.9} />
        </mesh>
        {/* Broken main mast + yardarm */}
        <mesh position={[0.15, 1.65, 0]} rotation={[0, 0, 0.18]}>
          <cylinderGeometry args={[0.06, 0.09, 1.85, 10]} />
          <meshStandardMaterial color="#3E2E21" roughness={0.9} />
        </mesh>
        <mesh position={[0.05, 2.0, 0]} rotation={[0, 0.25, 1.42]}>
          <cylinderGeometry args={[0.04, 0.05, 1.25, 8]} />
          <meshStandardMaterial color="#3E2E21" roughness={0.9} />
        </mesh>
        {/* Coral encrustation patches */}
        <mesh position={[-0.65, 0.95, 0.42]}>
          <dodecahedronGeometry args={[0.24, 0]} />
          <meshStandardMaterial color="#14B8A6" roughness={0.78} />
        </mesh>
        <mesh position={[0.72, 0.88, -0.38]}>
          <dodecahedronGeometry args={[0.2, 0]} />
          <meshStandardMaterial color="#FB7185" roughness={0.78} />
        </mesh>
      </group>
    );
  }

  if (prop.type === "hydrothermal-vent") {
    return (
      <group position={[0, 0, 0]}>
        {/* Jagged dark basalt black-smoker chimney */}
        <mesh position={[0, 0.85, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.28, 0.78, 1.75, 12]} />
          <meshStandardMaterial color={c ?? "#1E293B"} roughness={0.95} flatShading />
        </mesh>
        <mesh position={[0.45, 0.45, 0.25]} castShadow>
          <cylinderGeometry args={[0.16, 0.42, 0.95, 10]} />
          <meshStandardMaterial color="#0F172A" roughness={0.95} flatShading />
        </mesh>
        {/* Glowing superheated volcanic throat */}
        <mesh position={[0, 1.72, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.22, 14]} />
          <meshBasicMaterial color="#F97316" />
        </mesh>
        <pointLight position={[0, 1.9, 0]} intensity={1.2} distance={8} color="#FB923C" />
        {/* Rising billowing black-smoker mineral plume */}
        {glowTex &&
          Array.from({ length: 7 }, (_, pi) => {
            const u = ((tSec * 0.42 + pi / 7 + Math.abs(seed) * 0.1) % 1);
            const py = 1.85 + u * 2.4;
            const px = Math.sin(u * 4 + pi + tSec) * 0.22 * u;
            const sc = 0.65 + u * 1.45;
            const op = Math.sin(u * Math.PI) * 0.65;
            return (
              <sprite key={pi} position={[px, py, 0]} scale={[sc, sc, 1]}>
                <spriteMaterial map={glowTex} color="#0F172A" transparent opacity={op} depthWrite={false} />
              </sprite>
            );
          })}
      </group>
    );
  }

  return null;
};
