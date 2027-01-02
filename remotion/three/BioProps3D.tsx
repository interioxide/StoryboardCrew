import { made } from "./realistic/made";
import React from "react";
import * as THREE from "three";
import type { BioPropType, Prop3dSpec } from "../../src/script/scriptJson.js";
import { AnatomyProp3D } from "./AnatomyProps3D";
import { useRenderStyle } from "./RenderStyleContext";
import { RimSkin, cached, useLiveGeometry } from "./scienceMaterials";
import { ShapeBuilder, hash3, type V3 } from "../lib/scienceShapes";
import { getGlowTexture } from "./spaceMaterials";
import {
  axonCurve,
  dnaRungGeometry,
  dnaStrandGeometry,
  envelopeGeometry,
  lobedNucleusGeometry,
  membranesGeometry,
  myelinGeometry,
  neuronGeometry,
  redCellGeometry,
  somaGeometry,
  spikeGeometry,
  spreadDirections,
  whiteCellGeometry,
} from "./cellShapes";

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

/** Moist, softly shining living tissue. */
const Flesh: React.FC<{ color: string; painted?: boolean; roughness?: number; glow?: number }> = ({ color, painted = false, roughness = 0.5, glow = 0 }) => (
  <meshStandardMaterial {...made("matte")} color={color} vertexColors={painted} roughness={roughness} metalness={0} emissive={color} emissiveIntensity={glow} />
);

const SPIKES = spreadDirections(34).map(d => ({
  pos: d.clone().multiplyScalar(0.54).toArray() as V3,
  quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d),
}));

/** Long corkscrew tails that spin and push the cell along; each is one unbroken filament. */
const Flagella: React.FC<{ tSec: number; seed: number }> = ({ tSec, seed }) => {
  const geo = useLiveGeometry(() => {
    const b = new ShapeBuilder();
    for (let k = 0; k < 4; k++) {
      const a = k * 1.7 + 0.4;
      b.tube(Array.from({ length: 18 }, (_, i) => {
        const u = i / 17, amp = 0.09 * Math.min(1, u * 5), ph = u * 15 - tSec * 11 + k * 0.5 + seed;
        return [
          -0.6 - u * 1.35,
          Math.sin(a) * (0.12 + u * 0.12) + Math.cos(ph) * amp,
          Math.cos(a) * (0.12 + u * 0.12) + Math.sin(ph) * amp,
        ] as V3;
      }), u => 0.017 - u * 0.007, "#FFFFFF", 6, 60);
    }
    return b.build();
  }, [tSec, seed]);
  return <mesh geometry={geo}><Flesh color="#C9D79A" /></mesh>;
};

const piliGeometry = () => cached("pili", () => {
  const b = new ShapeBuilder();
  for (let i = 0; i < 70; i++) {
    const x = (hash3(i, 1, 9) - 0.5) * 1.1, a = hash3(i, 2, 9) * Math.PI * 2, l = 0.09 + hash3(i, 3, 9) * 0.07;
    const cap = Math.max(0, Math.abs(x) - 0.38), r = Math.sqrt(Math.max(0.01, 0.09 - cap * cap));
    const p = (q: number, dx: number): V3 => [x + dx + Math.sign(x) * cap * (q / r - 1), Math.cos(a) * q, Math.sin(a) * q];
    b.tube([p(r * 0.95, 0), p(r + l * 0.5, 0.02), p(r + l, (hash3(i, 4, 9) - 0.5) * 0.08)], 0.006, "#FFFFFF", 4, 4);
  }
  return b.build();
});

/** Loose loop of bacterial DNA; bacteria have no nucleus. */
const nucleoidGeometry = () => cached("nucleoid", () => new ShapeBuilder().tube(
  Array.from({ length: 34 }, (_, i) => [-0.36 + (i / 33) * 0.72, Math.sin(i * 2.1) * 0.1, Math.cos(i * 1.7) * 0.1] as V3), 0.02, "#FFFFFF", 6, 150).build());

/**
 * Cells, microbes and molecules for inside-the-body scenes. Organs are in `AnatomyProps3D`.
 */
