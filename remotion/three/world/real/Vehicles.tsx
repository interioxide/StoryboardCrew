/** Finished carts, trucks, benches and cranes, drawn to the size a script gives them and facing x, with their underside on y = 0. */
import React from "react";
import * as THREE from "three";
import type { P3, WorldStyle } from "../../../lib/world/types";
import { Surface, type Stuff } from "../finish";
import { boulder } from "./shapes";

type Look = { finish: WorldStyle["finish"]; colours: WorldStyle["colours"]; clip: THREE.Plane[] };
const made = new Map<string, THREE.BufferGeometry>();
const once = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => { if (!made.has(key)) made.set(key, make()); return made.get(key)!; };
/** A box with softened edges, about its own middle. */
const soft = (l: number, h: number, w: number, r = 0.03) => once(`soft ${l.toFixed(3)} ${h.toFixed(3)} ${w.toFixed(3)} ${r}`, () => {
  const s = new THREE.Shape(), [x, y] = [l / 2 - r, h / 2 - r];
  s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, w - 2 * r), bevelSize: r, bevelThickness: r, bevelSegments: 3 });
  g.translate(0, 0, -(w - 2 * r) / 2);
  return g;
});
/** A side view, in shares of the height and length, pushed out to a width with softened edges. */
const outline = (key: string, points: readonly (readonly [number, number])[], w: number, r = 0.05) => once(`${key} ${w.toFixed(2)}`, () => {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth: w - 2 * r, bevelSize: r, bevelThickness: r, bevelOffset: -r, bevelSegments: 4 });
  g.translate(0, 0, -(w - 2 * r) / 2);
  return g;
});

const Part: React.FC<{ g: THREE.BufferGeometry; at?: P3; turn?: P3; size?: P3 | number; colour: string; stuff: Stuff; seed?: number; clip: THREE.Plane[] }> = ({ g, at = [0, 0, 0], turn = [0, 0, 0], size = 1, ...paint }) =>
  <mesh geometry={g} position={at} rotation={turn} scale={size} castShadow receiveShadow><Surface {...paint} /></mesh>;
const Glass: React.FC<{ g: THREE.BufferGeometry; at?: P3; turn?: P3; clip: THREE.Plane[] }> = ({ g, at = [0, 0, 0], turn = [0, 0, 0], clip }) =>
  <mesh geometry={g} position={at} rotation={turn}><meshStandardMaterial color="#1B2A31" roughness={0.06} metalness={0.3} envMapIntensity={1.6} clippingPlanes={clip} /></mesh>;

/** A tyre on a steel wheel with holes, turning as it rolls. */
const Tyre: React.FC<{ at: P3; r: number; wide: number; roll: number } & Look> = ({ at, r, wide, roll, clip }) => (
  <group position={at} rotation={[0, 0, -roll / r]}>
    <Part g={once("tyre", () => new THREE.LatheGeometry([[0.6, -0.5], [0.9, -0.5], [0.985, -0.4], [1, -0.2], [1, 0.2], [0.985, 0.4], [0.9, 0.5], [0.6, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 40).rotateX(Math.PI / 2))} size={[r, r, wide]} colour="#26272A" stuff="rubber" clip={clip} />
    {Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * Math.PI * 2; return <Part key={i} g={once("lug", () => new THREE.BoxGeometry(1, 1, 1))} at={[Math.cos(a) * r, Math.sin(a) * r, 0]} turn={[0, 0, a]} size={[0.025, r * 0.13, wide * 0.92]} colour="#1E1F21" stuff="rubber" clip={clip} />; })}
    <Part g={once("rim", () => new THREE.CylinderGeometry(1, 1, 1, 32).rotateX(Math.PI / 2))} size={[r * 0.6, r * 0.6, wide * 0.72]} colour="#A9ABA6" stuff="paint" clip={clip} />
    {[-1, 1].map(s => <React.Fragment key={s}>
      <Part g={once("hub", () => new THREE.CylinderGeometry(1, 1.25, 1, 20).rotateX(Math.PI / 2))} at={[0, 0, s * wide * 0.4]} size={[r * 0.17, r * 0.17, wide * 0.2]} colour="#6F726F" stuff="steel" clip={clip} />
      {Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2; return <Part key={i} g={once("hole", () => new THREE.CylinderGeometry(1, 1, 1, 14).rotateX(Math.PI / 2))} at={[Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4, s * wide * 0.345]} size={[r * 0.08, r * 0.08, wide * 0.06]} colour="#2B2C2D" stuff="rubber" clip={clip} />; })}
    </React.Fragment>)}
  </group>
);

