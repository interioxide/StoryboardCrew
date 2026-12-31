/** Dust, spray and splinters where something lands or breaks. All of it follows from how far each burst has got. */
import React from "react";
import * as THREE from "three";
import { pick } from "../../../lib/world/state";
import type { P3, WorldState, WorldStyle } from "../../../lib/world/types";
import { Puffs, Streaks, type Puff, type Streak } from "../../realistic/particles";
import { Surface } from "../finish";

type Burst = WorldState["puffs"][number];
const key = (b: Burst, i: number, k: number) => pick(`${b.kind}${b.at[0].toFixed(1)}${b.at[2].toFixed(1)}${k}`, i);
/** Where something thrown from `from` is after `s` seconds. */
const thrown = (from: P3, v: P3, s: number): [number, number, number] => [from[0] + v[0] * s, from[1] + v[1] * s - 4.9 * s * s, from[2] + v[2] * s];

const dust = (b: Burst): Puff[] => Array.from({ length: 34 }, (_, i) => {
  const [a, out] = [key(b, i, 1) * Math.PI * 2, b.size * (0.35 + 0.75 * key(b, i, 2)) * b.p ** 0.45];
  return { at: [b.at[0] + Math.cos(a) * out, b.at[1] + 0.15 + 0.7 * b.p * key(b, i, 3) * Math.min(1.6, b.size), b.at[2] + Math.sin(a) * out * 0.7], size: (0.25 + 0.55 * b.p) * (0.6 + 0.8 * key(b, i, 4)), turn: key(b, i, 5) * 6 + b.p, alpha: 0.42 * (1 - b.p) ** 1.3 * Math.min(1, b.p * 12), color: "#B79E7C" };
});
const mist = (b: Burst): Puff[] => Array.from({ length: 20 }, (_, i) => {
  const [a, out] = [key(b, i, 1) * Math.PI * 2, b.size * 0.6 * key(b, i, 2) * b.p ** 0.5];
  return { at: [b.at[0] + Math.cos(a) * out, b.at[1] + 2.6 * (0.3 + key(b, i, 3)) * 4 * b.p * (1 - b.p) * 0.6, b.at[2] + Math.sin(a) * out * 0.7], size: 0.3 + 0.7 * b.p, turn: key(b, i, 5) * 6, alpha: 0.34 * (1 - b.p) * Math.min(1, b.p * 10), color: "#E9F2F4" };
});
const spray = (b: Burst): Streak[] => Array.from({ length: 260 }, (_, i): Streak => {
  const a = key(b, i, 6) * Math.PI * 2, up = 3 + 5.2 * key(b, i, 7), side = (0.4 + 2.4 * key(b, i, 8)) * Math.min(1.4, b.size / 3), s = b.p * 1.15;
  const from: P3 = [b.at[0] + (key(b, i, 9) - 0.5) * b.size, b.at[1], b.at[2] + (key(b, i, 10) - 0.5) * b.size * 0.4], v: P3 = [Math.cos(a) * side, up, Math.sin(a) * side];
  const [now, before] = [thrown(from, v, s), thrown(from, v, Math.max(0, s - 0.016))];
  return { from: before, to: now, width: 0.01 + 0.022 * key(b, i, 11) ** 2, alpha: now[1] < b.at[1] - 0.05 ? 0 : 0.85, color: "#EEF6F8" };
});

export const RealBursts: React.FC<{ bursts: readonly Burst[]; finish: WorldStyle["finish"]; seconds: number }> = ({ bursts, finish, seconds }) => {
  const [dry, wet, chips] = [bursts.filter(b => b.kind === "dust"), bursts.filter(b => b.kind === "splash"), bursts.filter(b => b.kind === "chips")];
  return <>
    {dry.length + wet.length > 0 && <Puffs puffs={[...dry.flatMap(dust), ...wet.flatMap(mist)]} soft={0.6} />}
    {wet.length > 0 && <Streaks streaks={wet.flatMap(spray)} glow={false} />}
    {chips.flatMap((b, n) => Array.from({ length: 36 }, (_, i) => {
      const a = key(b, i, 1) * Math.PI * 2, v: P3 = [Math.cos(a) * (0.6 + 2.6 * key(b, i, 2)), 0.8 + 3.6 * key(b, i, 3), Math.sin(a) * (0.6 + 2 * key(b, i, 2))];
      const long = 0.05 + 0.2 * key(b, i, 4) ** 2;
      return <mesh key={`${n}-${i}`} position={thrown([b.at[0] + (key(b, i, 7) - 0.5) * 0.7, b.at[1], b.at[2]], v, b.p * seconds)} rotation={[key(b, i, 5) * 6 + b.p * 9, key(b, i, 6) * 6, b.p * 14 * (key(b, i, 8) - 0.5)]} scale={1 - THREE.MathUtils.smoothstep(b.p, 0.8, 1)} castShadow>
        <boxGeometry args={[long, 0.014, 0.022]} /><Surface colour={finish.cut_wood} stuff="cut-wood" seed={0.5} clip={[]} /></mesh>;
    }))}
  </>;
};
