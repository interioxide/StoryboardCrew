/** A glass and a pail that tip by themselves over the bowl, and the water that falls from them. Metres. */
import React, { useMemo } from "react";
import * as THREE from "three";
import { bowlAt } from "../../lib/toilet/shape";
import type { Flow } from "../../lib/toilet/stages";
import { made } from "../realistic/made";
import { streamWater, type WaterUniforms } from "./materials";
import { stream } from "./shapes";

type Vessel = { lip: readonly [number, number, number]; height: number; top: number; base: number; thick: number; push: number; tilt: number };
const GLASS: Vessel = { lip: [0.235, 0.56, -0.05], height: 0.125, top: 0.036, base: 0.028, thick: 0.0045, push: 0.2, tilt: 1.32 };
const PAIL: Vessel = { lip: [0.215, 0.545, -0.06], height: 0.23, top: 0.125, base: 0.095, thick: 0.046, push: 0.5, tilt: 1.5 };

const Poured: React.FC<{ v: Vessel; flow: Flow; u: WaterUniforms; shown: number; children: React.ReactNode }> = ({ v, flow, u, shown, children }) => {
  const strength = useMemo(() => ({ value: 0 }), []);
  const skin = useMemo(() => streamWater(u, strength), [u, strength]);
  strength.value = shown * (v === GLASS ? Math.min(1, flow.stream * 3.4) : flow.stream);
  const b = bowlAt(flow.level);
  const fall = useMemo(() => stream(v.lip, [b.back + (b.front - b.back) * 0.5, flow.level, -0.03], v.thick, v.push), [v, b.back, b.front, flow.level]);
  if (shown < 0.01) return null;
  const tilt = flow.tip * v.tilt;
  // It turns about its lip, which stays over the bowl, and comes down into the picture from above.
  return (
    <>
      <group position={[v.lip[0], v.lip[1] + (1 - shown) * 0.5, v.lip[2]]} rotation={[0, 0, tilt]}>
        <group position={[v.top, -v.height, 0]}>{children}</group>
      </group>
      {strength.value > 0.01 && <mesh geometry={fall} material={skin} renderOrder={8} />}
    </>
  );
};

const lathe = (points: [number, number][]) => new THREE.LatheGeometry(points.map(p => new THREE.Vector2(...p)), 64);

export const Glass: React.FC<{ flow: Flow; u: WaterUniforms }> = ({ flow, u }) => {
  const v = GLASS;
  const g = useMemo(() => lathe([[0, 0], [v.base, 0], [v.top, v.height], [v.top - 0.002, v.height], [v.base - 0.002, 0.008], [0, 0.008]]), [v]);
  const skin = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#DDEFF2", roughness: 0.05, transparent: true, opacity: 0.34, side: THREE.DoubleSide, ...made("glass") }), []);
  const full = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#2C93B4", roughness: 0.08, transparent: true, opacity: 0.72, ...made("glass") }), []);
  const left = 1 - 0.55 * flow.tip;
  return (
    <Poured v={v} flow={flow} u={u} shown={flow.glass}>
      <mesh geometry={g} material={skin} renderOrder={10} />
      <mesh position={[0, 0.008 + 0.05 * left, 0]} material={full} renderOrder={9}><cylinderGeometry args={[v.base + 0.006 * left, v.base - 0.003, 0.1 * left, 40]} /></mesh>
    </Poured>
  );
};

export const Pail: React.FC<{ flow: Flow; u: WaterUniforms; skin: THREE.Material }> = ({ flow, u, skin }) => {
  const v = PAIL;
  const g = useMemo(() => lathe([[0, 0], [v.base, 0], [v.base + 0.004, 0.01], [v.top - 0.008, v.height * 0.8], [v.top - 0.002, v.height * 0.82], [v.top, v.height], [v.top + 0.007, v.height], [v.top + 0.007, v.height - 0.012], [v.top - 0.004, v.height - 0.014], [v.base - 0.002, 0.006], [0, 0.006]]), [v]);
  const wire = useMemo(() => new THREE.MeshStandardMaterial({ color: "#B9BEC2", metalness: 1, roughness: 0.3, ...made("metal") }), []);
  return (
    <Poured v={v} flow={flow} u={u} shown={flow.pail}>
      <mesh geometry={g} material={skin} castShadow />
      <mesh position={[0, v.height - 0.01, 0]} rotation={[1.45 - 0.5 * flow.tip, Math.PI / 2, 0, "YXZ"]} material={wire} castShadow><torusGeometry args={[v.top + 0.004, 0.0028, 10, 48, Math.PI]} /></mesh>
    </Poured>
  );
};
