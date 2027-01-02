/** A described place in plain colours: its ground, the layers a slice shows, its waters with their waves, and its surroundings. */
import React from "react";
import * as THREE from "three";
import { layerEnds, surfaceAtSpot, SURFACES, type AroundKind, type AroundSpot, type LandPlace } from "../../lib/world/land";
import { frontEdge, frontOf, groundAt, wildGround } from "../../lib/world/terrain";
import type { WorldPlan, WorldState } from "../../lib/world/types";
import { surfaceAt } from "../../lib/world/waves";
import { sheet, spread, useGeometry } from "./Ground";

const POWER = 1.35;
/** Lines across and along the place, closer together near its middle, running on well past its edge. */
export function linesOf(place: LandPlace, edge: number, cols = 200, rows = 120): { xs: number[]; zs: number[] } {
  const side = place.size[0] / 2 + 170, back = place.size[1] / 2 + 190, root = (n: number) => n ** (1 / POWER);
  const zs = [...spread(rows, -root(back), 0, POWER), ...spread(70, 0, root(frontOf(place)), POWER).slice(1)].filter(z => z < edge - 0.05);
  return { xs: spread(cols, -root(side), root(side), POWER), zs: [...zs, edge] };
}

export const DraftLand: React.FC<{ place: LandPlace; state: WorldState; ground: WorldPlan["style"]["ground"] }> = ({ place, state, ground }) => {
  const edge = frontEdge(state.slice, frontOf(place));
  const { xs, zs } = React.useMemo(() => linesOf(place, edge), [place, edge]);
  const key = JSON.stringify([place, state.pits, edge]);
  const colours = React.useMemo(() => Object.fromEntries(SURFACES.map(s => [s, new THREE.Color(ground[s])])) as Record<(typeof SURFACES)[number], THREE.Color>, [ground]);
  const top = useGeometry(() => sheet(xs.length - 1, zs.length - 1, (c, r) => [xs[c]!, groundAt(place, state.pits, xs[c]!, zs[r]!), zs[r]!], (x, y, z) => {
    if (state.pits.some(p => !p.rise && p.amount > 0.02 && Math.hypot(x - p.x, z - p.z) < p.radius)) return new THREE.Color(ground.topsoil);
    const s = surfaceAtSpot(place, x, wildGround(place, x, z), z), k = new THREE.Color(0, 0, 0);
    for (const m of SURFACES) if (s[m] > 0) k.add(colours[m].clone().multiplyScalar(s[m]));
    return k;
  }), key);
  const ends = layerEnds(place);
  return <>
    <mesh geometry={top} receiveShadow castShadow><meshStandardMaterial vertexColors roughness={1} side={THREE.DoubleSide} /></mesh>
    {ends.map((l, i) => <LayerFace key={i} place={place} state={state} xs={xs} edge={edge} from={ends[i - 1]?.to ?? 0} to={l.to} colour={ground[l.material]} id={`${i}${key}`} />)}
  </>;
};

const LayerFace: React.FC<{ place: LandPlace; state: WorldState; xs: number[]; edge: number; from: number; to: number; colour: string; id: string }> = ({ place, state, xs, edge, from, to, colour, id }) => {
  const face = useGeometry(() => {
    // Layers keep to the ground as it was, so a hole cuts into them; raised ground takes them along.
    const rises = state.pits.filter(p => p.rise);
    return sheet(xs.length - 1, 1, (c, r) => {
      const x = xs[c]!, now = groundAt(place, state.pits, x, edge), was = groundAt(place, rises, x, edge);
      return [x, Math.min(now, was - (r ? Math.min(to, 220) : from) + (from === 0 && !r ? 60 : 0)), edge];
    });
  }, id);
  return <mesh geometry={face}><meshStandardMaterial color={colour} roughness={1} side={THREE.DoubleSide} /></mesh>;
};