/** Cab over the engine, ribbed cargo body, and wheels where the draft has them. */
export const Truck: React.FC<{ size: P3; travelled: number } & Look> = ({ size: [l, h, w], travelled, ...look }) => {
  const { finish, colours, clip } = look, r = h * 0.17, p = { clip };
  const cab0 = l * 0.27, cabL = l * 0.23, floor = r * 1.25, cabTop = h * 0.83, cw = w * 0.94;
  const paint = { colour: colours.vehicle, stuff: "paint" as const, seed: 0.3, clip }, grey = { colour: "#3A3D40", stuff: "steel" as const, clip };
  const bodyL = l * 0.735, bodyX = -l * 0.5 + bodyL / 2, bodyY = floor + 0.16, bodyH = h - bodyY;
  const side = (z: number) => <Glass g={outline(`truck side ${l}`, [[0.12 * cabL, 0], [0.8 * cabL, 0], [0.7 * cabL, h * 0.25], [0.12 * cabL, h * 0.25]], 0.02, 0.004)} at={[cab0, h * 0.5, z]} clip={clip} />;
  return <>
    <Part g={outline(`cab ${l} ${h}`, [[0, floor * 0.9], [cabL, floor * 0.75], [cabL * 1.02, h * 0.46], [cabL * 0.86, cabTop - 0.05], [cabL * 0.76, cabTop], [0, cabTop]], cw, 0.07)} at={[cab0, 0, 0]} {...paint} />
    {side(cw / 2 + 0.002)}{side(-cw / 2 - 0.002)}
    <Glass g={soft(0.03, h * 0.27, cw * 0.84, 0.012)} at={[cab0 + cabL * 0.945, h * 0.632, 0]} turn={[0, 0, 0.27]} clip={clip} />
    <Part g={soft(0.16, h * 0.1, cw * 1.02, 0.04)} at={[cab0 + cabL + 0.03, floor * 0.86, 0]} {...grey} />
    <Part g={soft(0.04, h * 0.1, cw * 0.56, 0.012)} at={[cab0 + cabL + 0.005, h * 0.37, 0]} {...grey} />
    {[-1, 1].map(s => <React.Fragment key={s}>
      <mesh position={[cab0 + cabL + 0.01, h * 0.31, s * cw * 0.38]}><boxGeometry args={[0.05, 0.17, 0.3]} /><meshStandardMaterial color="#F4F1E4" roughness={0.12} envMapIntensity={1.5} clippingPlanes={clip} /></mesh>
      <Part g={soft(0.05, 0.42, 0.2, 0.015)} at={[cab0 + cabL * 0.93, h * 0.62, s * (cw / 2 + 0.17)]} {...grey} />
      <Part g={once("bar", () => new THREE.CylinderGeometry(0.014, 0.014, 0.24, 8).rotateX(Math.PI / 2))} at={[cab0 + cabL * 0.93, h * 0.66, s * (cw / 2 + 0.05)]} {...grey} />
      <Part g={soft(l * 0.9, 0.2, 0.09, 0.015)} at={[-l * 0.03, floor, s * w * 0.2]} {...grey} />
      <Part g={soft(0.2, 0.035, 0.05, 0.01)} at={[cab0 + cabL * 0.24, h * 0.47, s * (cw / 2 + 0.02)]} {...grey} />
    </React.Fragment>)}
    <Part g={soft(bodyL, bodyH, w, 0.05)} at={[bodyX, bodyY + bodyH / 2, 0]} colour={colours.load} stuff="paint" seed={0.6} {...p} />
    {[-1, 1].flatMap(s => Array.from({ length: 13 }, (_, i) => <Part key={`${s}${i}`} g={soft(0.05, bodyH * 0.9, 0.03, 0.01)} at={[bodyX + (i / 12 - 0.5) * (bodyL - 0.3), bodyY + bodyH / 2, s * (w / 2 + 0.008)]} colour={colours.load} stuff="paint" seed={0.6} {...p} />))}
    {[-1, 1].map(s => <Part key={s} g={soft(bodyL, 0.1, 0.05, 0.015)} at={[bodyX, bodyY + 0.04, s * (w / 2 + 0.01)]} {...grey} />)}
    {[-0.36, -0.2, 0.36].flatMap(x => [-1, 1].map(s => <React.Fragment key={`${x}${s}`}>
      <Tyre at={[l * x, r, s * (w / 2 - 0.16)]} r={r} wide={0.3} roll={travelled} {...look} />
      <Part g={once(`arch ${r}`, () => new THREE.CylinderGeometry(r * 1.14, r * 1.14, 0.34, 24, 1, true, -Math.PI * 0.42, Math.PI * 0.84).rotateX(Math.PI / 2).rotateZ(Math.PI))} at={[l * x, r, s * (w / 2 - 0.15)]} colour={finish.steel} stuff="rubber" {...p} />
    </React.Fragment>))}
  </>;
};

