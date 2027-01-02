import { made } from "./realistic/made";
import React from "react";
import * as THREE from "three";
import type { Prop3dSpec, UnderwaterPropType } from "../../src/script/scriptJson.js";
import { loftWing } from "../lib/scienceShapes";
import { getBoatHullGeometry, hullDeckY, sampleHullBeam } from "../lib/geo/hull";
import { RimSkin, cached, useLiveGeometry } from "./scienceMaterials";
import { getGlowTexture } from "./spaceMaterials";
import { getOctopusSkinTexture, getShipwreckWoodTexture } from "./underwaterMaterials";
import {
  LURE,
  VENT_MOUTHS,
  anemoneGeometry,
  anglerGeometry,
  bellGeometry,
  brainCoralGeometry,
  branchCoralGeometry,
  carapaceGeometry,
  fangsGeometry,
  finGeometry,
  flipperGeometry,
  hindFlipperGeometry,
  jellyTrailGeometry,
  kelpGeometry,
  mantaGeometry,
  octopusArmsGeometry,
  reefRockGeometry,
  rodGeometry,
  tubeWormGeometry,
  ventGeometry,
} from "./seaShapes";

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

type SeaProps = { color?: string; tSec: number; seed: number };

const Skin: React.FC<{ color: string; painted?: boolean; roughness?: number; both?: boolean }> = ({ color, painted = false, roughness = 0.6, both = false }) => (
  <meshStandardMaterial {...made("matte")} color={color} vertexColors={painted} roughness={roughness} metalness={0} side={both ? THREE.DoubleSide : THREE.FrontSide} />
);

/** Additive light ignores fog; otherwise it adds the water colour as a flat card. */
const Glow: React.FC<{ size: number; color: string; opacity: number }> = ({ size, color, opacity }) => (
  <sprite scale={[size, size, 1]}>
    <spriteMaterial map={getGlowTexture()} color={color} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
  </sprite>
);

/** Headlight beam along +X that thins out with distance and has soft edges. */
const LightBeam: React.FC = () => {
  const uniforms = React.useMemo(() => ({ uColor: { value: new THREE.Color("#FFF0C2") } }), []);
  return (
    <mesh position={[1.5, -0.15, 0]} rotation={[0, 0, Math.PI / 2 - 0.1]}>
      <coneGeometry args={[0.7, 3, 40, 1, true]} />
      <shaderMaterial
        uniforms={uniforms} transparent depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending}
        vertexShader={`varying vec2 vUv; varying vec3 vN; varying vec3 vP; void main() { vUv = uv; vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * p; }`}
        fragmentShader={`uniform vec3 uColor; varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main() {
  float face = abs(dot(normalize(vN), normalize(vP)));
  gl_FragColor = vec4(uColor, pow(vUv.y, 2.2) * pow(face, 1.6) * 0.32);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`}
      />
    </mesh>
  );
};

const Jellyfish: React.FC<SeaProps> = ({ color = "#D9A2D8", tSec, seed }) => {
  // One quick squeeze, then a slow glide while the bell reopens. Each squeeze pushes it upward.
  const beat = tSec * 0.62 + seed * 0.2, p = beat - Math.floor(beat);
  const squeeze = p < 0.24 ? 0.5 - 0.5 * Math.cos((p / 0.24) * Math.PI) : 0.5 + 0.5 * Math.cos(((p - 0.24) / 0.76) * Math.PI);
  const rise = 0.13 * Math.sin((p - 0.33) * Math.PI * 2);
  const outer = useLiveGeometry(() => bellGeometry(squeeze), [squeeze]);
  const inner = useLiveGeometry(() => bellGeometry(squeeze, true), [squeeze]);
  const trail = React.useMemo(() => jellyTrailGeometry(tSec, squeeze, seed), [tSec, squeeze, seed]);
  React.useEffect(() => () => { trail.fine.dispose(); trail.arms.dispose(); }, [trail]);
  return (
    <group position={[0, 2.05 + rise, 0]} rotation={[0.16, tSec * 0.06 + seed, 0.1]}>
      <mesh geometry={trail.arms} renderOrder={1}><meshStandardMaterial color="#F2D7E6" emissive={color} emissiveIntensity={0.15} roughness={0.5} transparent opacity={0.62} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <mesh geometry={trail.fine} renderOrder={1}><meshBasicMaterial color="#F0DCEB" transparent opacity={0.6} depthWrite={false} /></mesh>
      {/* Four horseshoe-shaped organs that show through the bell */}
      {[0, 1, 2, 3].map(k => (
        <group key={k} rotation={[0, (k * Math.PI) / 2 + 0.5, 0]}>
          <mesh position={[0.18 * (1 - squeeze * 0.2), 0.3 + squeeze * 0.06, 0]} rotation={[-Math.PI / 2, 0, -Math.PI * 0.75]}><torusGeometry args={[0.095, 0.02, 10, 26, Math.PI * 1.5]} /><meshBasicMaterial color="#F6E3EE" transparent opacity={0.75} /></mesh>
        </group>
      ))}
      <mesh geometry={inner} renderOrder={2}><RimSkin color={color} core={0.12} rim={0.5} power={1.4} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={outer} renderOrder={3}><RimSkin color={color} core={0.2} rim={0.95} power={1.7} /></mesh>
    </group>
  );
};

