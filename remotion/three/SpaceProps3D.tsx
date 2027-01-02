import { made } from "./realistic/made";
import React, { useMemo } from "react";
import * as THREE from "three";
import type { Prop3dSpec, SpacePropType } from "../../src/script/scriptJson.js";
import { fbm3, hash3, loftWing, sculptSphere, type V3 } from "../lib/scienceShapes";
import { AccretionGas, Atmosphere, PlanetRing, SunSurface, cached } from "./scienceMaterials";
import { RealisticAsteroid, RealisticBlackHole, RealisticComet, RealisticMoon, RealisticNebula, RealisticPlanet, RealisticSun } from "./realistic/Cosmos";
import { RealisticSpaceship, RealisticSpaceStation } from "./realistic/Space";
import { BalloonUniverse, CmbSphere, CosmicWeb, Galaxy, GalaxyField, HorizonSphere, LightWave, ObservableUniverse } from "./DeepSpace3D";
import { useRenderStyle } from "./RenderStyleContext";
import {
  getCometTailTexture,
  getEarthCloudsTexture,
  getGlowTexture,
  getMoonSurfaceTexture,
  getNebulaTexture,
  getPlanetaryRingTexture,
  getPlanetTexture,
  getSolarPanelTexture,
  getSunSurfaceTexture,
  type PlanetStyle,
} from "./spaceMaterials";

const SPACE_PROP_SET = new Set<string>([
  "planet",
  "sun",
  "moon",
  "black-hole",
  "asteroid",
  "comet",
  "nebula-cloud",
  "spaceship",
  "space-station",
  "galaxy", "galaxy-field", "horizon-sphere", "cmb-sphere", "cosmic-web", "light-wave", "observable-universe", "balloon-universe",
] satisfies readonly SpacePropType[]);

export function isSpaceProp(type: Prop3dSpec["type"]): boolean {
  return SPACE_PROP_SET.has(type);
}

/** Turns a sphere so longitude `lon` (degrees) faces the default camera. */
const facing = (lon: number) => (-(lon + 90) * Math.PI) / 180;

/** Additive light must ignore fog, or it adds the fog colour as a visible haze card. */
const Glow: React.FC<{ size: number; color: string; opacity: number; position?: V3 }> = ({ size, color, opacity, position }) => (
  <sprite scale={[size, size, 1]} position={position}>
    <spriteMaterial map={getGlowTexture()} color={color} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
  </sprite>
);

/** Lumpy, cratered rock. */
const rockGeometry = (seed: number) => cached(`rock:${seed}`, () => {
  const pits = Array.from({ length: 16 }, (_, i) => {
    const y = hash3(i, seed, 2) * 2 - 1, a = hash3(i, seed, 3) * Math.PI * 2, q = Math.sqrt(1 - y * y);
    return { d: [Math.cos(a) * q, y, Math.sin(a) * q] as V3, r: 0.14 + hash3(i, seed, 4) ** 3 * 0.4 };
  });
  return sculptSphere(d => {
    let r = 0.78 + fbm3(d[0] * 1.4 + seed, d[1] * 1.4, d[2] * 1.4, 3) * 0.55 + (fbm3(d[0] * 7, d[1] * 7 + seed, d[2] * 7, 4) - 0.5) * 0.12;
    let shade = 0.75 + fbm3(d[0] * 9, d[1] * 9, d[2] * 9 + seed, 3) * 0.45;
    for (const p of pits) {
      const q = Math.acos(Math.min(1, d[0] * p.d[0] + d[1] * p.d[1] + d[2] * p.d[2])) / p.r;
      if (q < 1.6) {
        r += p.r * (q < 1 ? -0.26 + 0.36 * q ** 3 : 0.1 * Math.exp(-(((q - 1) / 0.25) ** 2)));
        if (q < 0.9) shade *= 0.82;
      }
    }
    return { p: [d[0] * r * 0.68, d[1] * r * 0.5, d[2] * r * 0.56], shade };
  }, [110, 72]);
});

