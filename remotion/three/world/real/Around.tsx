/** Finished surroundings of a described place: trees, palms, pines, rocks, houses, buildings and far mountains. */
import React from "react";
import * as THREE from "three";
import { hash2i } from "../../../lib/noise";
import { type AroundKind, type AroundSpot, type LandPlace } from "../../../lib/world/land";
import type { WorldStyle } from "../../../lib/world/types";
import { Surface } from "../finish";
import { farBuilding, farHouse } from "./Homes";
import { Copies, type Spot } from "../../Copies";
import { crown, CROWNS, trunk, useLeaves } from "./Plants";
import { boulder } from "./shapes";

const at = (n: number, seed: number) => hash2i(n, seed, 977);

/** A leaning trunk with rings, one unit tall. */
function palmTrunk(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.014, 0.026, 0.9, 9, 26), p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) + 0.45, ring = 1 + 0.10 * (((y * 26) % 1) - 0.5);
    p.setXYZ(i, p.getX(i) * ring + 0.14 * (y / 0.9) ** 2, y, p.getZ(i) * ring);
  }
  g.computeVertexNormals();
  return g;
}
/** Long leaves arching out from the top, each cut into narrow leaflets. */
function palmTop(seed: number): THREE.BufferGeometry {
  const pos: number[] = [], normal: number[] = [], colour: number[] = [], [cx, cy] = [0.14, 0.9];
  const v = new THREE.Vector3(), n = new THREE.Vector3();
  const tri = (pts: THREE.Vector3[], tone: number) => { n.subVectors(pts[1]!, pts[0]!).cross(v.subVectors(pts[2]!, pts[0]!)).normalize(); if (n.y < 0) n.negate(); for (const p of pts) { pos.push(p.x, p.y, p.z); normal.push(n.x * 0.6, n.y * 0.6 + 0.5, n.z * 0.6); colour.push(tone, tone, tone * 0.9); } };
  for (let f = 0; f < 17; f++) {
    const a = f * 2.4 + at(f, seed) * 0.5, rise = 0.75 - 1.05 * (f / 17), long = 0.30 + 0.07 * at(f, seed + 1), [c, s] = [Math.cos(a), Math.sin(a)];
    const spine = (u: number) => new THREE.Vector3(cx + c * long * (u - 0.12 * u * u), cy + long * (rise * u - (0.75 + 0.25 * rise) * u * u), s * long * (u - 0.12 * u * u));
    for (let i = 0; i < 20; i++) {
      const u = 0.1 + (0.9 * i) / 20, base = spine(u), next = spine(u + 0.05), reach = 0.115 * Math.sin(Math.PI * (0.12 + 0.82 * u)) ** 0.7;
      for (const side of [-1, 1]) {
        const tip = spine(Math.min(1.08, u + 0.13)).add(new THREE.Vector3(-s * side * reach, -reach * (0.35 + 0.3 * at(f * 40 + i, seed + 2)), c * side * reach));
        tri([base, next, tip], (0.62 + 0.38 * at(f * 41 + i, seed + 3)) * (f > 13 ? 0.75 : 1));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  return g;
}
const PINE = Array.from({ length: 9 }, (_, i) => [0.02 * Math.sin(i * 2.1), 0.2 + 0.083 * i, 0.02 * Math.cos(i * 2.1), 0.185 * (1 - i / 9.6) + 0.012] as const);

/** A mountain one unit tall and about two wide, with ridges and gullies; grey above, green or white where that belongs. */
function mountain(seed: number, low: THREE.Color, rock: THREE.Color, cap: THREE.Color | null): THREE.BufferGeometry {
  const [rings, turns] = [44, 120], pos: number[] = [], colour: number[] = [], index: number[] = [], k = new THREE.Color();
  const noise = (x: number, y: number) => { const [i, j] = [Math.floor(x), Math.floor(y)], [u, w] = [x - i, y - j].map(t => t * t * (3 - 2 * t)) as [number, number], h = (a: number, b: number) => hash2i(a, b, seed); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - w) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * w; };
  const ridge = (x: number, y: number) => { let s = 0, a = 0.5, f = 2.6; for (let o = 0; o < 5; o++) { s += a * (1 - Math.abs(2 * noise(x * f + 40 + o * 9, y * f + 40) - 1)); a *= 0.5; f *= 2.05; } return s; };
  for (let r = 0; r <= rings; r++) for (let t = 0; t <= turns; t++) {
    const q = r / rings, a = (t / turns) * Math.PI * 2, [x, z] = [Math.cos(a) * q * 1.15, Math.sin(a) * q * 1.15], y = (1 - q) ** 1.2 * THREE.MathUtils.lerp(1, 0.5 + 0.6 * ridge(x, z), THREE.MathUtils.smoothstep(q, 0.02, 0.3)) + 0.10 * (1 - q) * (ridge(x * 2, z * 2) - 0.5);
    pos.push(x, y, z);
    const tone = 0.75 + 0.5 * noise(x * 22 + 60, z * 22 + 60);
    k.copy(low).lerp(rock, THREE.MathUtils.smoothstep(y + 0.25 * (ridge(x * 3, z * 3) - 0.5), 0.32, 0.6));
    if (cap) k.lerp(cap, THREE.MathUtils.smoothstep(y + 0.3 * (noise(x * 9 + 30, z * 9 + 30) - 0.5), 0.35, 0.55));
    colour.push(k.r * tone, k.g * tone, k.b * tone);
  }
  for (let r = 0; r < rings; r++) for (let t = 0; t < turns; t++) { const a = r * (turns + 1) + t, b = a + turns + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export const RealAround: React.FC<{ all: readonly AroundSpot[]; place: LandPlace; finish: WorldStyle["finish"]; edge: number; t: number }> = ({ all, place, finish, edge, t }) => {
  const sway = React.useRef({ value: 0 });
  sway.current.value = t;
  const leaves = useLeaves(finish.leaf, sway), needles = useLeaves(finish.needles, sway);
  const has = new Set(place.around.map(a => a.kind)), kinds = [...has].sort().join();
  const cold = place.surfaces.some(s => s.material === "snow"), dry = !cold && !place.surfaces.some(s => s.material === "grass");
  const shapes = React.useMemo(() => ({
    crowns: has.has("trees") ? CROWNS.map((c, i) => crown(i + 1, c, 210, 0.082)) : [], trunk: trunk(), pine: has.has("pines") ? [0, 1].map(i => crown(20 + i, PINE, 330, 0.05)) : [],
    palmTrunk: palmTrunk(), palms: has.has("palms") ? [0, 1].map(i => palmTop(i * 10 + 1)) : [], house: has.has("houses") ? farHouse() : null, building: has.has("buildings") ? farBuilding() : null,
    mountains: has.has("mountains") ? [0, 1, 2].map(i => mountain(i + 3, new THREE.Color(cold ? finish.needles : dry ? finish.dry_grass : finish.leaf).multiplyScalar(0.62), new THREE.Color(finish.rock).multiplyScalar(0.8), cold ? new THREE.Color(finish.snow) : null)) : [],
  }), [kinds, finish, cold, dry]); // eslint-disable-line react-hooks/exhaustive-deps
  const spots = React.useMemo(() => {
    const out = {} as Record<AroundKind, Spot[]>;
    for (const s of all) if (s.at[2] < edge - 0.5) (out[s.kind] ??= []).push({ x: s.at[0], y: s.at[1] - (s.kind === "rocks" ? s.tall * 0.15 : 0.08), z: s.at[2], tall: s.tall, wide: s.tall, turn: s.own, tone: (s.own * 13) % 1 });
    return out;
  }, [all, edge]);
  const of = (k: AroundKind, n = 1, i = 0) => (spots[k] ?? []).filter((_, j) => j % n === i);
  /** Houses look at the road or the sea, more or less, not every way. */
  const square = (all: Spot[]) => all.map(s => ({ ...s, turn: Math.floor(s.turn * 4) / 4 + 0.03 * (s.tone - 0.5) }));
  const glass = <meshStandardMaterial color={finish.glass} roughness={0.2} envMapIntensity={1.2} />;
  const palms = React.useMemo(() => new THREE.MeshStandardMaterial({ color: new THREE.Color(finish.leaf).multiplyScalar(0.92), vertexColors: true, side: THREE.DoubleSide, roughness: 0.6, envMapIntensity: 0.6 }), [finish.leaf]);
  const far = React.useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.4 }), []);
  return <>
    {shapes.crowns.map((g, k) => <React.Fragment key={`t${k}`}><Copies geometry={g} spots={of("trees", 3, k).map(s => ({ ...s, tall: s.tall * 1.1, wide: s.tall * 1.1 }))} material={leaves} tint /><Copies geometry={shapes.trunk} spots={of("trees", 3, k).map(s => ({ ...s, tall: s.tall * 1.1, wide: s.tall * 1.1 }))}><Surface colour={finish.bark} stuff="bark" clip={[]} seed={0.3} /></Copies></React.Fragment>)}
    {shapes.pine.map((g, k) => <React.Fragment key={`p${k}`}><Copies geometry={g} spots={of("pines", 2, k)} material={needles} tint /><Copies geometry={shapes.trunk} spots={of("pines", 2, k).map(s => ({ ...s, wide: s.wide * 0.6 }))}><Surface colour={finish.bark} stuff="bark" clip={[]} seed={0.3} /></Copies></React.Fragment>)}
    {shapes.palms.map((g, k) => <React.Fragment key={`c${k}`}><Copies geometry={g} spots={of("palms", 2, k)} material={palms} tint /><Copies geometry={shapes.palmTrunk} spots={of("palms", 2, k)}><Surface colour={finish.bark} stuff="bark" clip={[]} seed={0.6} /></Copies></React.Fragment>)}
    {[0, 1, 2].map(k => <Copies key={`r${k}`} geometry={boulder(`bank${k}`)} spots={of("rocks", 3, k).map(s => ({ ...s, tall: s.tall * 0.6, wide: s.tall * 0.8 }))}><Surface colour={finish.rock} stuff="stone" clip={[]} seed={0.2 + 0.2 * k} /></Copies>)}
    {shapes.house && [0, 1].map(k => <React.Fragment key={`h${k}`}>
      <Copies geometry={shapes.house!.walls} spots={square(of("houses", 2, k))}><Surface colour={k ? finish.plaster : finish.concrete} stuff="concrete" clip={[]} seed={0.4} /></Copies>
      <Copies geometry={shapes.house!.roof} spots={square(of("houses", 2, k))}><Surface colour={k ? finish.roof : finish.paint} stuff="paint" clip={[]} seed={0.5} /></Copies>
      <Copies geometry={shapes.house!.holes} spots={square(of("houses", 2, k))} shadow={false}>{glass}</Copies></React.Fragment>)}
    {shapes.building && <><Copies geometry={shapes.building.walls} spots={square(of("buildings"))}><Surface colour={finish.concrete} stuff="concrete" clip={[]} seed={0.4} /></Copies><Copies geometry={shapes.building.holes} spots={square(of("buildings"))} shadow={false}>{glass}</Copies></>}
    {shapes.mountains.map((g, k) => <Copies key={`m${k}`} geometry={g} spots={of("mountains", 3, k)} material={far} shadow={false} />)}
  </>;
};
