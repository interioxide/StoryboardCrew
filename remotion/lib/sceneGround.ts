/** What an ordinary scene does over its whole length that small things on the ground must keep clear of. Pure. */
import { DRESSING_FOOTPRINT, WALL_DRESSING } from "./dressing.ts";
import { apart, blocked, underLens, type Block } from "./groundDetail.ts";
import { sceneCamera, type SceneCameraInput } from "./sceneCamera.ts";
import { getVehicleScale } from "./vehicleScale.ts";

export type SceneGround = { /** Where the camera looks, on the ground. */ looks: [number, number][]; keepClear: (x: number, z: number) => boolean };

/** Frames looked at. Anyone who walks between two of them keeps a strip clear from one to the next. */
const LOOKS = 24;
export function sceneGround(input: SceneCameraInput): SceneGround {
  const { scene3d, characters, durationFrames, staticMode = false } = input;
  const seen = (staticMode ? [Math.max((input.revealAt ?? 0) + 20, 30)] : Array.from({ length: LOOKS }, (_, i) => Math.round((i * Math.max(0, durationFrames - 1)) / (LOOKS - 1)))).map(f => sceneCamera(input, f));
  const blocks: Block[] = [];
  const strip = (a: readonly [number, number], b: readonly [number, number], wide: number) => {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    blocks.push({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, w: Math.hypot(dx, dz) + wide, d: wide, turn: Math.atan2(-dz, dx) });
  };
  characters.forEach((_, c) => seen.forEach((s, i) => {
    const now = s.actorStates[c]!, next = seen[Math.min(i + 1, seen.length - 1)]!.actorStates[c]!;
    strip([now.x, now.z], [next.x, next.z], 0.8);
  }));
  for (const p of scene3d.props ?? []) {
    const r = Math.max(0.5, getVehicleScale(p.type, scene3d.era)?.boundingRadius ?? 0.8) * (p.scale ?? 1);
    blocks.push({ x: p.x, z: p.z, w: 2 * r, d: 2 * r });
  }
  for (const s of scene3d.setPieces ?? []) {
    const own = s.scale ?? 1, r = own * Math.max(0.3, ...s.parts.map(p => Math.hypot(p.pos[0], p.pos[2]) + Math.hypot(p.size[0], p.size[2]) / 2));
    blocks.push({ x: s.pos[0], z: s.pos[2], w: 2 * r, d: 2 * r });
  }
  for (const d of scene3d.dressing ?? []) {
    if (WALL_DRESSING.has(d.kind)) continue;
    const [w, , deep] = DRESSING_FOOTPRINT[d.kind], own = d.scale ?? 1;
    blocks.push({ x: d.pos[0], z: d.pos[2], w: w * own + 0.2, d: deep * own + 0.2, turn: d.rotY ?? 0 });
  }
  for (const a of scene3d.animals ?? []) {
    const r = 1 * (a.scale ?? 1) + (a.orbitRadius ?? 0) + ((a.flockCount ?? 1) > 1 ? a.flockSpread ?? 1.8 : 0);
    if (a.pos[1] < 1) blocks.push({ x: a.pos[0], z: a.pos[2], w: 2 * r, d: 2 * r });
  }
  for (const c of [scene3d.crowd ?? []].flat()) {
    const gap = c.spacing ?? 0.85, r = (Math.max(c.cols ?? 6, 2 * (c.rows ?? 2)) * gap) / 2 + 0.6;
    strip([c.pos[0], c.pos[1]], c.moveTo ? [c.moveTo[0], c.moveTo[1]] : [c.pos[0], c.pos[1]], 2 * r);
  }
  const eyes = seen.map(s => s.pose.pos);
  return {
    looks: apart(seen.map(s => [s.pose.lookAt[0], s.pose.lookAt[2]] as [number, number]), 2),
    keepClear: (x, z) => blocked(blocks, x, z) || underLens(eyes, x, z),
  };
}