export const BioProp3D: React.FC<{ prop: Prop3dSpec; tSec: number }> = ({ prop, tSec }) => {
  const c = prop.color;
  const { enclosureType } = useRenderStyle();
  const seed = prop.x * 1.7 + prop.z * 2.3 + (prop.y ?? 0) * 1.1;
  const bob = Math.sin(tSec * 0.9 + seed) * 0.05;
  // Inside a vessel, free cells are carried downstream, easing off so they stay in view.
  const carried = enclosureType === "vessel" ? 1.2 - 3.4 * (1 - Math.exp(-tSec * 0.28)) : 0;

  switch (prop.type) {
    case "red-blood-cell":
      return (
        <group position={[0, 1.2 + bob, carried]} rotation={[1.0 + Math.sin(tSec * 0.5 + seed) * 0.3, seed * 0.4, 0.35 + tSec * 0.3 + seed * 0.3]}>
          <mesh geometry={redCellGeometry()} castShadow receiveShadow><Flesh color={c ?? "#C8201C"} glow={0.16} roughness={0.38} /></mesh>
        </group>
      );

    case "white-blood-cell": {
      const ooze = Math.sin(tSec * 1.1 + seed) * 0.04;
      return (
        <group position={[0, 1.3 + bob, carried]} rotation={[0.15, tSec * 0.12 + seed, 0]} scale={[1 + ooze, 1 - ooze, 1 + ooze * 0.5]}>
          <mesh geometry={lobedNucleusGeometry()} scale={1.12} renderOrder={1}><Flesh color="#6A4AA8" glow={0.25} /></mesh>
          {Array.from({ length: 34 }, (_, i) => {
            const a = hash3(i, 1, 6) * 6.28, y = hash3(i, 2, 6) * 2 - 1, r = 0.4 + hash3(i, 3, 6) * 0.17, q = Math.sqrt(1 - y * y) * r;
            return <mesh key={i} position={[Math.cos(a) * q, y * r, Math.sin(a) * q]}><sphereGeometry args={[0.022, 8, 6]} /><Flesh color="#D7A3C4" glow={0.2} /></mesh>;
          })}
          <mesh geometry={whiteCellGeometry()} renderOrder={2}>
            <meshStandardMaterial color={c ?? "#E9E4F2"} vertexColors roughness={0.4} transparent opacity={0.4} depthWrite={false} />
          </mesh>
          <mesh geometry={whiteCellGeometry()} renderOrder={3}><RimSkin color={c ?? "#F3EFFA"} core={0} rim={0.6} power={2.4} /></mesh>
        </group>
      );
    }

    case "virus":
      return (
        <group position={[0, 1.3 + bob, carried]} rotation={[tSec * 0.12 + seed, tSec * 0.2 + seed, 0.2]}>
          <mesh geometry={envelopeGeometry()} castShadow receiveShadow><Flesh color={c ?? "#8FA39A"} painted roughness={0.7} /></mesh>
          {SPIKES.map((sp, i) => (
            <mesh key={i} geometry={spikeGeometry()} position={sp.pos} quaternion={sp.quat} castShadow><Flesh color="#FFFFFF" painted roughness={0.6} /></mesh>
          ))}
        </group>
      );

    case "bacteria": {
      const skin = c ?? "#7FA65A";
      return (
        <group position={[0.35, 1.25 + bob, 0]} rotation={[0, Math.sin(tSec * 0.5 + seed) * 0.15 + 0.25, Math.sin(tSec * 1.2 + seed) * 0.05]}>
          <mesh geometry={nucleoidGeometry()} renderOrder={1}><Flesh color="#E8D9A0" glow={0.35} /></mesh>
          <mesh rotation={[0, 0, Math.PI / 2]} renderOrder={2}>
            <capsuleGeometry args={[0.3, 0.76, 16, 40]} />
            <meshStandardMaterial color={skin} roughness={0.4} transparent opacity={0.6} depthWrite={false} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]} renderOrder={3}>
            <capsuleGeometry args={[0.315, 0.76, 16, 40]} />
            <RimSkin color={skin} core={0.05} rim={0.95} power={1.6} />
          </mesh>
          <mesh geometry={piliGeometry()}><Flesh color="#B7CC86" /></mesh>
          <Flagella tSec={tSec} seed={seed} />
        </group>
      );
    }

    case "dna-helix":
      return (
        <group position={[0, 1.6 + bob, 0]} rotation={[0.12, tSec * 0.45 + seed, 0.14]}>
          <mesh geometry={dnaStrandGeometry(0)} castShadow><Flesh color={c ?? "#3E8FCB"} glow={0.12} roughness={0.4} /></mesh>
          <mesh geometry={dnaStrandGeometry(1)} castShadow><Flesh color="#C9527C" glow={0.12} roughness={0.4} /></mesh>
          <mesh geometry={dnaRungGeometry()} castShadow><meshStandardMaterial {...made("matte")} vertexColors roughness={0.5} /></mesh>
        </group>
      );

    case "neuron": {
      const body = c ?? "#C9A26B";
      // The signal starts at the cell body, runs down the axon, then the cell rests before the next one.
      const u = (tSec * 0.55 + Math.abs(seed) * 0.17) % 1.35;
      const live = u < 1 ? Math.min(1, u / 0.06, (1 - u) / 0.06) : 0;
      const at = axonCurve().getPointAt(Math.min(1, u));
      return (
        <group position={[-0.45, 1.45 + bob, 0]} rotation={[0, Math.sin(tSec * 0.35 + seed) * 0.12, 0]}>
          <mesh geometry={neuronGeometry()} castShadow><Flesh color={body} glow={0.12} /></mesh>
          <mesh geometry={somaGeometry()} position={[-0.6, 0, 0]} castShadow><Flesh color={body} glow={0.12} /></mesh>
          <mesh position={[-0.6, 0, 0.17]}><sphereGeometry args={[0.1, 20, 14]} /><Flesh color="#7A4B2C" glow={0.1} /></mesh>
          <mesh geometry={myelinGeometry()} castShadow><Flesh color="#EFE3C8" glow={0.05} /></mesh>
          {live > 0 && ([[0.8, "#FFC94D", 0.75], [0.3, "#FFF7DC", 1]] as const).map(([size, col, op]) => (
            <sprite key={size} position={[at.x, at.y, at.z + 0.12]} scale={[size, size, 1]}>
              <spriteMaterial map={getGlowTexture()} color={col} transparent opacity={op * live} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
            </sprite>
          ))}
        </group>
      );
    }

    case "cell": {
      const skin = c ?? "#7FB6D9";
      return (
        <group position={[0, 1.45 + bob, 0]} rotation={[0.1, Math.sin(tSec * 0.25 + seed) * 0.5, 0]}>
          {/* Nucleus with its nucleolus inside */}
          <mesh position={[-0.12, 0.08, 0.02]}><sphereGeometry args={[0.13, 24, 16]} /><Flesh color="#4B2E83" glow={0.2} /></mesh>
          <mesh position={[-0.1, 0.06, 0]} renderOrder={1}><sphereGeometry args={[0.32, 40, 28]} /><meshStandardMaterial color="#8268BE" roughness={0.4} transparent opacity={0.6} depthWrite={false} /></mesh>
          <mesh geometry={membranesGeometry()}><Flesh color="#FFFFFF" painted glow={0} /></mesh>
          {MITOCHONDRIA.map(([x, y, z, r], i) => (
            <group key={i} position={[x + Math.sin(tSec * 0.4 + i) * 0.015, y, z]} rotation={[0.3, i * 0.9, r]}>
              <mesh><capsuleGeometry args={[0.07, 0.17, 10, 20]} /><Flesh color="#C8553D" /></mesh>
              {[-0.07, 0, 0.07].map(k => <mesh key={k} position={[0, k, 0]} rotation={[Math.PI / 2, 0.25, 0]}><torusGeometry args={[0.069, 0.009, 6, 24]} /><Flesh color="#E9A08C" /></mesh>)}
            </group>
          ))}
          {Array.from({ length: 40 }, (_, i) => {
            const a = hash3(i, 1, 8) * 6.28, y = hash3(i, 2, 8) * 2 - 1, r = 0.5 + hash3(i, 3, 8) * 0.33, q = Math.sqrt(1 - y * y) * r;
            return <mesh key={i} position={[Math.cos(a) * q, y * r, Math.sin(a) * q]}><sphereGeometry args={[i % 7 ? 0.014 : 0.05, 12, 8]} /><Flesh color={i % 7 ? "#6E5A86" : "#9CC58A"} /></mesh>;
          })}
          <mesh renderOrder={2} scale={[1.02, 0.96, 0.98]}><sphereGeometry args={[0.92, 56, 40]} /><RimSkin color={skin} core={0.14} rim={0.95} power={2} /></mesh>
        </group>
      );
    }

    default:
      return <AnatomyProp3D prop={prop} tSec={tSec} />;
  }
};

/** Position and tilt of each mitochondrion. */
const MITOCHONDRIA: Array<[number, number, number, number]> = [[0.42, 0.34, 0.12, 0.6], [-0.5, -0.36, 0.2, -0.7], [0.1, -0.56, 0.12, 1.4], [0.16, 0.58, -0.1, 1.1], [-0.62, 0.32, -0.12, 0.3]];
