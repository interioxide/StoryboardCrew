/** The land and river of a draft world in plain colours, and the sheets that the finished ones are made of too. Both end at a front edge that a slice draws back to z = 0. */
import React from "react";
import * as THREE from "three";
import { frontEdge, groundAt, riverMiddle, rockTop } from "../../lib/world/terrain";
import { pick } from "../../lib/world/state";
import type { RiverPlace as Place, ThingState, WorldState, WorldStyle } from "../../lib/world/types";

export const BACK = -150, FRONT = frontEdge(0), SIDE = 110;

/** Lines closer together near the middle, where the work is. */
export const spread = (n: number, from: number, to: number, power: number): number[] =>
  Array.from({ length: n + 1 }, (_, i) => { const t = from + ((to - from) * i) / n; return Math.sign(t) * Math.abs(t) ** power; });
const XS = spread(130, -(SIDE ** (1 / 1.8)), SIDE ** (1 / 1.8), 1.8);

export function sheet(cols: number, rows: number, at: (c: number, r: number) => [number, number, number], colour?: (x: number, y: number, z: number) => THREE.Color, keep: (x: number, z: number) => boolean = () => true): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], index: number[] = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    const p = at(c, r);
    pos.push(...p);
    if (colour) { const k = colour(...p); col.push(k.r, k.g, k.b); }
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const a = r * (cols + 1) + c, d = a + cols + 2;
    if (!keep((pos[3 * a]! + pos[3 * d]!) / 2, (pos[3 * a + 2]! + pos[3 * d + 2]!) / 2)) continue;
    index.push(a, a + cols + 1, a + 1, a + 1, a + cols + 1, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  if (colour) g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Keeps a geometry while its key is the same and lets go of the old one. */
export function useGeometry(make: () => THREE.BufferGeometry, key: string): THREE.BufferGeometry {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const g = React.useMemo(make, [key]);
  React.useEffect(() => () => g.dispose(), [g]);
  return g;
}

export const Land: React.FC<{ place: Place; state: WorldState; colours: WorldStyle["colours"] }> = ({ place, state, colours }) => {
  const edge = frontEdge(state.slice);
  const key = JSON.stringify([place, state.pits, edge]);
  const zs = React.useMemo(() => {
    const back = spread(110, -((-BACK) ** (1 / 1.8)), 0, 1.8).filter(z => z < edge - 0.05);
    const front = spread(80, 0, FRONT ** (1 / 1.8), 1.8).filter(z => z > 0 && z < edge - 0.05);
    return [...back, ...front, edge];
  }, [edge]);
  const top = useGeometry(() => {
    const [grass, bed, soil, hill] = [colours.grass, colours.bed, colours.soil, colours.hill].map(c => new THREE.Color(c)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color];
    return sheet(XS.length - 1, zs.length - 1, (c, r) => [XS[c]!, groundAt(place, state.pits, XS[c]!, zs[r]!), zs[r]!], (x, y, z) => {
      if (state.pits.some(p => p.amount > 0.02 && Math.hypot(x - p.x, z - p.z) < p.radius)) return soil;
      const k = new THREE.Color().lerpColors(bed, grass, THREE.MathUtils.smoothstep(y, -place.depth * 0.5, -0.1));
      return k.lerp(hill, THREE.MathUtils.smoothstep(y, 2, 14));
    });
  }, key);
  const rock = rockTop(place);
  const face = (from: (x: number) => number, to: (x: number) => number) => () => sheet(XS.length - 1, 1, (c, r) => [XS[c]!, r ? to(XS[c]!) : from(XS[c]!), edge]);
  const ground = (x: number) => groundAt(place, state.pits, x, edge);
  const soilFace = useGeometry(face(ground, x => Math.min(rock, ground(x))), `s${key}`);
  const rockFace = useGeometry(face(x => Math.min(rock, ground(x)), () => rock - 40), `r${key}`);
  return <>
    <mesh geometry={top} receiveShadow><meshStandardMaterial vertexColors roughness={1} side={THREE.DoubleSide} /></mesh>
    <mesh geometry={soilFace}><meshStandardMaterial color={colours.soil} roughness={1} side={THREE.DoubleSide} /></mesh>
    <mesh geometry={rockFace}><meshStandardMaterial color={colours.rock} roughness={1} side={THREE.DoubleSide} /></mesh>
  </>;
};

export const River: React.FC<{ place: Place; state: WorldState; colours: WorldStyle["colours"]; /** Metres of water gone by. */ flow: number }> = ({ place, state, colours, flow }) => {
  const edge = frontEdge(state.slice);
  const y = state.water.y;
  // A flood covers the banks, so the sheet is wider than the river; the land hides what is too high for it.
  const half = place.width / 2 + 14;
  // Only an emptied box needs its own water; the river simply stands in the others.
  const boxes = state.things.filter(t => t.kind === "wall-box" && (state.pumped[t.id] ?? 0) > 0.001);
  const boxAt = (x: number, z: number): ThingState | undefined => boxes.find(b => Math.abs(x - b.at[0]) < b.size[0] / 2 && Math.abs(z - b.at[2]) < b.size[2] / 2);
  const inside = (b: ThingState) => y + (groundAt(place, state.pits, b.at[0], b.at[2]) - 0.3 - y) * state.pumped[b.id]!;
  const wave = (x: number, z: number) => y + 0.04 * Math.sqrt(state.water.speed) * (Math.sin(z * 0.9 - flow * 0.9 + x * 0.5) + Math.sin(z * 0.37 - flow * 0.5 - x));
  const cols = 90, rows = 170;
  const surface = React.useMemo(() => sheet(cols, rows, (c, r) => {
    const z = BACK + (edge - BACK) * (1 - (1 - r / rows) ** 1.6);
    const x = riverMiddle(z) + half * (2 * (c / cols) - 1);
    return [x, wave(x, z), z];
  }, undefined, (x, z) => !boxAt(x, z)), [edge, y, flow, state.water.speed, boxes.map(b => b.id).join()]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => () => surface.dispose(), [surface]);
  const front = React.useMemo(() => sheet(120, 1, (c, r) => {
    const x = riverMiddle(edge) + half * (2 * (c / 120) - 1);
    const ground = groundAt(place, state.pits, x, edge);
    const box = boxAt(x, edge - 0.01);
    return [x, r ? ground : Math.max(ground, box ? inside(box) : wave(x, edge)), edge + 0.01];
  }), [edge, y, flow, JSON.stringify([state.pumped, state.pits])]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => () => front.dispose(), [front]);
  const water = <meshStandardMaterial color={colours.water} transparent opacity={0.78} roughness={0.25} side={THREE.DoubleSide} depthWrite={false} />;
  return <>
    <mesh geometry={surface}>{water}</mesh>
    {state.slice > 0 && <mesh geometry={front}>{water}</mesh>}
    {boxes.map(b => {
      const [back, front] = [b.at[2] - b.size[2] / 2, Math.min(edge, b.at[2] + b.size[2] / 2)];
      return front > back && <mesh key={b.id} position={[b.at[0], inside(b), (front + back) / 2]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[b.size[0], front - back]} />{water}</mesh>;
    })}
    {Array.from({ length: 110 }, (_, i) => {
      const range = 120;
      const z = -70 + ((pick("streak", i) * range + flow * (0.8 + 0.4 * pick("streak", i + 500))) % range);
      const x = riverMiddle(z) + (pick("streak", i + 1000) - 0.5) * place.width * 0.82;
      if (z > edge - 1 || boxAt(x, z) || groundAt(place, state.pits, x, z) > y - 0.15) return null;
      return <mesh key={i} position={[x, wave(x, z) + 0.04, z]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.1, 1 + state.water.speed * 0.8]} /><meshBasicMaterial color={colours.foam} transparent opacity={0.65} /></mesh>;
    })}
  </>;
};

