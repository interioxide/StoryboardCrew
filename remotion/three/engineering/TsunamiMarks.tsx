/** The sea over a seabed, and the two waves that leave the place where the floor lifted. */
import React, { useMemo } from "react";
import * as THREE from "three";
import { bed, crestAt, depthAt, shoaled, waveSpeed, type Coast } from "../../lib/model/tsunami";

/** Half width of a crest in deep water, as a share of the block. */
const WIDTH = 0.05;

/** How high the sea stands above rest at `x`, `seconds` after the floor lifted. `height` is one wave's in deep water. */
export function surfaceAt(c: Coast, source: number, height: number, seconds: number, x: number): number {
  if (seconds < 0) return 0;
  return [1, -1].reduce((sum, way) => {
    const crest = crestAt(c, source, way, seconds);
    // A crest is as long as the distance it runs in the same time: shorter where it is slower.
    const wide = (c.right - c.left) * WIDTH * (waveSpeed(depthAt(c, crest)) / waveSpeed(c.deep));
    const high = shoaled(height, c.deep, depthAt(c, crest));
    return sum + high * Math.exp(-(((x - crest) / wide) ** 2));
  }, 0);
}

export function Sea({ coast, tall, waveTall, source, height, seconds, depth, color, rock }: {
  coast: Coast; tall: number; waveTall: number; source: number; height: number; seconds: number; depth: number; color: string; rock: string;
}) {
  // The floor lifts by as much as the water over it first stands: two waves' height.
  const lift = 2 * height * waveTall * Math.min(1, Math.max(0, seconds / 45));
  const lifted = useMemo(() => {
    const wide = (coast.right - coast.left) * WIDTH;
    const xs = Array.from({ length: 41 }, (_, i) => source - 2 * wide + (wide * i) / 10);
    const floor = (x: number) => bed(coast, x) * tall;
    const shape = new THREE.Shape([
      ...xs.map(x => new THREE.Vector2(x, floor(x))),
      ...[...xs].reverse().map(x => new THREE.Vector2(x, floor(x) + lift * Math.exp(-(((x - source) / wide) ** 2)))),
    ]);
    return new THREE.ExtrudeGeometry(shape, { depth: depth * 1.06, bevelEnabled: false }).translate(0, 0, (-depth * 1.06) / 2);
  }, [coast, tall, source, lift, depth]);
  const geometry = useMemo(() => {
    const n = 220;
    const end = coast.shoreAt + (coast.right - coast.shoreAt) * 0.25;
    const xs = Array.from({ length: n + 1 }, (_, i) => coast.left + ((end - coast.left) * i) / n);
    const top = xs.map(x => {
      const rise = surfaceAt(coast, source, height, seconds, x) * waveTall;
      return [x, Math.max(bed(coast, x) * tall, x > coast.shoreAt ? Math.min(rise, coast.land * tall) : rise)] as const;
    });
    const shape = new THREE.Shape([
      ...xs.map(x => new THREE.Vector2(x, bed(coast, x) * tall)),
      ...[...top].reverse().map(([x, y]) => new THREE.Vector2(x, y)),
    ]);
    return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
  }, [coast, tall, waveTall, source, height, seconds, depth]);
  return (
    <>
      {lift > 0 && (
        <mesh geometry={lifted}>
          <meshStandardMaterial color={rock} roughness={0.9} />
        </mesh>
      )}
      <mesh geometry={geometry}>
        <meshStandardMaterial color={color} roughness={0.25} transparent opacity={0.82} />
      </mesh>
    </>
  );
}