const Octopus: React.FC<SeaProps> = ({ color = "#B5563A", tSec, seed }) => {
  const limbs = React.useMemo(() => octopusArmsGeometry(tSec, seed), [tSec, seed]);
  React.useEffect(() => () => { limbs.arms.dispose(); limbs.suckers.dispose(); }, [limbs]);
  const skin = getOctopusSkinTexture(color);
  // The mantle swells and shrinks as it breathes.
  const breath = 1 + Math.sin(tSec * 2.1 + seed) * 0.035;
  const mat = <meshStandardMaterial {...made("matte")} color={skin ? "#FFFFFF" : color} map={skin ?? undefined} bumpMap={skin ?? undefined} bumpScale={0.6} roughness={0.5} />;
  return (
    <group position={[0, 1.55 + Math.sin(tSec * 0.8 + seed) * 0.06, 0]} rotation={[0.05, Math.sin(tSec * 0.4 + seed) * 0.2 + 0.3, 0]}>
      <mesh position={[0, 0.42, -0.16]} rotation={[-0.42, 0, 0]} scale={[0.86 * breath, 1.22, 0.92 * breath]} castShadow><sphereGeometry args={[0.4, 48, 32]} />{mat}</mesh>
      <mesh position={[0, 0.03, 0]} scale={[1, 0.95, 0.95]} castShadow><sphereGeometry args={[0.27, 40, 28]} />{mat}</mesh>
      {[-1, 1].map(s => (
        <group key={s} position={[s * 0.19, 0.14, 0.13]} rotation={[0, s * 0.75, 0]}>
          <mesh><sphereGeometry args={[0.095, 28, 20]} />{mat}</mesh>
          <mesh position={[0, 0.01, 0.045]}><sphereGeometry args={[0.068, 28, 20]} /><meshStandardMaterial {...made("glass")} color="#D9B65A" roughness={0.15} /></mesh>
          <mesh position={[0, 0.01, 0.106]} scale={[1, 0.32, 0.3]}><sphereGeometry args={[0.036, 20, 12]} /><meshStandardMaterial {...made("glass")} color="#0B0B0D" roughness={0.1} /></mesh>
        </group>
      ))}
      <mesh geometry={limbs.arms} castShadow><meshStandardMaterial {...made("matte")} color={color} roughness={0.5} /></mesh>
      <mesh geometry={limbs.suckers}><Skin color="#EBCDB4" /></mesh>
    </group>
  );
};