/** A two-wheeled wooden cart with spoked wheels and a load of cut stone. */
export const Cart: React.FC<{ size: P3; travelled: number } & Look> = ({ size: [l, h, w], travelled, finish, clip }) => {
  const r = h * 0.3, deck = h * 0.55, wood = { colour: finish.timber, stuff: "timber" as const, clip };
  const planks = 6, one = (w * 0.8) / planks;
  return <>
    {Array.from({ length: planks }, (_, i) => <Part key={i} g={soft(l, 0.07, one * 0.94, 0.01)} at={[0, deck, (i + 0.5 - planks / 2) * one]} seed={i / 7} {...wood} />)}
    {[-1, 1].map(s => <React.Fragment key={s}>
      <Part g={soft(l * 0.98, 0.14, 0.1, 0.015)} at={[0, deck - 0.1, s * w * 0.27]} seed={0.4} {...wood} />
      {[0.1, 0.26].map(u => <Part key={u} g={soft(l * 0.96, 0.1, 0.045, 0.01)} at={[0, deck + u * h * 0.6 + 0.06, s * w * 0.39]} seed={0.2 + u} {...wood} />)}
      {[-0.46, -0.15, 0.15, 0.46].map(x => <Part key={x} g={soft(0.07, h * 0.24, 0.06, 0.01)} at={[l * x, deck + h * 0.1, s * w * 0.42]} seed={0.5 + x} {...wood} />)}
      <group position={[0, r, s * w * 0.5]} rotation={[0, 0, -travelled / r]}>
        <Part g={once("felloe", () => new THREE.TorusGeometry(0.9, 0.085, 10, 40).scale(1, 1, 1.1))} size={r} {...wood} />
        <Part g={once("iron", () => new THREE.CylinderGeometry(1, 1, 0.16, 48, 1, true).rotateX(Math.PI / 2))} size={r} colour="#4A4643" stuff="steel" clip={clip} />
        <Part g={once("nave", () => new THREE.CylinderGeometry(0.16, 0.19, 0.42, 18).rotateX(Math.PI / 2))} size={r} {...wood} />
        {Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return <Part key={i} g={once("spoke", () => new THREE.CylinderGeometry(0.032, 0.05, 0.78, 8).translate(0, 0.5, 0))} turn={[0, 0, a]} size={r} seed={i / 11} {...wood} />; })}
      </group>
    </React.Fragment>)}
    <Part g={once("axle", () => new THREE.CylinderGeometry(0.05, 0.05, 1, 12).rotateX(Math.PI / 2))} at={[0, r, 0]} size={[1, 1, w]} colour="#4A4643" stuff="steel" clip={clip} />
    {([[-0.3, 0, -0.16], [-0.02, 0, -0.17], [0.27, 0, -0.14], [-0.28, 0, 0.17], [0.0, 0, 0.15], [0.28, 0, 0.17], [-0.17, 1, 0], [0.13, 1, 0.02]] as const).map(([x, up, z], i) =>
      <Part key={i} g={boulder(`load${i % 4}`)} at={[l * x, deck + 0.05 + h * (0.105 + up * 0.17), w * z]} turn={[0, i * 1.57, 0]} size={[l * 0.125, h * 0.105, w * 0.155]} colour="#B9B4A6" stuff="stone" seed={i / 9} clip={clip} />)}
  </>;
};

