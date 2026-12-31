/** Finished logs, timbers, stone, concrete and steel: whole, half built, sagging, cracked, cut by the slice or in pieces. */
import React from "react";
import * as THREE from "three";
import { heap, pick } from "../../../lib/world/state";
import type { P3, Piece, ThingState, WorldStyle } from "../../../lib/world/types";
import { Surface, type Stuff } from "../finish";
import { useGeometry } from "../Ground";
import { bent, boulder, sheets, slab, splinters, trunk } from "./shapes";

type C = WorldStyle["finish"];
type Look = { finish: C; clip: THREE.Plane[] };
const none = () => 0;

/** One solid part whose shape is remade only when `id` changes. */
const Part: React.FC<{ id: string; make: () => THREE.BufferGeometry; colour: string; stuff: Stuff; seed: number; clip: THREE.Plane[]; flat?: boolean; at?: P3; turn?: P3; scale?: number | P3 }> =
  ({ id, make, colour, stuff, seed, clip, flat = false, at = [0, 0, 0], turn = [0, 0, 0], scale = 1 }) => {
    const g = useGeometry(make, id);
    return <mesh geometry={g} position={at} rotation={turn} scale={scale} castShadow receiveShadow><Surface colour={colour} stuff={stuff} seed={seed} flat={flat} clip={clip} /></mesh>;
  };

/** The cut a slice makes through something along z: how much of its width is left, and where the middle of that is. */
const cutTo = (z: number, w: number, clip: THREE.Plane[]): { z: number; w: number } | null => {
  const [back, front] = [z - w / 2, Math.min(z + w / 2, clip[0]?.constant ?? Infinity)];
  return front - back < 0.02 ? null : { z: (back + front) / 2, w: front - back };
};

type End = "sawn" | "broken" | "open";
const Log: React.FC<{ l: number; r: number; dip: (x: number) => number; key_: string; name: string; ends: [End, End] } & Look> = ({ l, r, dip, key_, name, ends, finish, clip }) => {
  const seed = pick(name, 1);
  const c = { seed, clip };
  return <>
    <Part id={`${key_} bark`} make={() => bent(trunk(l, r, name), dip)} colour={finish.bark} stuff="bark" flat {...c} />
    {ends.map((end, i) => {
      const s = i ? 1 : -1, x = (s * l) / 2, y = -dip(x);
      return <React.Fragment key={i}>
        <mesh position={[x - s * 0.004, y, 0]} rotation={[0, (s * Math.PI) / 2, 0]} scale={i ? 0.94 : 1.02} castShadow receiveShadow><circleGeometry args={[r, 28]} /><Surface colour={finish.cut_wood} stuff="cut-wood" {...c} /></mesh>
        {end === "broken" && <Part id={`${name} ${i} splinters ${r}`} make={() => splinters(r, `${name}${i}`)} colour={finish.cut_wood} stuff="cut-wood" at={[x, y, 0]} turn={[0, i ? 0 : Math.PI, 0]} {...c} />}
      </React.Fragment>;
    })}
    {/* Stubs of branches. */}
    {l > 3 && [0.17, 0.38, 0.71].map((u, i) => { const x = l * (u - 0.5), a = pick(name, i + 9) * 5; return <mesh key={i} position={[x, -dip(x) + Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95]} rotation={[a, 0, -0.35]} castShadow receiveShadow>
      <cylinderGeometry args={[r * 0.13, r * 0.2, r * 0.6, 12]} /><Surface colour={finish.bark} stuff="bark" {...c} /></mesh>; })}
  </>;
};

/** Squared timbers side by side, held by two crosspieces. */
const Timbers: React.FC<{ x0: number; x1: number; h: number; w: number; dip: (x: number) => number; key_: string; name: string } & Look> = ({ x0, x1, h, w, dip, key_, name, finish, clip }) => {
  const n = Math.max(1, Math.round(w / 0.52)), one = w / n;
  return <>{Array.from({ length: n }, (_, i) => {
    const z = (i + 0.5) * one - w / 2, off = 0.12 * (pick(name, i) - 0.5);
    return <Part key={i} id={`${key_} t${i}`} make={() => bent(slab(x0 + off, x1 + off, h * (0.95 + 0.05 * pick(name, i + 5)), one * 0.95), dip)} colour={finish.timber} stuff="timber" flat at={[0, 0, z]} seed={pick(name, i + 20)} clip={clip} />;
  })}</>;
};

