/**
 * A bridge pier being built in a river, cut open and filling the frame. Each piece comes in on its word: piles are
 * drilled and filled, a steel wall is driven round them, the water is pumped out, and the pier and deck go up.
 * Drawn in metres; the geometry comes from `lib/model/pierSection.ts`.
 */
import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { bedAt, type PierItem, type PierSectionPlan } from "../../lib/model/pierSection";
import { Arrow } from "./DamMarks";
import { Flow } from "./DamSection";
import { riverHalf, RiverLand } from "./PierLandscape";
import { pierUniforms, weathered, type Finish, type PierUniforms } from "./pierMaterials";
import { clamp, smooth } from "./sectionTextures";
import type { Look } from "./subject";

type Shown = (item: PierItem, seconds: number) => number;
type V3 = [number, number, number];
/** A finish and colour, made once and shared by everything that wears it. */
type Paint = (finish: Finish, color: string) => THREE.MeshStandardMaterial;
type Props = { s: PierSectionPlan; tSec: number; shown: Shown; paint: Paint };

const RUST = "#8A5A3C";
const HAZARD = "#E3A21A";
const CONCRETE = "#ADA99F";

const usePaint = (u: PierUniforms): Paint => useMemo(() => {
  const made = new Map<string, THREE.MeshStandardMaterial>();
  return (finish, color) => {
    const key = finish + color;
    if (!made.has(key)) made.set(key, weathered(u, finish, color, { side: finish === "wall" || color === "#6F5A4B" || color === "#7B7F80" ? THREE.DoubleSide : THREE.FrontSide }));
    return made.get(key)!;
  };
}, [u]);

const Block: React.FC<{ at: V3; size: V3; skin: THREE.Material }> = ({ at, size, skin }) => (
  <mesh position={at} material={skin} castShadow receiveShadow><boxGeometry args={size} /></mesh>
);

/** A plain painted box, for small things. */
const Box: React.FC<{ at: V3; size: V3; color: string; metal?: number }> = ({ at, size, color, metal = 0 }) => (
  <mesh position={at} castShadow receiveShadow><boxGeometry args={size} /><meshStandardMaterial color={color} roughness={metal ? 0.45 : 0.8} metalness={metal} /></mesh>
);

/** A straight round bar between two points. */
const Bar: React.FC<{ from: [number, number, number]; to: [number, number, number]; r: number; color: string; metal?: number }> = ({ from, to, r, color, metal = 0.5 }) => {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return (
    <mesh position={a.clone().add(b).multiplyScalar(0.5)} quaternion={turn} castShadow>
      <cylinderGeometry args={[r, r, a.distanceTo(b), 12]} />
      <meshStandardMaterial color={color} metalness={metal} roughness={0.45} />
    </mesh>
  );
};

/** A tube open toward the viewer: the far half of a round hole or casing. */
const Trough: React.FC<{ r: number; y0: number; y1: number; skin: THREE.Material }> = ({ r, y0, y1, skin }) => (y1 - y0 <= 0.05 ? null : (
  <mesh position={[0, (y0 + y1) / 2, 0]} material={skin}><cylinderGeometry args={[r, r, y1 - y0, 28, 1, true, Math.PI / 2, Math.PI]} /></mesh>
));

/** Upright bars in a ring with hoops round them; the near half is cut away with the hole. */
const cageShape = (r: number, long: number) => {
  const bar = r * 0.055;
  const parts: THREE.BufferGeometry[] = Array.from({ length: 9 }, (_, k) => {
    const a = (k / 8) * Math.PI;
    return new THREE.CylinderGeometry(bar, bar, long, 7).translate(Math.cos(a) * r * 0.8, long / 2, -Math.sin(a) * r * 0.8);
  });
  for (let y = 0.4; y < long; y += 1.1) parts.push(new THREE.TorusGeometry(r * 0.8, bar * 0.75, 5, 20, Math.PI).rotateX(-Math.PI / 2).translate(0, y, 0));
  return mergeGeometries(parts)!;
};