/** A seat hewn from half a log, bark still on underneath, on two stumps. */
export const Bench: React.FC<{ size: P3 } & Look> = ({ size: [l, h, w], finish, clip }) => {
  const r = w / 2;
  return <>
    <Part g={once("half log", () => new THREE.CylinderGeometry(1, 0.94, 1, 24, 6, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2))} at={[0, h, 0]} size={[l, h * 0.45, r]} colour={finish.bark} stuff="bark" clip={clip} />
    <Part g={soft(1, 1, 1, 0.01)} at={[0, h - 0.012, 0]} size={[l, 0.026, w * 0.97]} colour={finish.cut_wood} stuff="timber" clip={clip} />
    {[-1, 1].map(s => <mesh key={s} position={[(s * l) / 2, h, 0]} rotation={[0, (s * Math.PI) / 2, 0]} scale={[r, h * 0.45, 1]}><circleGeometry args={[1, 24, Math.PI, Math.PI]} /><Surface colour={finish.cut_wood} stuff="cut-wood" clip={clip} /></mesh>)}
    {[-0.32, 0.32].map(x => <Part key={x} g={once("stump", () => new THREE.CylinderGeometry(0.85, 1, 1, 20))} at={[l * x, h * 0.32, 0]} size={[r * 0.72, h * 0.64, r * 0.8]} colour={finish.bark} stuff="bark" clip={clip} />)}
  </>;
};

/** A tower crane: lattice mast and jib, cab, counterweight. */
export const Crane: React.FC<{ size: P3 } & Look> = ({ size: [l, h, w], colours, clip }) => {
  const m = Math.max(0.5, l * 0.05), steel = { colour: colours.vehicle, stuff: "paint" as const, clip };
  const lattice = (long: number, wide: number, key: string) => {
    const n = Math.max(2, Math.round(long / (wide * 1.2))), step = long / n, bar = wide * 0.09, slant = Math.hypot(step, wide);
    return <React.Fragment key={key}>
      {[-1, 1].flatMap(a => [-1, 1].map(b => <Part key={`${a}${b}`} g={soft(1, 1, 1, 0.01)} at={[(a * wide) / 2, long / 2, (b * wide) / 2]} size={[bar, long, bar]} {...steel} />))}
      {Array.from({ length: n }, (_, i) => [0, 1, 2, 3].map(k => <group key={`${i}${k}`} position={[0, (i + 0.5) * step, 0]} rotation={[0, (k * Math.PI) / 2, 0]}>
        <Part g={soft(1, 1, 1, 0.01)} at={[0, 0, wide / 2]} turn={[0, 0, (i % 2 ? 1 : -1) * Math.atan2(wide, step)]} size={[bar * 0.6, slant, bar * 0.6]} {...steel} /></group>))}
    </React.Fragment>;
  };
  return <>
    <Part g={soft(l * 0.3, h * 0.05, w, 0.05)} at={[0, h * 0.025, 0]} colour="#A7A297" stuff="concrete" clip={clip} />
    {lattice(h * 0.94, m, "mast")}
    <group position={[-l * 0.28, h * 0.92, 0]} rotation={[0, 0, -Math.PI / 2]}>{lattice(l, m * 0.8, "jib")}</group>
    <Part g={soft(m * 1.4, m * 1.5, m * 1.2, 0.05)} at={[m * 1.1, h * 0.87, 0]} {...steel} />
    <Part g={soft(m * 2, m * 1.6, m * 1.1, 0.05)} at={[-l * 0.24, h * 0.88, 0]} colour="#A7A297" stuff="concrete" clip={clip} />
  </>;
};