/** Two flanges, a web and stiffeners. */
const Girder: React.FC<{ x0: number; x1: number; h: number; w: number; dip: (x: number) => number; key_: string; name: string } & Look> = ({ x0, x1, h, w, dip, key_, name, finish, clip }) => {
  const c = { colour: finish.paint, stuff: "paint" as const, seed: pick(name, 2), clip, flat: true };
  const ribs = Math.max(0, Math.floor((x1 - x0) / 1.5));
  return <>
    <Part id={`${key_} low`} make={() => bent(slab(x0, x1, 0.06, w), dip)} {...c} />
    <Part id={`${key_} top`} make={() => bent(slab(x0, x1, 0.06, w, h - 0.06), dip)} {...c} />
    <Part id={`${key_} web`} make={() => bent(slab(x0, x1, h - 0.12, 0.05, 0.06), dip)} {...c} />
    {Array.from({ length: ribs }, (_, i) => { const x = x0 + (i + 1) * 1.5 - 0.02; return x < x1 - 0.1 && <mesh key={i} position={[x, h / 2 - dip(x), 0]} castShadow receiveShadow><boxGeometry args={[0.03, h - 0.12, w * 0.86]} /><Surface {...c} flat={false} /></mesh>; })}
  </>;
};

const FLATS = new Set(["log", "beam", "deck", "girder"]);
/** Things that end in a different way each: a pier's lifts, a deck's edge, a box's sheets. */
export const RealStanding: React.FC<{ t: ThingState; colour: string } & Look> = ({ t, colour, finish, clip }) => {
  const [l, h, w] = t.size, [x, y, z] = t.at;
  const c = { finish, clip };
  if (t.kind === "stones") {
    const all = heap(t), many = all.length * t.built;
    return <>{all.map((s, i) => s.at[2] < (clip[0]?.constant ?? Infinity) && i < many && <mesh key={i} geometry={boulder(`s${i % 9}`)} position={s.at} rotation={s.turn} scale={s.r * Math.min(1, (many - i) * 1.5)} castShadow receiveShadow><Surface colour={finish.rock} stuff="stone" seed={pick(t.id, i + 400)} clip={[]} /></mesh>)}</>;
  }
  const tall = h * t.built;
  if (tall < 0.01) return null;
  if (t.kind === "wall-box") {
    const steel = { colour: finish.steel, stuff: "steel" as const, seed: pick(t.id, 1), clip };
    const side = (long: number, at: P3, turn: number) => <mesh key={at.join()} geometry={sheets(long, h)} position={at} rotation={[0, turn, 0]} scale={[1, t.built, 1]} castShadow receiveShadow><Surface {...steel} /></mesh>;
    const frame = (up: number) => [-1, 1].map(s => <React.Fragment key={`${up}${s}`}>
      <mesh position={[x + s * (l / 2 - 0.36), y + tall * up, z]} castShadow receiveShadow><boxGeometry args={[0.16, 0.2, w - 0.5]} /><Surface {...steel} /></mesh>
      <mesh position={[x, y + tall * up, z + s * (w / 2 - 0.36)]} castShadow receiveShadow><boxGeometry args={[l - 0.5, 0.2, 0.16]} /><Surface {...steel} /></mesh></React.Fragment>);
    return <>
      {side(l, [x - l / 2, y, z - w / 2], 0)}{side(l, [x + l / 2, y, z + w / 2], Math.PI)}
      {side(w, [x - l / 2, y, z + w / 2], Math.PI / 2)}{side(w, [x + l / 2, y, z - w / 2], -Math.PI / 2)}
      {frame(0.93)}
    </>;
  }
  if (!FLATS.has(t.kind) || h > l) {
    const cut = cutTo(z, w, clip);
    if (!cut) return null;
    // Poured in lifts, with a thin line where one met the next.
    const lifts = t.kind === "pier" && h > 2.4 ? Math.floor(tall / 1.5) : 0;
    const wood = t.kind === "pier" && l < 0.4;
    return <>
      <mesh position={[x, y + tall / 2, cut.z]} castShadow receiveShadow><boxGeometry args={[l, tall, cut.w]} /><Surface colour={wood ? finish.timber : finish.concrete} stuff={wood ? "timber" : "concrete"} seed={pick(t.id, 1)} clip={[]} /></mesh>
      {Array.from({ length: lifts }, (_, i) => <mesh key={i} position={[x, y + 1.5 * (i + 1), cut.z]}><boxGeometry args={[l + 0.008, 0.022, cut.w + 0.008]} /><Surface colour="#8E897D" stuff="concrete" clip={[]} /></mesh>)}
    </>;
  }
  // Long things: laid from the left when being built, and sagging in the middle.
  const x0 = Math.round((-l / 2) * 100) / 100, x1 = Math.round((-l / 2 + l * t.built) * 100) / 100, bendNow = Math.round(t.bend * 400) / 400;
  const dip = bendNow ? (u: number) => bendNow * (1 - Math.min(1, Math.abs(u) / (l / 2)) ** 2) : none;
  const key_ = `${t.id} ${x1.toFixed(2)} ${bendNow}`;
  const own = { dip, key_, name: t.id, ...c };
  const crack = Math.max(0, t.crack);
  return <group position={[x, y, 0]}>
    {t.kind === "log" && <group position={[(x0 + x1) / 2, h / 2, z]}><Log l={x1 - x0} r={h / 2} ends={["sawn", "sawn"]} {...own} /></group>}
    {t.kind === "beam" && <group position={[0, 0, z]}><Timbers x0={x0} x1={x1} h={h} w={w} {...own} /></group>}
    {t.kind === "girder" && <group position={[0, 0, z]}><Girder x0={x0} x1={x1} h={h} w={w} {...own} /></group>}
    {t.kind === "deck" && (() => { const cut = cutTo(z, w, clip); return cut && <>
      <Part id={`${key_} ${cut.w}`} make={() => bent(slab(x0, x1, h, cut.w), dip)} colour={finish.concrete} stuff="concrete" flat seed={pick(t.id, 1)} clip={[]} at={[0, 0, cut.z]} />
    </>; })()}
    {crack > 0 && [-0.024, -0.008, 0.012, 0.031].map((u, i) => {
      const at = l * u, up = h * crack * (0.55 + 0.45 * pick(t.id, i + 70));
      return <mesh key={i} position={[at, -dip(at) + up / 2 - 0.01, z]} rotation={[0, 0, (pick(t.id, i + 80) - 0.5) * 0.9]}><boxGeometry args={[0.035, up, w * 1.02]} /><meshStandardMaterial color={colour === "log" ? "#1E140C" : "#241C16"} roughness={1} clippingPlanes={clip} /></mesh>;
    })}
  </group>;
};