/** Screw blades round a stem. */
const augerShape = (r: number, long: number, turns: number) => {
  const [pos, index]: [number[], number[]] = [[], []];
  const n = turns * 28;
  for (let i = 0; i <= n; i++) {
    const [a, y] = [(i / 28) * Math.PI * 2, (i / n) * long];
    for (const [q, drop] of [[0.2, 0], [1, 0], [1, 0.16], [0.2, 0.16]] as const) pos.push(Math.cos(a) * r * q, y - drop, Math.sin(a) * r * q);
    if (i < n) for (const [p, q] of [[0, 1], [1, 2], [2, 3]] as const) index.push(i * 4 + p, i * 4 + q, i * 4 + 4 + p, i * 4 + q, i * 4 + 4 + q, i * 4 + 4 + p);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
};

/** How far one pile has got. The others follow a little behind the lead one. */
const pileStage = (s: PierSectionPlan, shown: Shown, k: number) => {
  const x = s.piles[k]!;
  const late = x === s.lead ? 0 : 0.25 + 0.12 * k;
  const own = (n: number) => smooth(n * (1 + late) - late);
  const [casing, drill, cage, pour] = [own(shown("casing", 1.6)), own(shown("drill", 3)), own(shown("cage", 2)), own(shown("tremie", 3.4))];
  const shoe = -Math.min(s.soil, -s.tip * 0.8);
  const rim = s.depth + 1.2;
  // The casing goes down whole, hung from the crane.
  const drop = (1 - casing) * (rim - shoe + 1);
  return { x, casing, drill, cage, pour, shoe, rim, drop, foot: s.tip * drill, done: pour >= 1 };
};

/** One bored pile, from the first turn of the drill to hardened concrete. */
const Pile: React.FC<Props & { k: number }> = ({ s, tSec, shown, paint, k }) => {
  const { x, casing, drill, cage, pour, shoe, rim, drop, foot, done } = pileStage(s, shown, k);
  const d = s.pile.diameter;
  const r = d / 2;
  const head = s.capBase + 0.4;
  const long = head - s.tip;
  const [bars, auger] = useMemo(() => [cageShape(r, long * 0.985), augerShape(r * 0.88, 4.4, 4)], [r, long]);
  const water = useMemo(() => new THREE.MeshBasicMaterial({ color: "#2A7F86", transparent: true, opacity: 0.66, depthWrite: false }), []);
  const filled = s.tip + long * pour;
  const caged = (1 - cage) * (long + s.depth);
  const steel = paint("rust", "#7B7F80");
  const face = -r * 0.79;
  const brim = pour > 0 ? rim : s.depth;
  return (
    <group position={[x, 0, 0]}>
      {drill > 0 && <Trough r={r} y0={foot} y1={casing > 0 ? Math.max(foot, shoe) : 0} skin={paint("wall", "#7A6653")} />}
      {drill > 0 && <mesh position={[0, foot, 0]} rotation={[-Math.PI / 2, 0, 0]} material={paint("wall", "#7A6653")}><circleGeometry args={[r, 28]} /></mesh>}
      {casing > 0 && !done && <Trough r={r * 0.99} y0={shoe + drop} y1={rim + drop} skin={steel} />}
      {/* What is left in the ground once the head is cut down. */}
      {casing > 0 && done && <Trough r={r * 0.99} y0={shoe} y1={0} skin={steel} />}
      {casing > 0 && [-1, 1].map(q => {
        const [y0, y1] = done ? [shoe, 0] : [shoe + drop, rim + drop];
        return <Block key={q} at={[q * (r + 0.05), (y0 + y1) / 2, -0.02]} size={[0.13, y1 - y0, 0.2]} skin={paint("paint", "#A9AFB2")} />;
      })}
      {cage > 0 && <mesh geometry={bars} position={[0, s.tip + 0.2 + caged, 0]} castShadow><meshStandardMaterial color="#9A5D38" roughness={0.6} metalness={0.45} /></mesh>}
      {pour > 0 && <Block at={[0, (s.tip + Math.min(filled, done ? 0 : filled)) / 2, face - 0.5]} size={[d * 0.99, Math.min(filled, done ? 0 : filled) - s.tip, 1]} skin={paint("cut", CONCRETE)} />}
      {/* Above the bed the finished pile is a round column. */}
      {done && <mesh position={[0, head / 2 - 0.2, 0]} material={paint("concrete", CONCRETE)} castShadow receiveShadow><cylinderGeometry args={[r, r, head + 0.4, 40]} /></mesh>}
      {/* The hole is full of water until concrete takes its place. */}
      {(casing > 0 || drill > 0) && !done && (() => {
        const low = Math.max(pour > 0 ? filled : drill > 0 ? foot : 0, casing < 1 ? shoe + drop : -1e4);
        return brim - low > 0.05 ? <mesh position={[0, (brim + low) / 2, -0.2]} material={water} renderOrder={3}><planeGeometry args={[d * 0.98, brim - low]} /></mesh> : null;
      })()}
      {pour > 0 && !done && (() => {
        const mouth = Math.max(s.tip + 0.6, filled - 2);
        return (
          <>
            {/* The pipe's mouth stays buried in the concrete it has placed. */}
            <mesh position={[0, (Math.max(mouth, filled - 0.4) + s.depth + 6) / 2, -r * 0.2]} material={paint("paint", "#C9CED1")} castShadow><cylinderGeometry args={[r * 0.2, r * 0.2, s.depth + 6 - Math.max(mouth, filled - 0.4), 16]} /></mesh>
            <mesh position={[0, s.depth + 6.8, -r * 0.2]} material={paint("paint", "#C98A22")} castShadow><cylinderGeometry args={[r * 0.95, r * 0.22, 1.7, 20]} /></mesh>
            {/* Fresh concrete heaves as it rises. */}
            {[-0.55, -0.15, 0.25, 0.6].map((q, n) => (
              <mesh key={q} position={[q * r, filled + 0.05 + Math.sin(tSec * 4 + n * 2) * 0.07, -r * 0.5]} scale={[1, 0.45, 0.8]} material={paint("cut", "#99958B")}><sphereGeometry args={[r * 0.34, 14, 10]} /></mesh>
            ))}
            {/* What filled the hole is pushed out over the casing's rim. */}
            {[-1, 1].map(q => <Flow key={q} path={[[q * d * 0.3, rim - 0.4], [q * d * 0.52, rim + 0.4], [q * d * 0.72, rim - 0.3], [q * d * 0.8, s.depth]]} tSec={tSec} size={d * 0.05} count={14} speed={1.3} z={0.3} color="#DCEDE6" opacity={0.75} />)}
          </>
        );
      })()}
      {drill > 0 && drill < 1 && (
        <group position={[Math.sin(tSec * 31) * 0.02, foot, 0]}>
          <Bar from={[0, 0, 0]} to={[0, s.depth + 15 - foot, 0]} r={r * 0.17} color="#8F979C" metal={0.7} />
          <mesh geometry={auger} rotation={[0, -tSec * 5, 0]} material={paint("paint", "#C4761E")} castShadow />
          {Array.from({ length: 10 }, (_, n) => {
            const v = (n * 0.317 + tSec * 0.9) % 1;
            return <mesh key={n} position={[Math.sin(n * 2.4 + tSec * 3) * r * 0.75, v * 5, -r * 0.2]}><dodecahedronGeometry args={[0.09 + (n % 3) * 0.05, 0]} /><meshStandardMaterial color="#8B7152" transparent opacity={1 - v} /></mesh>;
          })}
        </group>
      )}
    </group>
  );
};

/** Share of the deck's time each of the two spans takes to come down; the road is laid in what is left. */
const SPAN_SHARE = 0.32;
/** How far above its seat a span still hangs: `order` 0 is lifted first, then 1. */
const girderLift = (on: number, order: number) => 11 * (1 - smooth(clamp(on / SPAN_SHARE - order)));

/** Hands on deck in helmets and bright vests, watching the lift and waving it down. */
const Crew: React.FC<{ tSec: number }> = ({ tSec }) => (
  <>
    {([[-7.4, 3.4, "#F2F2EC"], [-5.6, 2.2, "#F0B429"], [7.4, 3.8, "#F0B429"], [9.4, 1.2, "#3E7CB8"]] as const).map(([x, z, helmet], k) => {
      const arm = k === 0 ? 2.5 + Math.sin(tSec * 5) * 0.35 : 0.25 + Math.sin(tSec * 1.6 + k) * 0.18;
      return (
        <group key={k} position={[x + Math.sin(tSec * 0.5 + k * 2) * 0.25, 1.62, z]} rotation={[0, k * 1.3 - 0.8 + Math.sin(tSec * 0.6 + k) * 0.25, 0]}>
          {[-0.13, 0.13].map(q => <mesh key={q} position={[q, 0.42, 0]} castShadow><capsuleGeometry args={[0.1, 0.62, 4, 8]} /><meshStandardMaterial color="#2C3A50" /></mesh>)}
          <mesh position={[0, 1.12, 0]} scale={[1, 1, 0.68]} castShadow><capsuleGeometry args={[0.25, 0.4, 4, 10]} /><meshStandardMaterial color="#F1661E" /></mesh>
          <mesh position={[0, 1.1, 0]} scale={[1, 1, 0.7]}><cylinderGeometry args={[0.257, 0.257, 0.08, 14]} /><meshStandardMaterial color="#E9EFC2" /></mesh>
          {[-1, 1].map(q => <group key={q} position={[q * 0.3, 1.36, 0]} rotation={[0, 0, q * (q > 0 ? arm : 0.22)]}><mesh position={[0, -0.3, 0]}><capsuleGeometry args={[0.07, 0.48, 4, 8]} /><meshStandardMaterial color="#D98A4E" /></mesh></group>)}
          <mesh position={[0, 1.66, 0]}><sphereGeometry args={[0.14, 12, 10]} /><meshStandardMaterial color="#9A6B4B" /></mesh>
          <mesh position={[0, 1.71, 0]}><sphereGeometry args={[0.18, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={helmet} roughness={0.4} /></mesh>
        </group>
      );
    })}
  </>
);

/** A barge with a lattice-boom crane, riding the river behind the cut. */
const Barge: React.FC<Props> = ({ s, tSec, shown, paint }) => {
  const here = smooth(shown("barge", 1.4));
  if (here <= 0) return null;
  const x = s.wall + 11 + (1 - here) * 60;
  const y = s.depth + Math.sin(tSec * 1.1) * 0.12;
  // While girders go on it stands off behind the bridge, its boom reaching over the top.
  const lifting = shown("deck", 4);
  const z = lifting > 0 ? -26 : -8;
  const foot: V3 = [-3, 3.4, 0];
  // It carries the right-hand span first, then swings over to the left.
  const swing = lifting > 0 ? (s.span / 2) * (1 - 2 * smooth(clamp((lifting / SPAN_SHARE - 0.9) * 5))) : s.lead;
  const order = lifting < SPAN_SHARE ? 0 : 1;
  const slung = lifting > 0 && lifting < SPAN_SHARE * 2;
  const tip: [number, number, number] = [swing - (s.wall + 11), lifting > 0 ? 36 : 25, lifting > 0 ? 21 : 8.4];
  const lerp = (u: number, off: [number, number, number]): [number, number, number] => [0, 1, 2].map(k => foot[k]! + (tip[k]! - foot[k]!) * u + off[k]! * (1 - u * 0.6)) as [number, number, number];
  // The hook follows whatever is being lifted; the rest of the time it hangs clear.
  const [casing, cage, sheets] = [smooth(shown("casing", 1.6)), smooth(shown("cage", 2)), shown("sheets", 2.2)];
  const under = lifting > 0 ? (slung ? s.pierTop + s.girder + girderLift(lifting, order) + 4.5 : s.pierTop + 19) - s.depth
    : casing > 0 && casing < 1 ? 1.2 + (1 - casing) * 30 + 1
    : cage > 0 && cage < 1 ? s.capBase + (1 - cage) * (s.depth - s.tip) - s.depth + 1
      : sheets > 0 && sheets < 1 && shown("pier", 1) === 0 ? s.dam.above + (1 - sheets) * 14 + 1.5 : 16;
  const hook = Math.min(tip[1] - 2, Math.max(2, under));
  const chords: [number, number, number][] = [[0, 0.7, 0.7], [0, 0.7, -0.7], [0, -0.7, 0.7], [0, -0.7, -0.7]];
  return (
    <group position={[x, y, z]} rotation={[0, 0, Math.sin(tSec * 0.8) * 0.004]}>
      <Block at={[2, 0.2, 0]} size={[24, 2.4, 11]} skin={paint("paint", "#6E3B32")} />
      <Block at={[2, 1.5, 0]} size={[24.4, 0.25, 11.4]} skin={paint("rust", "#7D766B")} />
      {/* Tyres along the side, and a rail round the deck. */}
      {Array.from({ length: 8 }, (_, k) => <mesh key={`y${k}`} position={[-8.4 + k * 3, 0.6, 5.6]}><torusGeometry args={[0.5, 0.2, 8, 16]} /><meshStandardMaterial color="#1B1C1E" roughness={0.95} /></mesh>)}
      {Array.from({ length: 9 }, (_, k) => <Bar key={`r${k}`} from={[-9.8 + k * 3, 1.6, -5.4]} to={[-9.8 + k * 3, 2.7, -5.4]} r={0.05} color="#D9D9D2" />)}
      {[2.2, 2.7].map(h => <Bar key={h} from={[-9.8, h, -5.4]} to={[14.2, h, -5.4]} r={0.04} color="#D9D9D2" />)}
      {/* Tracks, house, counterweight and cab. */}
      {[-1.9, 1.9].map(q => <Block key={q} at={[0, 2.3, q]} size={[6.2, 1.3, 1.1]} skin={paint("rust", "#3A3D40")} />)}
      <Block at={[1.6, 4.4, 0]} size={[6, 2.6, 3.6]} skin={paint("paint", HAZARD)} />
      <Block at={[4.9, 4.1, 0]} size={[1.3, 2.2, 4.2]} skin={paint("paint", "#3B3F43")} />
      {[-1.1, 0.4, 1.9, 3.2].map(q => <Box key={q} at={[q, 4.5, 1.83]} size={[0.9, 1.1, 0.06]} color="#51442A" />)}
      <Block at={[-2.1, 4.6, 1.3]} size={[1.8, 2.7, 1.6]} skin={paint("paint", HAZARD)} />
      <Box at={[-2.1, 4.95, 2.13]} size={[1.4, 1.4, 0.06]} color="#1D3440" metal={0.8} />
      <Box at={[-3.03, 4.95, 1.3]} size={[0.06, 1.5, 1.3]} color="#1D3440" metal={0.8} />
      <Block at={[11.6, 2.9, -3]} size={[4, 2.5, 2.4]} skin={paint("paint", "#3F6E8C")} />
      <Crew tSec={tSec} />
      {chords.map((c, k) => <Bar key={k} from={lerp(0, c)} to={lerp(1, c)} r={0.12} color={HAZARD} />)}
      {Array.from({ length: 14 }, (_, k) => <Bar key={`l${k}`} from={lerp(k / 14, chords[k % 2 ? 0 : 2]!)} to={lerp((k + 1) / 14, chords[k % 2 ? 2 : 0]!)} r={0.07} color={HAZARD} />)}
      <Bar from={tip} to={[tip[0], hook, tip[2]]} r={0.07} color="#23292E" />
      <Box at={[tip[0], hook, tip[2]]} size={[0.9, 1.3, 0.7]} color="#D8442F" metal={0.3} />
      {slung && [-1, 1].map(k => <Bar key={k} from={[tip[0], hook - 0.6, tip[2]]} to={[tip[0] + k * s.span * 0.28, hook - 4.5, tip[2]]} r={0.07} color="#23292E" />)}
      <Bar from={[4, 6, 0]} to={tip} r={0.06} color="#23292E" />
      {[8, 10.6].map(px => <Bar key={px} from={[px, 1.6, 2.6]} to={[px, 3.4, 2.6]} r={0.7} color="#A9632F" metal={0.2} />)}
      {/* Mooring spuds pinned to the river bed. */}
      {[-9, 13].map(px => <Bar key={px} from={[px, -s.depth - 1, -5]} to={[px, 7, -5]} r={0.35} color="#7C868E" />)}
    </group>
  );
};

const PANELS = 8;

/** Interlocking steel sheets round the work, their near side cut away. */
const Cofferdam: React.FC<Props> = ({ s, tSec, shown, paint }) => {
  const sheets = shown("sheets", 2.2);
  const back = -s.dam.width;
  const wave = useMemo(() => {
    const long = s.sheetTop - s.sheetFoot;
    const g = new THREE.PlaneGeometry(s.dam.width / PANELS, long, 24, 1);
    const at = g.getAttribute("position") as THREE.BufferAttribute;
    // Each sheet is a shallow trough, turned about from its neighbour.
    for (let i = 0; i < at.count; i++) at.setZ(i, clamp(0.5 + Math.sin((at.getX(i) / (s.dam.width / PANELS)) * Math.PI * 4) * 1.3) * 0.45);
    g.computeVertexNormals();
    return g;
  }, [s]);
  if (sheets <= 0) return null;
  // Panel after panel goes down, out from the middle of the back and round to the front.
  const lift = (order: number) => {
    const down = smooth(clamp(sheets * 2.2 - order * 1.2));
    return (1 - down) * (s.depth + s.dam.embed + 8) + (down > 0 && down < 1 ? Math.sin(tSec * 60 + order * 9) * 0.05 : 0);
  };
  const panel = s.dam.width / PANELS;
  const brace = shown("brace", 1.2);
  const mid = (s.sheetTop + s.sheetFoot) / 2;
  const steel = paint("rust", "#6F5A4B");
  return (
    <>
      {Array.from({ length: PANELS }, (_, n) => {
        const along = (n + 0.5) * panel;
        const side = lift(0.5 + 0.5 * (1 - n / (PANELS - 1)));
        return (
          <React.Fragment key={n}>
            <mesh geometry={wave} position={[along - s.wall, mid + lift(0.5 * Math.abs((along - s.wall) / s.wall)), back]} material={steel} castShadow receiveShadow />
            {[-1, 1].map(k => <mesh key={k} geometry={wave} position={[k * s.wall, mid + side, -along]} rotation={[0, (k * -Math.PI) / 2, 0]} material={steel} castShadow receiveShadow />)}
          </React.Fragment>
        );
      })}
      {[-1, 1].map(k => <Block key={k} at={[k * s.wall, mid + lift(1), 0.05]} size={[0.36, s.sheetTop - s.sheetFoot, 0.4]} skin={paint("rust", "#5E4B3E")} />)}
      {brace > 0 && (shown("cap", 1) > 0 ? [0.9] : [0.9, 0.5]).map((u, n) => {
        const y = s.seal + (s.depth - s.seal) * u;
        const reach = s.wall * smooth(brace * 1.5 - n * 0.5);
        return (
          <React.Fragment key={u}>
            {[-0.55, -0.9].map(z => [-1, 1].map(k => <Bar key={`${z}${k}`} from={[k * s.wall, y, -z * back]} to={[k * (s.wall - reach), y, -z * back]} r={0.34} color="#B5402B" metal={0.3} />))}
            {[-1, 1].map(k => <Block key={k} at={[k * (s.wall - 0.4), y, back / 2]} size={[0.5, 0.7, s.dam.width]} skin={paint("paint", "#A83A26")} />)}
          </React.Fragment>
        );
      })}
    </>
  );
};

const roadWidth = (s: PierSectionPlan) => s.pier.width * 2.6;

/** The finished crossing: girders on every pier, a road, and what drives over it. */
const Deck: React.FC<Props> = ({ s, tSec, shown, paint }) => {
  const on = shown("deck", 4);
  const cars = shown("traffic", 0.6);
  if (on <= 0) return null;
  const wide = roadWidth(s);
  const reach = riverHalf(s) * 1.15;
  const z = 0.6 - wide / 2;
  return (
    <>
      {/* Girders come down onto the piers one span after another; the road is laid over them. */}
      {[1, -1].map((k, order) => (on < SPAN_SHARE * order ? null : [-0.36, -0.12, 0.12, 0.36].map(u => (
        <Block key={`${k}${u}`} at={[(k * s.span) / 2, s.pierTop + s.girder / 2 + girderLift(on, order), z + u * wide]} size={[s.span - 0.15, s.girder, 0.7]} skin={paint("concrete", CONCRETE)} />
      ))))}
      {on > 0.68 && [-1, 1].map(k => {
        const long = reach * smooth((on - 0.68) / 0.32);
        return (
          <React.Fragment key={k}>
            <Block at={[(k * long) / 2, s.deckTop + 0.15, z]} size={[long, 0.3, wide + 1]} skin={paint("concrete", "#6B6C6C")} />
            {[-1, 1].map(e => <Block key={e} at={[(k * long) / 2, s.deckTop + 0.7, z + (e * wide) / 2]} size={[long, 0.8, 0.3]} skin={paint("concrete", "#BAB6AB")} />)}
            {Array.from({ length: Math.floor(long / 12) }, (_, n) => <Lamp key={n} at={[k * (6 + n * 12), s.deckTop + 0.3, z - wide / 2]} />)}
          </React.Fragment>
        );
      })}
      {cars > 0 && on >= 1 && Array.from({ length: 9 }, (_, n) => {
        const way = n % 2 ? 1 : -1;
        const loop = reach * 2;
        const x = way * ((((n * 0.137 * loop + tSec * (13 + (n % 3) * 1.5)) % loop) + loop) % loop - reach);
        const truck = n % 4 === 0;
        const [l, h] = truck ? [8.5, 3.1] : [4.3, 1.5];
        return (
          <group key={n} position={[x, s.deckTop + 0.4, z + way * wide * 0.22]}>
            <Box at={[0, h / 2 + 0.25, 0]} size={[l, h * (truck ? 1 : 0.6), 1.9]} color={["#D8443A", "#F1F1EE", "#2F6FB5", "#E8B43A", "#4A4F55"][n % 5]!} />
            {!truck && <Box at={[-0.2 * way, h * 0.95, 0]} size={[l * 0.5, h * 0.5, 1.7]} color="#36454F" metal={0.3} />}
            {[-0.3, 0.3].map(u => <Box key={u} at={[u * l, 0.3, 0.95]} size={[0.65, 0.65, 0.15]} color="#1D1F21" />)}
          </group>
        );
      })}
    </>
  );
};

/** A street lamp on the far kerb. */
const Lamp: React.FC<{ at: V3 }> = ({ at: [x, y, z] }) => (
  <>
    <Bar from={[x, y, z]} to={[x, y + 6.5, z]} r={0.08} color="#8E979C" />
    <Bar from={[x, y + 6.5, z]} to={[x, y + 6.9, z + 1.6]} r={0.06} color="#8E979C" />
  </>
);

const Neighbours: React.FC<{ s: PierSectionPlan; paint: Paint }> = ({ s, paint }) => {
  const wide = roadWidth(s);
  const z = 0.6 - wide / 2;
  const reach = riverHalf(s) * 1.15;
  return (
    <>
      {/* The spans beyond them are already up. */}
      {[-1, 1].map(k => <Block key={k} at={[(k * (s.span + reach)) / 2, s.pierTop + s.girder / 2, z]} size={[reach - s.span, s.girder, wide * 0.8]} skin={paint("concrete", CONCRETE)} />)}
      {/* The neighbouring piers stand in the same river. */}
      {[-1, 1].map(k => (
        <React.Fragment key={k}>
          <Block at={[k * s.span, s.pierTop / 2, z]} size={[s.pier.width, s.pierTop, wide * 0.5]} skin={paint("concrete", CONCRETE)} />
          <Block at={[k * s.span, s.pierTop - 0.7, z]} size={[s.pier.width * 1.3, 1.4, wide * 0.9]} skin={paint("concrete", CONCRETE)} />
        </React.Fragment>
      ))}
    </>
  );
};

export const PierSection: React.FC<{ plan: PierSectionPlan; look: Look; tSec: number; shown: Shown }> = ({ plan: s, look, tSec, shown }) => {
  const scour = smooth(shown("scour", 2.4));
  const walled = shown("sheets", 2.2) >= 1;
  const dry = walled ? smooth(shown("pump", 3)) : 0;
  const seal = smooth(shown("seal", 1.8));
  const cap = smooth(shown("cap", 1.8));
  const pier = smooth(shown("pier", 2.2));
  const load = shown("load", 1.4);
  // An older pier on a shallow footing: once the ground beside it is gone, it settles and leans.
  const old = shown("shallow", 0.4);
  const lean = smooth(clamp((shown("scour", 4) - 0.45) / 0.55));
  const inside = s.depth + (seal * s.seal - s.depth) * dry;
  const deep = s.dam.width;
  const mid = -deep / 2;
  const u = useMemo(() => pierUniforms(s, riverHalf(s)), [s]);
  const paint = usePaint(u);
  u.uT.value = tSec;
  u.uScour.value = scour;
  u.uBox.value.set(walled ? s.wall : 0, inside);
  u.uHole.value.forEach((hole, k) => {
    if (k >= s.piles.length) return;
    const p = pileStage(s, shown, k);
    const open = p.casing > 0 || p.drill > 0;
    hole.set(p.x, open ? s.pile.diameter / 2 : 0, p.drill > 0 ? p.foot : 1e3, open && !p.done ? Math.max(-1, p.shoe + p.drop) : 1e4);
  });
  const root = useRef<THREE.Group>(null);
  useFrame(({ camera }) => {
    if (!root.current) return;
    root.current.updateWorldMatrix(true, false);
    camera.updateMatrixWorld();
    u.uInv.value.copy(root.current.matrixWorld).invert();
    u.uUnit.value = root.current.matrixWorld.getMaxScaleOnAxis();
    u.uEye.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(u.uInv.value);
    const ahead = camera.getWorldDirection(new THREE.Vector3());
    u.uYaw.value = Math.atan2(-ahead.x, -ahead.z);
  });
  const wide = roadWidth(s);
  const stem = wide * 0.6;
  return (
    <group ref={root}>
      <RiverLand s={s} u={u} tSec={tSec} />

      {old > 0 && (
        <group position={[0, -s.cap.height * 0.5 - lean * s.soil * 0.2, 0]} rotation={[0, 0, lean * 0.13]}>
          <Block at={[0, 0, 0.6 - stem / 2]} size={[s.pier.width * 2.2, s.cap.height * 0.5, stem]} skin={paint("concrete", "#A5A196")} />
          <Block at={[0, (s.pierTop + s.cap.height * 0.25) / 2, 0.6 - stem / 2]} size={[s.pier.width * 0.9, s.pierTop, stem]} skin={paint("concrete", CONCRETE)} />
          <Block at={[0, s.pierTop + 0.8, 0.6 - wide * 0.45]} size={[s.pier.width * 1.5, 1.6, wide * 0.9]} skin={paint("concrete", CONCRETE)} />
        </group>
      )}
      <Barge s={s} tSec={tSec} shown={shown} paint={paint} />
      {s.piles.map((_, k) => <Pile key={k} k={k} s={s} tSec={tSec} shown={shown} paint={paint} />)}
      <Cofferdam s={s} tSec={tSec} shown={shown} paint={paint} />

      {seal > 0 && <Block at={[0, (s.seal * seal) / 2, mid + 0.35]} size={[deep - 0.4, s.seal * seal, deep]} skin={paint("cut", "#8F8B82")} />}
      {cap > 0 && <Block at={[0, s.capBase + (s.cap.height * cap) / 2, 0.6 - deep * 0.4]} size={[s.cap.width, s.cap.height * cap, deep * 0.8]} skin={paint("cut", CONCRETE)} />}
      {cap > 0 && [0.2, 0.8].map(u => <Bar key={u} from={[-s.cap.width * 0.47, s.capBase + s.cap.height * u * cap, 0.6]} to={[s.cap.width * 0.47, s.capBase + s.cap.height * u * cap, 0.6]} r={0.09} color={RUST} />)}
      {pier > 0 && (
        <>
          <Block at={[0, s.capTop + (s.pier.height * pier) / 2, 0.6 - stem / 2]} size={[s.pier.width, s.pier.height * pier, stem]} skin={paint("concrete", CONCRETE)} />
          {pier < 1 && <Box at={[0, s.capTop + s.pier.height * pier, 0.6 - stem / 2]} size={[s.pier.width + 0.8, 3, stem + 0.8]} color="#B98A4E" />}
          {pier >= 1 && <Block at={[0, s.pierTop - 0.7, 0.6 - wide * 0.45]} size={[s.pier.width * 1.3, 1.4, wide * 0.9]} skin={paint("concrete", CONCRETE)} />}
        </>
      )}
      {cap > 0 && <Neighbours s={s} paint={paint} />}
      <Deck s={s} tSec={tSec} shown={shown} paint={paint} />

      {/* Pumped water leaves over the wall. */}
      {dry > 0 && dry < 1 && pier === 0 && (
        <>
          <Bar from={[-s.wall + 1.4, s.seal, 0.8]} to={[-s.wall + 1.4, s.sheetTop + 0.8, 0.8]} r={0.28} color="#2F6FB5" />
          <Bar from={[-s.wall + 1.4, s.sheetTop + 0.8, 0.8]} to={[-s.wall - 1.6, s.sheetTop + 0.8, 0.8]} r={0.28} color="#2F6FB5" />
          <Flow path={[[-s.wall - 1.6, s.sheetTop + 0.8], [-s.wall - 2.6, s.sheetTop + 0.2], [-s.wall - 3.2, s.depth]]} tSec={tSec} size={0.22} count={12} speed={1.4} z={1} color="#D9F2FB" />
        </>
      )}
      {shown("flow", 0.4) > 0 && [0, 1, 2].map(k => [-1, 1].map(side => {
        // The river speeds up and dives where something stands in its way.
        const u = (k / 3 + tSec * 0.32) % 1;
        const at = (n: number): [number, number, number] => [side * (s.pier.width * 0.8 + s.wall * 1.9 * (1 - n) ** 1.6), s.depth * (0.72 - 0.42 * n), 1.2];
        return <Arrow key={`${k}${side}`} from={at(u * 0.75)} to={at(u * 0.75 + 0.22)} radius={0.2} color="#FFFFFF" />;
      }))}
      {scour > 0 && Array.from({ length: 26 }, (_, k) => {
        const u = (k * 0.381 + tSec * 0.55) % 1;
        const side = k % 2 ? 1 : -1;
        const x = side * (s.pier.width * 0.6 + u * s.pier.width * 2.4);
        return (
          <mesh key={k} position={[x, bedAt(s, x, scour) + Math.sin(u * Math.PI) * 1.8, 0.8]} renderOrder={1010}>
            <circleGeometry args={[0.12 + (k % 4) * 0.05, 8]} />
            <meshBasicMaterial color="#D9BE8E" transparent opacity={(1 - u) * scour} depthWrite={false} toneMapped={false} />
          </mesh>
        );
      })}
      {/* The river leans on the wall, harder the deeper it is. */}
      {shown("push", 1) > 0 && [0.25, 0.5, 0.75].map((u, n) => [-1, 1].map(side => {
        const long = (1.6 + 4.2 * u) * smooth(shown("push", 1) * 2 - n * 0.4) * (0.95 + 0.05 * Math.sin(tSec * 5 + n));
        const y = s.depth * (1 - u);
        return long > 0.4 ? <Arrow key={`p${u}${side}`} from={[side * (s.wall + 0.5 + long), y, 1.4]} to={[side * (s.wall + 0.5), y, 1.4]} radius={0.32} color={look.water_push} /> : null;
      }))}
      {/* Water in the ground presses up on the box's floor. */}
      {shown("uplift", 1) > 0 && s.piles.slice(1).map((x, n) => {
        const at = (x + s.piles[n]!) / 2;
        const tall = 4.5 * smooth(shown("uplift", 1)) * (0.94 + 0.06 * Math.sin(tSec * 5 + n));
        return tall > 0.4 ? <Arrow key={`u${n}`} from={[at, -0.4 - tall, 1.4]} to={[at, -0.4, 1.4]} radius={0.36} color={look.uplift} /> : null;
      })}
      {load > 0 && (() => {
        const down = (x: number, y0: number, y1: number, r: number, at: number) => {
          const u = smooth(load * 3 - at) * (0.97 + 0.03 * Math.sin(tSec * 5));
          return u > 0.02 ? <Arrow key={`${x}${y0}`} from={[x, y0, y0 > 0 ? 1.3 : 0.4]} to={[x, y0 + (y1 - y0) * u, y0 > 0 ? 1.3 : 0.4]} radius={r} color={look.force_push} /> : null;
        };
        return [down(0, s.pierTop - 1, s.capTop + 0.5, 0.5, 0), ...s.piles.map(x => down(x, -1, s.tip * 0.92, 0.22, 1.2))];
      })()}
    </group>
  );
};