const Planet: React.FC<{ prop: Prop3dSpec; tSec: number; seed: number }> = ({ prop, tSec, seed }) => {
  const c = prop.color;
  const style: PlanetStyle = prop.planetStyle ?? (prop.hasRing ? "ringed" : "earth");
  const map = useMemo(() => getPlanetTexture(style, c), [style, c]);
  const showRing = prop.hasRing ?? style === "ringed";
  const air = { earth: "#6FB4FF", mars: "#E8B08A", "gas-giant": "#F3DDB8", ringed: "#EBDDB4", ice: "#8CC8F5", exoplanet: c ?? "#B99AF0" }[style];
  const giant = style === "gas-giant" || style === "ringed" || style === "ice";
  const start = facing({ earth: 20, mars: -75, "gas-giant": 28, ringed: 0, ice: -20, exoplanet: 0 }[style]);
  const spin = tSec * (giant ? 0.09 : 0.06) + seed;
  return (
    <group position={[0, 1.45, 0]} rotation={[0.16, 0, style === "earth" ? -0.41 : -0.2]}>
      {/* Fast-spinning gas giants bulge at the equator */}
      <mesh rotation={[0, start + spin, 0]} scale={[1, giant ? 0.94 : 1, 1]} castShadow receiveShadow>
        <sphereGeometry args={[0.92, 64, 48]} />
        <meshStandardMaterial {...made("rock")} map={map ?? undefined} color={map ? "#FFFFFF" : (c ?? "#2A5CA8")} roughness={0.92} metalness={0} envMapIntensity={0.25} />
      </mesh>
      {style === "earth" && (
        <mesh rotation={[0, start + spin * 1.12, 0]}>
          <sphereGeometry args={[0.932, 64, 48]} />
          <meshStandardMaterial map={getEarthCloudsTexture() ?? undefined} transparent roughness={1} envMapIntensity={0.25} depthWrite={false} />
        </mesh>
      )}
      <Atmosphere radius={0.92} color={air} strength={style === "mars" ? 0.45 : giant ? 0.6 : 1.1} />
      {showRing && <PlanetRing map={getPlanetaryRingTexture()} planetRadius={0.92} />}
    </group>
  );
};

const NEWBORN_STARS: V3[] = [[-0.45, 0.18, 0.3], [0.35, -0.1, 0.25], [0.05, 0.45, 0.15], [-0.15, -0.35, 0.2], [0.8, 0.3, 0.1], [-0.95, -0.12, 0.2]];

const Nebula: React.FC<{ color: string; tSec: number; seed: number }> = ({ color, tSec, seed }) => (
  <group position={[0, 1.6, 0]}>
    {([[0, 0, -0.4, 5.2, 4], [-0.55, 0.25, 0, 3.8, 9], [0.7, -0.25, 0.3, 3.4, 15]] as const).map(([x, y, z, size, s], i) => (
      <sprite key={i} position={[x + Math.sin(tSec * 0.12 + i * 2 + seed) * 0.06, y, z]} scale={[size, size * 0.8, 1]}>
        <spriteMaterial map={getNebulaTexture(color, s)} rotation={tSec * 0.006 * (i - 1)} transparent opacity={0.75} depthWrite={false} fog={false} />
      </sprite>
    ))}
    {NEWBORN_STARS.map((p, i) => (
      <group key={i} position={p}>
        <mesh>
          <sphereGeometry args={[0.016 + (i % 3) * 0.006, 10, 8]} />
          <meshBasicMaterial color="#FFF8EC" fog={false} />
        </mesh>
        <Glow size={0.3 + (i % 3) * 0.12} color={i % 2 ? "#BFD8FF" : "#FFE3C4"} opacity={0.7} />
      </group>
    ))}
  </group>
);