/** Low bushes and stones on the banks, which give the lower part of the picture something to pass. */
export const bushSpots = (place: Place) => Array.from({ length: 420 }, (_, i) => {
  const z = -4 + pick("bush", i) * 60;
  const x = riverMiddle(z) + (pick("bush", i + 1000) > 0.5 ? 1 : -1) * (place.width / 2 + 0.6 + pick("bush", i + 2000) ** 1.5 * 40);
  return { x, z, y: groundAt(place, [], x, z), r: 0.12 + pick("bush", i + 3000) * 0.22, stone: pick("bush", i + 4000) > 0.7 };
  // Nothing grows on the road.
}).filter(s => Math.abs(s.z) > 3.4);

/** Trees well away from the camera's side of the bridge, so they never stand in the way. */
export const treeSpots = (place: Place, count = 260) => Array.from({ length: count }, (_, i) => {
  const z = -5 - pick("tree", i) * 110;
  const side = pick("tree", i + 1000) > 0.5 ? 1 : -1;
  const x = riverMiddle(z) + side * (place.width / 2 + 3 + pick("tree", i + 2000) ** 1.4 * 70);
  return { x, z, y: groundAt(place, [], x, z), h: 3 + pick("tree", i + 3000) * 4 };
});

export const Bushes: React.FC<{ place: Place; colours: WorldStyle["colours"]; edge: number }> = ({ place, colours, edge }) => {
  const spots = React.useMemo(() => bushSpots(place).filter(s => s.z < edge), [place, edge]);
  return <>{[true, false].map(stone => <Scatter key={String(stone)} spots={spots.filter(s => s.stone === stone)} colour={stone ? colours.rock : colours.tree} />)}</>;
};

const Scatter: React.FC<{ spots: { x: number; y: number; z: number; r: number }[]; colour: string }> = ({ spots, colour }) => {
  const ref = React.useCallback((mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    const m = new THREE.Matrix4();
    spots.forEach((s, i) => mesh.setMatrixAt(i, m.makeScale(s.r * 1.3, s.r, s.r * 1.3).setPosition(s.x, s.y + s.r * 0.4, s.z)));
    mesh.instanceMatrix.needsUpdate = true;
  }, [spots]);
  return spots.length === 0 ? null : <instancedMesh key={spots.length} ref={ref} args={[undefined, undefined, spots.length]} frustumCulled={false} castShadow receiveShadow>
    <icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color={colour} roughness={1} flatShading />
  </instancedMesh>;
};

export const Trees: React.FC<{ place: Place; colours: WorldStyle["colours"] }> = ({ place, colours }) => {
  const spots = React.useMemo(() => treeSpots(place), [place]);
  const ref = React.useCallback((mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    const m = new THREE.Matrix4();
    spots.forEach((s, i) => mesh.setMatrixAt(i, m.makeScale(s.h * 0.3, s.h, s.h * 0.3).setPosition(s.x, s.y + s.h / 2, s.z)));
    mesh.instanceMatrix.needsUpdate = true;
  }, [spots]);
  return <instancedMesh ref={ref} args={[undefined, undefined, spots.length]} frustumCulled={false} castShadow>
    <coneGeometry args={[1, 1, 9]} /><meshStandardMaterial color={colours.tree} roughness={1} />
  </instancedMesh>;
};