/** One sheet for all waters: the highest at each spot. Its edge is where the ground rises through it. */
export const DraftWaters: React.FC<{ plan: WorldPlan; place: LandPlace; state: WorldState; flow: number }> = ({ plan, place, state, flow }) => {
  const edge = frontEdge(state.slice, frontOf(place)), { colours } = plan.style;
  const { xs, zs } = React.useMemo(() => linesOf(place, edge, 240, 110), [place, edge]);
  const key = JSON.stringify([state.waters, state.waves, state.pits, edge, Math.round(flow * 50)]);
  const at = (x: number, z: number) => {
    const y = surfaceAt(plan, state, x, z);
    return y === -Infinity ? groundAt(place, state.pits, x, z) - 1 : y + 0.05 * (Math.sin(x * 0.6 + flow * 0.8) + Math.sin(z * 0.5 - flow * 0.6 + x * 0.2));
  };
  const [deep, foam] = React.useMemo(() => [new THREE.Color(colours.water), new THREE.Color(colours.foam)], [colours]);
  const top = useGeometry(() => sheet(xs.length - 1, zs.length - 1, (c, r) => [xs[c]!, at(xs[c]!, zs[r]!), zs[r]!], (x, y, z) => {
    const under = y - groundAt(place, state.pits, x, z), still = state.waters.reduce((h, w) => Math.max(h, w.y), -Infinity);
    // White where it is shallow and moving, and along a standing crest.
    const white = state.waves.length && under > 0 ? Math.min(0.85, THREE.MathUtils.smoothstep(y - still, 1.2, 4)) : 0;
    return deep.clone().lerp(foam, Math.max(white, under > 0 && under < 0.25 ? 0.7 : 0));
  }, (x, z) => at(x, z) > groundAt(place, state.pits, x, z) - 1.2), key);
  const face = useGeometry(() => sheet(xs.length - 1, 1, (c, r) => { const x = xs[c]!, y = groundAt(place, state.pits, x, edge); return [x, r ? y : Math.max(y, at(x, edge)), edge + 0.02]; }), `f${key}`);
  if (!place.water.length) return null;
  return <>
    <mesh geometry={top}><meshStandardMaterial vertexColors transparent opacity={0.8} roughness={0.25} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    {state.slice > 0 && <mesh geometry={face}><meshStandardMaterial color={colours.water} transparent opacity={0.6} roughness={0.3} side={THREE.DoubleSide} depthWrite={false} /></mesh>}
  </>;
};

const SHAPE: Record<AroundKind, { round: number; wide: number; up: number }> = {
  trees: { round: 9, wide: 0.3, up: 0.5 }, palms: { round: 7, wide: 0.16, up: 0.5 }, pines: { round: 7, wide: 0.2, up: 0.5 }, rocks: { round: 6, wide: 0.7, up: 0.3 },
  houses: { round: 4, wide: 0.85, up: 0.5 }, buildings: { round: 4, wide: 0.35, up: 0.5 }, mountains: { round: 7, wide: 1.1, up: 0.5 },
};
export const DraftAround: React.FC<{ plan: WorldPlan; spots: readonly AroundSpot[]; edge: number }> = ({ plan, spots: all, edge }) => {
  const { colours, ground } = plan.style;
  const spots = React.useMemo(() => all.filter(s => s.at[2] < edge), [all, edge]);
  const kinds = [...new Set(spots.map(s => s.kind))];
  const colour = (k: AroundKind) => (k === "rocks" ? ground.rock : k === "houses" || k === "buildings" ? colours.thing : k === "mountains" ? colours.hill : colours.tree);
  return <>{kinds.map(kind => {
    const own = spots.filter(s => s.kind === kind), { round, wide, up } = SHAPE[kind], square = kind === "houses" || kind === "buildings";
    return <instancedMesh key={`${kind}${own.length}`} args={[undefined, undefined, own.length]} frustumCulled={false} castShadow ref={(mesh: THREE.InstancedMesh | null) => {
      if (!mesh) return;
      const m = new THREE.Matrix4();
      own.forEach((s, i) => mesh.setMatrixAt(i, m.makeScale(s.tall * wide, s.tall, s.tall * wide).setPosition(s.at[0], s.at[1] + s.tall * up, s.at[2])));
      mesh.instanceMatrix.needsUpdate = true;
    }}>
      {square ? <boxGeometry args={[2, 1, 2]} /> : <coneGeometry args={[1, 1, round]} />}<meshStandardMaterial color={colour(kind)} roughness={1} flatShading />
    </instancedMesh>;
  })}</>;
};