const hullProfile = () => cached("ship-hull", () => {
  const pts = [[0, 1.45], [0.03, 1.42], [0.1, 1.25], [0.18, 0.95], [0.255, 0.5], [0.29, 0], [0.29, -0.6], [0.25, -0.86], [0.2, -0.9], [0, -0.9]];
  return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x!, y!)), 32);
});
const shipWing = (side: 1 | -1) => cached(`ship-wing:${side}`, () =>
  loftWing(u => ({ center: [-0.3 - u * 0.36, -0.08 + u * 0.03, side * (0.18 + u * 0.95)], chord: 1.15 - u * 0.75, thick: 0.1 - u * 0.075 }), 10, 16));

const Spaceship: React.FC<{ color: string; tSec: number; seed: number }> = ({ color, tSec, seed }) => {
  const realistic = useRenderStyle().look === "realistic";
  if (realistic) return <group position={[0, 1.45, 0]} rotation={[0.08, 0, Math.sin(tSec * 0.5 + seed) * 0.05]}><RealisticSpaceship color={color} tSec={tSec} /></group>;
  const flame = 1 + Math.sin(tSec * 31) * 0.05 + Math.sin(tSec * 47 + 1) * 0.04;
  const nozzles: Array<[number, number, number]> = [[0, 0.09, 0.085], [-0.1, -0.06, 0.085], [0.1, -0.06, 0.085]];
  return (
    <group position={[0, 1.45, 0]} rotation={[0.08, 0, Math.sin(tSec * 0.5 + seed) * 0.05]}>
      <mesh geometry={hullProfile()} rotation={[0, 0, -Math.PI / 2]} castShadow receiveShadow>
        <meshStandardMaterial {...made("brushed-metal")} color={color} roughness={0.42} metalness={0.25} />
      </mesh>
      {[-0.55, 0.05, 0.6].map(x => (
        <mesh key={x} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[x > 0.5 ? 0.244 : 0.291, 0.007, 6, 40]} />
          <meshStandardMaterial {...made("brushed-metal")} color="#64748B" roughness={0.5} metalness={0.5} />
        </mesh>
      ))}
      <mesh position={[0.72, 0.15, 0]} rotation={[0, 0, -0.24]} scale={[1.5, 0.62, 0.85]}>
        <sphereGeometry args={[0.15, 24, 16]} />
        <meshStandardMaterial {...made("glass")} color="#10273B" roughness={0.08} metalness={0.6} />
      </mesh>
      {([1, -1] as const).map(side => (
        <mesh key={side} geometry={shipWing(side)} castShadow receiveShadow>
          <meshStandardMaterial {...made("brushed-metal")} color="#AEB9C7" roughness={0.45} metalness={0.3} />
        </mesh>
      ))}
      {/* Tail fin rooted in the hull */}
      <mesh geometry={shipWing(1)} position={[-0.32, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.55, 0.9, 0.55]} castShadow>
        <meshStandardMaterial {...made("brushed-metal")} color="#B3261E" roughness={0.45} metalness={0.2} />
      </mesh>
      {nozzles.map(([z, y, r], i) => (
        <group key={i} position={[-0.98, y, z]}>
          <mesh rotation={[0, 0, -Math.PI / 2]}>
            <cylinderGeometry args={[r * 0.55, r, 0.2, 20, 1, true]} />
            <meshStandardMaterial {...made("brushed-metal")} color="#3B4351" roughness={0.35} metalness={0.8} side={THREE.DoubleSide} />
          </mesh>
          {([[1.3, 0.26, "#5FA8FF", 0.8], [0.8, 0.13, "#EAF6FF", 0.9]] as const).map(([len, wide, col, op]) => (
            <sprite key={len} position={[-0.22, 0, 0]} scale={[len * flame, wide, 1]}>
              <spriteMaterial map={getGlowTexture()} color={col} transparent opacity={op} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
            </sprite>
          ))}
        </group>
      ))}
      <Glow size={0.7 * flame} color="#9FD2FF" opacity={0.4} position={[-1.14, 0, 0]} />
    </group>
  );
};