const SeaTurtle: React.FC<SeaProps> = ({ color, tSec, seed }) => {
  const left = useLiveGeometry(() => flipperGeometry(-1, tSec, seed), [tSec, seed]);
  const right = useLiveGeometry(() => flipperGeometry(1, tSec, seed), [tSec, seed]);
  const limb = "#6E6A4C";
  return (
    <group position={[0, 1.55 - Math.sin(tSec * 2 + seed - 0.6) * 0.05, 0]} rotation={[0.34, 0.35, 0.08]}>
      <mesh geometry={carapaceGeometry()} castShadow receiveShadow><Skin color={color ?? "#FFFFFF"} painted roughness={0.45} /></mesh>
      <mesh position={[0.86, 0.0, 0]} rotation={[0, 0, -0.15]} scale={[1.5, 0.8, 0.85]} castShadow><sphereGeometry args={[0.13, 28, 18]} /><Skin color="#8B8560" /></mesh>
      <mesh position={[1.06, 0.03, 0]} scale={[1.15, 0.92, 0.88]} castShadow><sphereGeometry args={[0.155, 32, 22]} /><Skin color={limb} /></mesh>
      <mesh position={[1.2, -0.01, 0]} rotation={[0, 0, -Math.PI / 2 - 0.35]} scale={[0.85, 1, 0.75]}><coneGeometry args={[0.09, 0.13, 20]} /><Skin color="#4C4733" /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[1.12, 0.07, s * 0.118]}><sphereGeometry args={[0.03, 18, 12]} /><meshStandardMaterial {...made("glass")} color="#0A0A0B" roughness={0.08} /></mesh>)}
      <mesh geometry={right} position={[0.5, -0.03, 0.34]} castShadow><Skin color={limb} /></mesh>
      <mesh geometry={left} position={[0.5, -0.03, -0.34]} castShadow><Skin color={limb} /></mesh>
      {([1, -1] as const).map(s => <mesh key={s} geometry={hindFlipperGeometry(s)} position={[-0.66, -0.03, s * 0.2]} rotation={[Math.sin(tSec + seed) * 0.12, 0, 0]} castShadow><Skin color={limb} /></mesh>)}
      <mesh position={[-0.86, -0.02, 0]} rotation={[0, 0, Math.PI / 2]}><coneGeometry args={[0.045, 0.16, 12]} /><Skin color={limb} /></mesh>
    </group>
  );
};