export const RealBroken: React.FC<{ t: ThingState; piece: Piece; index: number } & Look> = ({ t, piece, index, finish, clip }) => {
  const [l, h, w] = piece.size, name = `${t.id}${index}`, last = (t.pieces?.length ?? 1) - 1;
  const c = { dip: none, key_: `${name} ${l.toFixed(2)}`, name: t.id, finish, clip };
  if (t.kind === "stones") return piece.at[2] > (clip[0]?.constant ?? Infinity) ? null : <mesh geometry={boulder(`s${index % 9}`)} position={piece.at} rotation={piece.turn} scale={l / 2} castShadow receiveShadow><Surface colour={finish.rock} stuff="stone" seed={pick(t.id, index + 400)} clip={[]} /></mesh>;
  return <group position={piece.at} rotation={piece.turn}>
    {t.kind === "log" ? <Log l={l} r={h / 2} ends={[index === 0 ? "sawn" : "broken", index === last ? "sawn" : "broken"]} {...c} />
      : t.kind === "beam" ? <group position={[0, -h / 2, 0]}><Timbers x0={-l / 2} x1={l / 2} h={h} w={w} {...c} />
        {[...(index > 0 ? [-1] : []), ...(index < last ? [1] : [])].flatMap(s => Array.from({ length: Math.round(w / 0.52) }, (_, i, a = Math.round(w / 0.52)) => <Part key={`${s}${i}`} id={`${name} sp ${s}${i}`} make={() => splinters(h * 0.42, `${name}${s}${i}`)} colour={finish.cut_wood} stuff="cut-wood" at={[(s * l) / 2, h / 2, ((i + 0.5) / a - 0.5) * w]} turn={[0, s > 0 ? 0 : Math.PI, 0]} seed={pick(name, i)} clip={clip} />))}</group>
        : t.kind === "girder" ? <group position={[0, -h / 2, 0]}><Girder x0={-l / 2} x1={l / 2} h={h} w={w} {...c} /></group>
          : <mesh castShadow receiveShadow><boxGeometry args={[l, h, w]} /><Surface colour={t.kind === "wall-box" ? finish.steel : finish.concrete} stuff={t.kind === "wall-box" ? "steel" : "concrete"} seed={pick(name, 1)} clip={clip} /></mesh>}
  </group>;
};
