/** Arrows for what cannot be seen: air pressing on the bowl, the pull of falling water, the way up, and air getting in. Metres. */
import React, { useMemo } from "react";
import * as THREE from "three";
import { along, bowlAt, CREST, S_OUTLET } from "../../lib/toilet/shape";
import type { Flow } from "../../lib/toilet/stages";
import { made } from "../realistic/made";

const arrow = (long: number, wide: number) => {
  const s = new THREE.Shape([[-0.32, 0], [0.32, 0], [0.32, 0.55], [0.85, 0.55], [0, 1], [-0.85, 0.55], [-0.32, 0.55]].map(([x, y]) => new THREE.Vector2(x! * wide, (y! - 0.5) * long)));
  return new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelSize: 0.0016, bevelThickness: 0.0016, bevelSegments: 3 });
};
type Placed = { at: readonly [number, number]; way: readonly [number, number]; phase: number };

export const Marks: React.FC<{ shows: (kind: string) => number; flow: Flow; clock: number }> = ({ shows, flow, clock }) => {
  const g = useMemo(() => ({ big: arrow(0.085, 0.024), small: arrow(0.042, 0.0155) }), []);
  const skins = useMemo(() => Object.fromEntries((["#FFC93C", "#FFFFFF", "#FF6B4A"] as const).map(c => [c, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.28, roughness: 0.4, transparent: true, ...made("plastic") })])), []);
  const draw = (kind: string, colour: string, shape: THREE.BufferGeometry, list: Placed[], travel: number) => {
    const k = shows(kind);
    if (k < 0.01) return null;
    const skin = skins[colour]!;
    return list.map((p, i) => {
      const beat = (clock * 0.9 + p.phase) % 1, slide = kind === "press" ? travel * 0.5 * Math.sin(clock * 5) : (beat - 0.5) * travel;
      return (
        <mesh key={`${kind}${i}`} geometry={shape} material={skin} position={[p.at[0] + p.way[0] * slide, p.at[1] + p.way[1] * slide, 0.006]}
          rotation={[0, 0, Math.atan2(p.way[1], p.way[0]) - Math.PI / 2]} scale={k * (kind === "press" ? 1 : Math.min(1, 5 * beat, 5 * (1 - beat)))} renderOrder={20} />
      );
    });
  };
  const b = bowlAt(flow.level), inPipe = (s: number, phase: number): Placed => ({ ...along(s), phase });
  return (
    <>
      {draw("press", "#FFC93C", g.big, [0.3, 0.55, 0.8].map((x): Placed => ({ at: [b.back + (b.front - b.back) * x, flow.level + 0.075], way: [0, -1], phase: 0.15 })), 0.03)}
      {draw("pull", "#FFFFFF", g.small, [0.13, 0.23, 0.33].map((d, i) => inPipe(CREST.s + d, i * 0.33)), 0.09)}
      {draw("climb", "#FFFFFF", g.small, [0.14, 0.21].map((d, i) => inPipe(S_OUTLET + d, i * 0.5)), 0.05)}
      {draw("air", "#FF6B4A", g.small, [0].map((i): Placed => ({ at: [0.15 - i * 0.055, 0.19 - i * 0.02], way: [-0.94, -0.34], phase: i * 0.4 })), 0.06)}
    </>
  );
};