const MantaRay: React.FC<SeaProps> = ({ color = "#2B3440", tSec, seed }) => {
  const body = useLiveGeometry(() => {
    const g = mantaGeometry(tSec, seed), n = g.attributes.normal as THREE.BufferAttribute, p = g.attributes.position as THREE.BufferAttribute;
    // Dark back, white belly, and the pale shoulder patches.
    const col = new Float32Array(p.count * 3), top = new THREE.Color(color), belly = new THREE.Color("#E3E6E4"), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const z = Math.abs(p.getZ(i)), x = p.getX(i);
      const patch = n.getY(i) > 0 ? Math.exp(-(((x - 0.24 + z * 0.25) / 0.1) ** 2) - ((z - 0.36) / 0.17) ** 2) * 0.75 : 0;
      c.copy(top).lerp(belly, Math.max(patch, THREE.MathUtils.smoothstep(-n.getY(i), 0.05, 0.4)));
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, [tSec, seed, color]);
  const tail = Math.sin(tSec * 1.1 + seed) * 0.06;
  return (
    <group position={[0, 1.7 - Math.sin(tSec * 1.7 + seed) * 0.05, 0]} rotation={[0.42, 0.5, 0.1]}>
      <mesh geometry={body} castShadow receiveShadow><Skin color="#FFFFFF" painted roughness={0.7} /></mesh>
      {([1, -1] as const).map(s => (
        <group key={s}>
          {/* Paired head fins that steer food into the mouth */}
          <mesh geometry={hornGeometry()} position={[0.54, 0, s * 0.17]} rotation={[s * 0.5, -s * 0.18, -0.12]} castShadow><Skin color={color} /></mesh>
          <mesh position={[0.5, 0.03, s * 0.245]}><sphereGeometry args={[0.032, 16, 12]} /><meshStandardMaterial {...made("glass")} color="#0A0A0B" roughness={0.1} /></mesh>
        </group>
      ))}
      <mesh position={[-1.2, 0.02, tail]} rotation={[0, tail, Math.PI / 2]}><cylinderGeometry args={[0.024, 0.005, 1.4, 10]} /><Skin color={color} /></mesh>
    </group>
  );
};
const hornGeometry = () => cached("manta-horn", () => loftWing(u => ({ center: [0.04 + u * 0.05, -u * 0.05, u * 0.1 - 0.05], chord: 0.36 - Math.abs(u - 0.5) * 0.2, thick: 0.05 * Math.sin(Math.PI * (0.08 + u * 0.84)) + 0.006 }), 10, 12));

const Anglerfish: React.FC<SeaProps> = ({ color, tSec, seed }) => {
  const wag = Math.sin(tSec * 2.6 + seed), twitch = Math.sin(tSec * 1.7 + seed) * 0.05 + Math.sin(tSec * 5.1) * 0.015;
  const light = 0.8 + 0.2 * Math.sin(tSec * 1.9 + seed);
  return (
    <group position={[0, 1.45 + Math.sin(tSec * 0.9 + seed) * 0.05, 0]} rotation={[0.05, -0.5 + wag * 0.03, 0]}>
      <mesh geometry={anglerGeometry()} castShadow receiveShadow><Skin color={color ?? "#FFFFFF"} painted roughness={0.55} /></mesh>
      <mesh geometry={fangsGeometry()}><meshStandardMaterial {...made("ceramic")} color="#EFF2E6" emissive="#9FB4B0" emissiveIntensity={0.06} roughness={0.2} /></mesh>
      {[-1, 1].map(s => (
        <group key={s} position={[0.33, 0.24, s * 0.225]}>
          <mesh><sphereGeometry args={[0.055, 20, 14]} /><meshStandardMaterial {...made("glass")} color="#A9B9B4" roughness={0.15} /></mesh>
          <mesh position={[0.02, 0.005, s * 0.03]}><sphereGeometry args={[0.034, 16, 12]} /><meshStandardMaterial {...made("glass")} color="#08090A" roughness={0.05} /></mesh>
        </group>
      ))}
      <group position={[-0.74, 0.03, 0]} rotation={[0, wag * 0.35, 0]}><mesh geometry={finGeometry("tail", [0, 0, 0], Math.PI - 0.65, Math.PI + 0.65, 0.42, 9)} castShadow><Skin color="#FFFFFF" painted both /></mesh></group>
      <mesh geometry={finGeometry("dorsal", [-0.4, 0.2, 0], 1.75, 2.75, 0.32, 6)}><Skin color="#FFFFFF" painted both /></mesh>
      <mesh geometry={finGeometry("anal", [-0.42, -0.14, 0], -2.75, -1.9, 0.27, 5)}><Skin color="#FFFFFF" painted both /></mesh>
      {[-1, 1].map(s => <group key={s} position={[-0.12, -0.1, s * 0.37]} rotation={[0, s * (0.75 + Math.sin(tSec * 3.4 + s) * 0.25), 0]}><mesh geometry={finGeometry("pectoral", [0, 0, 0], Math.PI - 0.5, Math.PI + 0.6, 0.28, 6)}><Skin color="#FFFFFF" painted both /></mesh></group>)}
      {/* The rod bends from its base, so the lure never leaves it */}
      <group position={[0.2, 0.42, 0]} rotation={[0, 0, twitch]}>
        <group position={[-0.2, -0.42, 0]}>
          <mesh geometry={rodGeometry()}><Skin color="#5D4A3E" /></mesh>
          <group position={LURE}>
            <mesh scale={[0.85, 1.15, 0.85]}><sphereGeometry args={[0.062, 20, 14]} /><meshBasicMaterial color="#DDFBFF" fog={false} /></mesh>
            <Glow size={0.95} color="#5FC9F2" opacity={0.75 * light} />
            <pointLight intensity={2.6 * light} distance={5} color="#8FDDF5" />
          </group>
        </group>
      </group>
    </group>
  );
};

const CoralReef: React.FC<SeaProps> = ({ color = "#E08A78", tSec }) => {
  const anemone = useLiveGeometry(() => anemoneGeometry(tSec), [tSec]);
  const sway = Math.sin(tSec * 0.9) * 0.035;
  return (
    <group>
      <mesh geometry={reefRockGeometry()} position={[0, 0.12, 0]} castShadow receiveShadow><Skin color="#FFFFFF" painted roughness={0.95} /></mesh>
      <mesh geometry={branchCoralGeometry(1)} position={[-0.42, 0.42, 0.22]} scale={1.05} castShadow><Skin color={color} painted roughness={0.75} /></mesh>
      <mesh geometry={branchCoralGeometry(2)} position={[0.12, 0.5, -0.12]} rotation={[0, 1, 0]} scale={1.15} castShadow><Skin color="#C9A45C" painted roughness={0.75} /></mesh>
      <mesh geometry={branchCoralGeometry(3)} position={[0.86, 0.2, 0.16]} rotation={[0, 2, 0]} scale={0.8} castShadow><Skin color="#9B7FB8" painted roughness={0.75} /></mesh>
      <mesh geometry={branchCoralGeometry(4, true)} position={[-0.72, 0.36, -0.2]} rotation={[sway, 0.35, sway]} scale={1.15} castShadow><Skin color="#A6466E" roughness={0.8} /></mesh>
      <mesh geometry={brainCoralGeometry()} position={[0.42, 0.42, 0.42]} castShadow receiveShadow><Skin color="#9AA25E" painted roughness={0.8} /></mesh>
      <mesh geometry={brainCoralGeometry()} position={[-0.92, 0.12, 0.42]} rotation={[0, 2, 0]} scale={0.62} castShadow><Skin color="#B98B5A" painted roughness={0.8} /></mesh>
      <mesh geometry={anemone} position={[-0.02, 0.42, 0.62]} castShadow><Skin color="#FFFFFF" painted roughness={0.45} /></mesh>
    </group>
  );
};

const KelpForest: React.FC<SeaProps> = ({ color = "#6E6A2A", tSec, seed }) => {
  const geo = useLiveGeometry(() => kelpGeometry(tSec, seed, color), [tSec, seed, color]);
  return <mesh geometry={geo} castShadow receiveShadow><Skin color="#FFFFFF" painted roughness={0.45} both /></mesh>;
};

/** Old wooden ship lying on its side, half buried, with holes, snapped masts and coral growth. */
const Shipwreck: React.FC<SeaProps> = ({ color = "#6B5642" }) => {
  const wood = getShipwreckWoodTexture(color);
  const L = 3.5, H = 1.35, B = 1.15, deck = hullDeckY("galleon", H);
  const timber = <meshStandardMaterial {...made("wood")} color="#5A4939" roughness={0.95} />;
  return (
    <group position={[0, -0.3, 0]} rotation={[0.42, 0.28, -0.1]}>
      <mesh geometry={getBoatHullGeometry({ style: "galleon", length: L, height: H, beam: B, hollow: true })} castShadow receiveShadow>
        <meshStandardMaterial {...made("wood")} color={wood ? "#FFFFFF" : color} map={wood ?? undefined} bumpMap={wood ?? undefined} bumpScale={1.2} roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      {/* Breaches in the planking, with the ribs showing across them */}
      {([[-0.42, 0.72, 0.2, 0.1], [0.5, 0.7, 0.13, 0.08], [-1.2, 1.02, 0.1, 0.09]] as const).map(([x, y, w, h], i) => (
        <group key={i} position={[x, y, sampleHullBeam("galleon", L, B, x, y / H) - 0.025]}>
          <mesh geometry={breachGeometry(i)} scale={[w, h, 0.035]}><meshStandardMaterial {...made("wood")} color="#0C1418" roughness={1} /></mesh>
          {[-0.4, 0.4].map(k => <mesh key={k} position={[k * w, 0, 0.02]} rotation={[0, 0, k * 0.12]}><boxGeometry args={[0.028, h * 1.5, 0.02]} />{timber}</mesh>)}
        </group>
      ))}
      <mesh position={[0.1, deck + 0.62, 0]} rotation={[0, 0, 0.09]} castShadow><cylinderGeometry args={[0.045, 0.075, 1.4, 14]} />{timber}</mesh>
      <mesh position={[0.05, deck + 1.0, 0.02]} rotation={[0.2, 0.25, 1.38]} castShadow><cylinderGeometry args={[0.022, 0.034, 1.0, 10]} />{timber}</mesh>
      <mesh position={[-0.95, deck + 0.42, 0]} rotation={[0, 0, -0.16]} castShadow><cylinderGeometry args={[0.04, 0.06, 0.62, 12]} />{timber}</mesh>
      {/* The snapped mast top lies across the deck */}
      <mesh position={[0.85, deck + 0.42, 0.25]} rotation={[0.35, 0.5, 1.2]} castShadow><cylinderGeometry args={[0.025, 0.045, 1.3, 12]} />{timber}</mesh>
      <mesh position={[L / 2 - 0.02, H * 0.96, 0]} rotation={[0, 0, -1.15]} castShadow><cylinderGeometry args={[0.022, 0.05, 0.85, 12]} />{timber}</mesh>
      {([[-0.75, 0.98, 0.5, 0.42, "#C98A72", 1], [0.25, 0.94, 0.52, 0.34, "#A7A25C", 2], [1.12, 1.0, 0.36, 0.36, "#B77A8E", 3]] as const).map(([x, y, z, s, col, k]) => (
        <mesh key={k} geometry={branchCoralGeometry(k)} position={[x, y, z]} rotation={[-0.35, k, 0]} scale={s} castShadow><Skin color={col} painted roughness={0.8} /></mesh>
      ))}
    </group>
  );
};
const breachGeometry = (k: number) => cached(`breach:${k}`, () => {
  const s = new THREE.Shape();
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2, r = 0.72 + 0.34 * Math.abs(Math.sin(i * 2.7 + k * 1.9));
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
});

/** Black smoker. Its water is over 350 °C but does not glow; the "smoke" is dark mineral grains. */
const HydrothermalVent: React.FC<SeaProps> = ({ color, tSec, seed }) => {
  const worms = useLiveGeometry(() => tubeWormGeometry(tSec), [tSec]);
  return (
    <group>
      <mesh geometry={ventGeometry()} castShadow receiveShadow><Skin color={color ?? "#FFFFFF"} painted roughness={0.95} /></mesh>
      <mesh geometry={worms} castShadow><Skin color="#FFFFFF" painted /></mesh>
      {VENT_MOUTHS.flatMap(([m, k], v) => Array.from({ length: 34 }, (_, i) => {
        // Billows leave the mouth fast and thin, then slow, spread and drift.
        const u = (tSec * 0.2 + i / 34 + v * 0.31 + Math.abs(seed) * 0.1) % 1, id = i + v * 40;
        const y = m[1] + (1 - (1 - u) ** 1.7) * 2.7 * k, spread = u ** 1.2;
        const size = (0.42 + spread * 1.25) * (0.6 + 0.4 * k);
        return (
          <sprite key={`${v}-${i}`} position={[m[0] + Math.sin(id * 2.4 + u * 5) * 0.16 * spread + spread * 0.35, y, m[2] + Math.cos(id * 1.7) * 0.12 * spread]} scale={[size, size, 1]}>
            <spriteMaterial map={getGlowTexture()} color={id % 3 ? "#14181B" : "#2C3236"} transparent opacity={0.7 * Math.min(1, u * 14) * (1 - u) ** 0.9} depthWrite={false} fog={false} />
          </sprite>
        );
      }))}
    </group>
  );
};

/** Sea creatures and seabed features. */
export const UnderwaterProp3D: React.FC<{ prop: Prop3dSpec; tSec: number }> = ({ prop, tSec }) => {
  const c = prop.color;
  const seed = prop.x * 1.7 + prop.z * 2.3 + (prop.y ?? 0) * 1.1;
  const swimBob = Math.sin(tSec * 0.8 + seed) * 0.06;
  const same = { color: c, tSec, seed };

  if (prop.type === "jellyfish") return <Jellyfish {...same} />;
  if (prop.type === "octopus") return <Octopus {...same} />;
  if (prop.type === "sea-turtle") return <SeaTurtle {...same} />;
  if (prop.type === "manta-ray") return <MantaRay {...same} />;
  if (prop.type === "anglerfish") return <Anglerfish {...same} />;
  if (prop.type === "coral-reef") return <CoralReef {...same} />;
  if (prop.type === "kelp-forest") return <KelpForest {...same} />;
  if (prop.type === "shipwreck") return <Shipwreck {...same} />;
  if (prop.type === "hydrothermal-vent") return <HydrothermalVent {...same} />;

  if (prop.type === "submarine") {
    const hullCol = c ?? "#EAB308";
    return (
      <group position={[0, 1.55 + swimBob * 0.65, 0]} rotation={[0.04, 0, Math.sin(tSec * 0.9 + seed) * 0.04]}>
        {/* Main yellow/titanium cylindrical pressure hull */}
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <capsuleGeometry args={[0.48, 1.15, 14, 24]} />
          <meshStandardMaterial {...made("metal")} color={hullCol} roughness={0.34} metalness={0.25} />
        </mesh>
        {/* Front hemispherical acrylic viewport dome + warm cabin glow */}
        <mesh position={[0.84, 0.02, 0]}>
          <sphereGeometry args={[0.38, 22, 16]} />
          <meshStandardMaterial color="#0EA5E9" emissive="#FDE68A" emissiveIntensity={0.48} roughness={0.08} metalness={0.35} transparent opacity={0.82} />
        </mesh>
        {/* Conning tower / hatch */}
        <mesh position={[0.05, 0.58, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.28, 0.42, 16]} />
          <meshStandardMaterial {...made("metal")} color={hullCol} roughness={0.36} metalness={0.25} />
        </mesh>
        {[-0.36, 0.36].flatMap(sz => [-0.42, 0.42].map(sx => (
          <mesh key={`${sz}${sx}`} position={[sx, -0.47, sz * 0.93]} rotation={[sz > 0 ? -0.3 : 0.3, 0, 0]}><cylinderGeometry args={[0.025, 0.025, 0.24, 10]} /><meshStandardMaterial {...made("metal")} color="#334155" roughness={0.45} metalness={0.5} /></mesh>
        )))}
        {/* Bottom skids */}
        {[-0.36, 0.36].map((sz, i) => (
          <mesh key={i} position={[0, -0.56, sz]}>
            <boxGeometry args={[1.35, 0.07, 0.08]} />
            <meshStandardMaterial {...made("metal")} color="#334155" roughness={0.45} metalness={0.68} />
          </mesh>
        ))}
        {/* Tail cone, cross fins, ring guard and spinning propeller */}
        <mesh position={[-1.13, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.09, 0.34, 0.42, 28]} />
          <meshStandardMaterial {...made("metal")} color={hullCol} roughness={0.36} metalness={0.3} />
        </mesh>
        {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map(r => (
          <mesh key={r} position={[-1.2, Math.sin(r) * 0.27, Math.cos(r) * 0.27]} rotation={[-r, 0, 0]} castShadow>
            <boxGeometry args={[0.24, 0.03, 0.34]} />
            <meshStandardMaterial {...made("metal")} color={hullCol} roughness={0.4} metalness={0.3} />
          </mesh>
        ))}
        <mesh position={[-1.42, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.36, 0.028, 10, 48]} />
          <meshStandardMaterial {...made("metal")} color="#39434F" roughness={0.45} metalness={0.5} />
        </mesh>
        <group position={[-1.42, 0, 0]} rotation={[tSec * 9, 0, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.055, 0.07, 0.16, 16]} /><meshStandardMaterial {...made("metal")} color="#8A6A35" roughness={0.35} metalness={0.7} /></mesh>
          {[0, 1, 2, 3].map(bi => (
            <group key={bi} rotation={[(bi * Math.PI) / 2, 0, 0]}>
              <mesh position={[0, 0.18, 0]} rotation={[0, 0.65, 0]} scale={[0.02, 0.15, 0.075]}>
                <sphereGeometry args={[1, 16, 12]} />
                <meshStandardMaterial {...made("metal")} color="#A8813F" roughness={0.3} metalness={0.7} />
              </mesh>
            </group>
          ))}
        </group>
        {/* Dual volumetric translucent underwater headlight cones */}
        {[-0.24, 0.24].map((lz, i) => (
          <group key={i} position={[1.05, -0.18, lz]}>
            <mesh>
              <sphereGeometry args={[0.065, 10, 8]} />
              <meshBasicMaterial color="#FEF9C3" />
            </mesh>
            <LightBeam />
          </group>
        ))}
        <pointLight position={[1.3, -0.1, 0]} intensity={1.5} distance={14} color="#FEF3C7" />
      </group>
    );
  }

  return null;
};
