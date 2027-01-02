/** Rock patterns on cut faces, spreading waves, and which way is north. */
import React, { useMemo } from "react";
import * as THREE from "three";
import type { Rock } from "../../lib/model/terrain";

type Point = [number, number];

const inside = ([x, y]: Point, outline: Point[]) => outline.reduce((odd, a, i) => {
  const b = outline[(i + 1) % outline.length]!;
  return (a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0] ? !odd : odd;
}, false);

/** Each rock's mark as line segments round (0, 0), one unit across: shape tells them apart without colour. */
const GLYPHS: Partial<Record<Rock, Point[]>> = {
  sandstone: [[-0.1, 0], [0.1, 0], [0, -0.1], [0, 0.1]],
  limestone: [[-0.5, 0.3], [0.5, 0.3], [0, 0.3], [0, -0.3]],
  shale: [[-0.45, 0], [0.45, 0]],
  basalt: [[-0.3, 0.3], [0, -0.3], [0, -0.3], [0.3, 0.3]],
  granite: [[-0.3, 0], [0.3, 0], [0, -0.3], [0, 0.3]],
  ash: [[-0.2, -0.2], [0.2, 0.2]],
};

/** Line segments filling a layer's face with its pattern, `spacing` apart, as [x, y] pairs. */
export function patternPoints(outline: Point[], rock: Rock, spacing: number): Point[] {
  const glyph = GLYPHS[rock];
  if (!glyph) return [];
  const xs = outline.map(p => p[0]);
  const ys = outline.map(p => p[1]);
  const out: Point[] = [];
  let row = 0;
  for (let y = Math.min(...ys) + spacing / 2; y < Math.max(...ys); y += spacing, row++) {
    for (let x = Math.min(...xs) + (row % 2 ? spacing : spacing / 2); x < Math.max(...xs); x += spacing) {
      const at = glyph.map(([gx, gy]): Point => [x + gx * spacing * 0.6, y + gy * spacing * 0.6]);
      if (at.every(p => inside(p, outline))) out.push(...at);
    }
  }
  return out;
}

export function Lines({ points, color, order = 2 }: { points: [number, number, number][]; color: string; order?: number }) {
  const geometry = useMemo(() => new THREE.BufferGeometry().setFromPoints(points.map(p => new THREE.Vector3(...p))), [points]);
  return (
    <lineSegments geometry={geometry} renderOrder={order}>
      <lineBasicMaterial color={color} toneMapped={false} />
    </lineSegments>
  );
}

/** A wavefront: a flat ring of `radius` on the cut face, only where it is inside the block. */
export function Wave({ centre, radius, thick, color, box }: { centre: [number, number, number]; radius: number; thick: number; color: string; box: { min: number[]; max: number[] } }) {
  if (radius <= 0) return null;
  const n = 180;
  const at = (i: number): [number, number] => [centre[0] + radius * Math.cos((i / n) * Math.PI * 2), centre[1] + radius * Math.sin((i / n) * Math.PI * 2)];
  const within = ([x, y]: [number, number]) => x >= box.min[0]! && x <= box.max[0]! && y >= box.min[1]! && y <= box.max[1]!;
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const [a, b] = [at(i), at(i + 1)];
        if (!within(a) || !within(b)) return null;
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return (
          <mesh key={i} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, centre[2]]} rotation={[0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])]} renderOrder={1002}>
            <boxGeometry args={[length * 1.05, thick, thick]} />
            <meshBasicMaterial color={color} toneMapped={false} depthTest={false} />
          </mesh>
        );
      })}
    </>
  );
}