/** ISS layout: one long truss, crew modules across its middle, wings of solar panels at both ends, white radiators. */
const SpaceStation: React.FC<{ color: string; tSec: number; seed: number }> = ({ color, tSec, seed }) => {
  const realistic = useRenderStyle().look === "realistic";
  if (realistic) return <group position={[0, 1.55, 0]} rotation={[0.55, 0.45 + tSec * 0.05 + seed, 0.1]}><RealisticSpaceStation color={color} /></group>;
  const panel = getSolarPanelTexture();
  const metal = <meshStandardMaterial {...made("brushed-metal")} color={color} roughness={0.45} metalness={0.3} />;
  return (
    <group position={[0, 1.55, 0]} rotation={[0.55, 0.45 + tSec * 0.05 + seed, 0.1]}>
      <mesh castShadow>
        <boxGeometry args={[3.3, 0.09, 0.09]} />
        <meshStandardMaterial {...made("brushed-metal")} color="#B8BFC9" roughness={0.5} metalness={0.4} />
      </mesh>
      {Array.from({ length: 16 }, (_, i) => (
        <mesh key={i} position={[-1.5 + i * 0.2, 0, 0]} rotation={[0, 0, 0.7]}>
          <boxGeometry args={[0.016, 0.13, 0.1]} />
          <meshStandardMaterial {...made("brushed-metal")} color="#7C8592" roughness={0.5} metalness={0.5} />
        </mesh>
      ))}
      {/* Pressurised modules, joined end to end */}
      {([[-0.62, 0.13, 0.5], [-0.08, 0.15, 0.5], [0.46, 0.14, 0.48], [0.88, 0.1, 0.3]] as const).map(([z, r, len], i) => (
        <group key={i} position={[0, -0.14, z]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow><cylinderGeometry args={[r, r, len, 28]} />{metal}</mesh>
          {[-1, 1].map(s => (
            <mesh key={s} position={[0, 0, (s * (len + 0.06)) / 2]} rotation={[(s * Math.PI) / 2, 0, 0]}><cylinderGeometry args={[r * 0.6, r, 0.07, 28]} />{metal}</mesh>
          ))}
        </group>
      ))}
      {[-0.32, 0.32].map(x => (
        <mesh key={x} position={[x, -0.14, 0.46]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.12, 0.12, 0.44, 24]} />{metal}</mesh>
      ))}
      <mesh position={[0, -0.32, -0.08]}>
        <sphereGeometry args={[0.075, 16, 12]} />
        <meshStandardMaterial {...made("glass")} color="#12283A" roughness={0.1} metalness={0.6} />
      </mesh>
      {[-0.5, 0.5].map(x => (
        <mesh key={x} position={[x, 0, -0.36]} castShadow>
          <boxGeometry args={[0.26, 0.012, 0.62]} />
          <meshStandardMaterial {...made("plastic")} color="#F1F4F7" roughness={0.6} />
        </mesh>
      ))}
      {/* Panel wings: each pair shares a mast fixed to the truss */}
      {[-1.55, -1.08, 1.08, 1.55].map(x => (
        <group key={x} position={[x, 0, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.016, 0.016, 2.5, 8]} /><meshStandardMaterial {...made("brushed-metal")} color="#D3D8DE" roughness={0.4} metalness={0.5} /></mesh>
          {[-0.7, 0.7].map(z => (
            <mesh key={z} position={[0, 0, z]} rotation={[0.0, Math.PI / 2, 0]} castShadow>
              <boxGeometry args={[1.08, 0.014, 0.38]} />
              <meshStandardMaterial {...made("glass")} map={panel ?? undefined} color={panel ? "#FFFFFF" : "#3457B0"} roughness={0.35} metalness={0.1} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
};

/** Outer-space props. Nothing here bobs: bodies in space only turn, drift or orbit. */
export const SpaceProp3D: React.FC<{ prop: Prop3dSpec; tSec: number; scenePct?: number | undefined }> = ({ prop, tSec, scenePct = 1 }) => {
  const c = prop.color;
  const seed = (prop.x * 1.9 + prop.z * 2.1 + (prop.y ?? 0) * 1.3) * 0.15;

  const realistic = useRenderStyle().look === "realistic";

  // The universe at large looks the same in both looks.
  const shown = prop.revealAtPct ? Math.min(1, Math.max(0, (scenePct - prop.revealAtPct) / 0.08)) : 1;
  const reachOn = prop.reach === undefined ? 0 : prop.reachAtPct === undefined ? 1 : Math.min(1, Math.max(0, (scenePct - prop.reachAtPct) / 0.12));
  const opened = prop.cutAtPct === undefined ? 1 : THREE.MathUtils.smoothstep(scenePct, prop.cutAtPct, prop.cutAtPct + 0.2);
  switch (prop.type) {
    case "galaxy": return <Galaxy color={c} tSec={tSec} seed={seed} />;
    case "galaxy-field": return <GalaxyField color={c} hollow={prop.hollow ?? 0} tSec={tSec} expand={prop.expand ?? 0} reach={prop.reach ?? 1} reachOn={reachOn} />;
    case "observable-universe": return <ObservableUniverse color={c} tSec={tSec} cut={(prop.cutaway ?? 1) * opened} reach={prop.reach ?? 1} reachOn={reachOn} />;
    case "balloon-universe": return <BalloonUniverse color={c} tSec={tSec} blown={THREE.MathUtils.clamp((scenePct - (prop.revealAtPct ?? 0)) / 0.3, 0, 1)} />;
    case "horizon-sphere": return <HorizonSphere color={c} tSec={tSec} shown={shown} />;
    case "cmb-sphere": return <CmbSphere tSec={tSec} shown={shown} />;
    case "cosmic-web": return <CosmicWeb color={c} tSec={tSec} expand={prop.expand ?? 0} />;
    case "light-wave": return <LightWave tSec={tSec} shown={shown} />;
  }

  if (realistic) {
    switch (prop.type) {
      case "planet": {
        const style = prop.planetStyle ?? (prop.hasRing ? "ringed" : "earth");
        return <RealisticPlanet style={style} color={c} ring={prop.hasRing ?? style === "ringed"} tSec={tSec} seed={seed} />;
      }
      case "sun": return <RealisticSun color={c} tSec={tSec} seed={seed} />;
      case "moon": return <RealisticMoon color={c} tSec={tSec} seed={seed} />;
      case "black-hole": return <RealisticBlackHole color={c} tSec={tSec} />;
      case "asteroid": return <RealisticAsteroid color={c} tSec={tSec} seed={seed} />;
      case "comet": return <RealisticComet color={c} tSec={tSec} />;
      case "nebula-cloud": return <RealisticNebula color={c} tSec={tSec} seed={seed} />;
    }
  }

  switch (prop.type) {
    case "planet":
      return <Planet prop={prop} tSec={tSec} seed={seed} />;
    case "sun":
      return (
        <group position={[0, 1.6, 0]}>
          <mesh rotation={[0, tSec * 0.04 + seed, 0]}>
            <sphereGeometry args={[1.05, 64, 48]} />
            <SunSurface map={getSunSurfaceTexture(c)} />
          </mesh>
          <Glow size={3.3} color="#FFD89A" opacity={0.75} />
          <Glow size={5.2 + Math.sin(tSec * 0.8 + seed) * 0.08} color={c ?? "#FFA63D"} opacity={0.38} />
          <pointLight position={[0, 0, 0.8]} intensity={2.2} distance={30} color="#FEF3C7" />
        </group>
      );
    case "moon": {
      const map = getMoonSurfaceTexture(c), height = getMoonSurfaceTexture(c, "height");
      return (
        <group position={[0, 1.45, 0]} rotation={[0.05, facing(0) + tSec * 0.03 + seed, 0]}>
          <mesh castShadow receiveShadow>
            <sphereGeometry args={[0.72, 64, 48]} />
            <meshStandardMaterial {...made("rock")} map={map ?? undefined} color={map ? "#FFFFFF" : (c ?? "#BDB8AE")} bumpMap={height ?? undefined} bumpScale={2.2} roughness={1} metalness={0} envMapIntensity={0.15} />
          </mesh>
        </group>
      );
    }
    case "black-hole": {
      const gas = c ?? "#FF8A2B";
      return (
        <group position={[0, 1.55, 0]} rotation={[0.2, 0, -0.16]}>
          <mesh>
            <sphereGeometry args={[0.6, 48, 32]} />
            <meshBasicMaterial color="#000000" fog={false} />
          </mesh>
          {/* Light from the far side of the disk, bent over and under the shadow */}
          <AccretionGas inner={0.6} outer={1.12} color={gas} tSec={tSec} billboard gain={0.95} />
          <AccretionGas inner={0.74} outer={2.2} color={gas} tSec={tSec} gain={1.25} />
          <Glow size={4.2} color={gas} opacity={0.14} />
        </group>
      );
    }
    case "asteroid":
      return (
        <group position={[0, 1.4, 0]}>
          <mesh geometry={rockGeometry(1)} rotation={[tSec * 0.12 + seed, tSec * 0.2 + seed, 0.3]} castShadow receiveShadow>
            <meshStandardMaterial {...made("rock")} color={c ?? "#8A8178"} vertexColors roughness={1} metalness={0} envMapIntensity={0.2} />
          </mesh>
          {/* Loose fragments drift alongside, each with its own tumble */}
          {([[1.05, 0.42, 0.2, 0.16], [-0.98, -0.36, 0.3, 0.12], [0.6, -0.72, -0.4, 0.09]] as const).map(([x, y, z, s], i) => (
            <mesh key={i} geometry={rockGeometry(2 + i)} position={[x + tSec * 0.015 * (i - 1), y, z]} scale={s} rotation={[tSec * (0.3 + i * 0.1) + i, tSec * 0.25 + i * 1.4, 0]} castShadow>
              <meshStandardMaterial {...made("rock")} color={c ?? "#8A8178"} vertexColors roughness={1} metalness={0} envMapIntensity={0.2} />
            </mesh>
          ))}
        </group>
      );
    case "comet": {
      const gas = getCometTailTexture("gas", c ?? "#5AA9FF"), dust = getCometTailTexture("dust", "#F2DFC0");
      // `drop` lines the head of the curved tail (0.26 of its height above centre) up with the nucleus.
      const tail = (map: THREE.Texture | null, size: [number, number], rot: V3, opacity: number, key: string, drop = 0) => (
        <mesh key={key} position={[size[0] / 2 - 0.06, -size[1] * drop, 0]} rotation={rot}>
          <planeGeometry args={size} />
          <meshBasicMaterial map={map ?? undefined} transparent opacity={opacity} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} fog={false} />
        </mesh>
      );
      return (
        <group position={[-0.7, 1.6, 0]} rotation={[0, 0, 0.12]}>
          {/* The nucleus is dark, dirty ice; the light comes from the gas around it */}
          <mesh geometry={rockGeometry(7)} scale={0.17} rotation={[tSec * 0.25, tSec * 0.18, 0]}>
            <meshStandardMaterial {...made("rock")} color="#6B645C" vertexColors roughness={1} />
          </mesh>
          <Glow size={1.25} color="#CFEFE4" opacity={0.85} />
          <Glow size={2.1} color="#8FD6C8" opacity={0.28} />
          <group rotation={[0, 0, 0.16]}>{[tail(gas, [3.4, 0.9], [0, 0, 0], 0.9, "a"), tail(gas, [3.4, 0.9], [Math.PI / 2, 0, 0], 0.5, "b")]}</group>
          <group rotation={[0, 0, -0.02]}>{[tail(dust, [3.0, 1.9], [0, 0, 0], 0.8, "a", 0.26)]}</group>
        </group>
      );
    }
    case "nebula-cloud":
      return <Nebula color={c ?? "#8A5BD6"} tSec={tSec} seed={seed} />;
    case "spaceship":
      return <Spaceship color={c ?? "#E6EAEE"} tSec={tSec} seed={seed} />;
    case "space-station":
      return <SpaceStation color={c ?? "#E3E6EA"} tSec={tSec} seed={seed} />;
    default:
      return null;
  }
};
