import type { CharacterSpec, SetPiecePartSpec, SetPieceSpec } from "../../src/script/scriptJson.js";
import { FOOT_GROUND_Y, LEG_HIP_Y, SHIN_LEN, THIGH_LEN, bodyProportions, pedalAngle, type RideFit } from "./actor3d.ts";

type Rider = Partial<Pick<CharacterSpec, "id" | "y" | "build">> & {
  role: string;
  action?: string;
  choreography?: readonly { y?: number }[];
};
type Ridden = Pick<SetPieceSpec, "name" | "pos" | "scale" | "rotY" | "attachTo" | "footrest">;

const isRiddenBy = (p: Ridden, c: Rider): boolean => p.attachTo !== undefined && (p.attachTo === c.id || p.attachTo === c.role);

/** Where the leg group's vertical squash puts the feet: the rig compresses the legs a little when the body dips. */
export const legStretch = (bodyOffsetY: number): number => Math.max(0.7, 1 + Math.min(0, bodyOffsetY) * 0.95);

/**
 * The footrest or pedals of the vehicle this character rides, measured from the character's feet in world units.
 * Undefined when nothing they ride has a `footrest`; the rig then uses its own footpeg position.
 */
export function rideFitFor(setPieces: readonly Ridden[], c: Rider): RideFit | undefined {
  const piece = setPieces.find(p => p.footrest && isRiddenBy(p, c));
  if (!piece?.footrest) return undefined;
  const scale = piece.scale ?? 1;
  const [fx, fy] = piece.footrest.pos;
  // An attached piece rides at pos + the character's position, but without the character's own seat height (`y`).
  return {
    foot: [piece.pos[0] + fx * scale * Math.cos(piece.rotY ?? 0), piece.pos[1] + fy * scale - (c.y ?? 0)],
    crank: (piece.footrest.crank ?? 0) * scale,
    z: piece.pos[2],
  };
}

/** Problems that make a bike rider look wrong: no footrest to stand on, one the legs cannot reach, or a bike off the road. */
export function bikeRideIssues(characters: readonly Rider[], setPieces: readonly Ridden[]): string[] {
  const out: string[] = [];
  for (const c of characters) {
    if (c.action !== "ride_moto") continue;
    const ridden = setPieces.filter(p => isRiddenBy(p, c));
    if (ridden.length === 0) continue;
    const who = c.id ?? c.role;
    const lift = Math.max(0, ...(c.choreography ?? []).map(k => k.y ?? 0));
    if (lift > 0.05) {
      out.push(`"${who}" lifts the bike ${lift.toFixed(2)}u off the road: put the seat height in the character's "y" and leave "y" out of choreography`);
    }
    const ride = rideFitFor(ridden, c);
    if (!ride) {
      out.push(`"${who}" rides "${ridden[0]!.name}", which has no footrest: add "footrest": { "pos": [x, y] } (plus "crank" for pedals) so the feet land on it`);
      continue;
    }
    const { size, height } = bodyProportions(c.build, c.id ?? c.role);
    const reach = (THIGH_LEN + SHIN_LEN) * size;
    const need = Math.hypot(ride.foot[0], (LEG_HIP_Y - FOOT_GROUND_Y) * size * height - ride.foot[1]) + ride.crank;
    if (need > reach + 0.04) {
      out.push(`"${who}" cannot reach the footrest of "${ridden[0]!.name}" (${need.toFixed(2)}u from the hip, legs are ${reach.toFixed(2)}u): lower the character's "y" or move the footrest closer`);
    }
  }
  return out;
}

/** The pedals (or fixed footpegs) drawn under the rider's feet, for a bike whose rider has travelled to `x`. */
export function footrestParts(footrest: NonNullable<SetPieceSpec["footrest"]>, x: number): SetPiecePartSpec[] {
  const [cx, cy] = footrest.pos;
  const color = "#3A3C40";
  const crank = footrest.crank;
  if (!crank) return [{ shape: "box", size: [0.13, 0.04, 0.52], pos: [cx, cy - 0.02, 0], color, material: "metal" }];
  return ([1, -1] as const).flatMap((side): SetPiecePartSpec[] => {
    const a = pedalAngle(x) + (side === 1 ? 0 : Math.PI);
    const [dx, dy] = [Math.cos(a) * crank, Math.sin(a) * crank];
    return [
      { shape: "box", size: [0.04, crank + 0.04, 0.04], pos: [cx + dx / 2, cy + dy / 2, side * 0.12], rotZ: a - Math.PI / 2, color, material: "metal" },
      { shape: "box", size: [0.2, 0.04, 0.15], pos: [cx + dx, cy + dy - 0.02, side * 0.22], color, material: "matte" },
    ];
  });
}

/**
 * Where the realistic motorcycle stands in for one built from parts: about as long as the parts, its wheels on the road and
 * its pegs under the rider's feet, in the colour of the largest bright part.
 * `facing` is below 0 for a rider looking left. Undefined for anything but a ridden motorcycle.
 */
export function motorcycleFit(piece: Pick<SetPieceSpec, "name" | "attachTo" | "footrest" | "parts">, peg: readonly [number, number], long: number, facing = 1): { x: number; dir: 1 | -1; scale: number; color: string | undefined } | undefined {
  if (!piece.attachTo || !piece.footrest || piece.footrest.crank || !/motor|moto\b|scooter|habal/i.test(piece.name)) return undefined;
  const span = piece.parts.reduce(([lo, hi], p) => [Math.min(lo, p.pos[0] - (p.size[0] ?? 1) / 2), Math.max(hi, p.pos[0] + (p.size[0] ?? 1) / 2)] as const, [Infinity, -Infinity] as readonly [number, number]);
  // Close to the size that puts the saddle under a rider sitting at the usual height.
  const scale = Math.min(1.2, Math.max(1.06, (span[1] - span[0]) / long));
  let [best, color] = [0, undefined as string | undefined];
  for (const p of piece.parts) {
    const n = parseInt((p.color ?? "#808080").slice(1), 16);
    const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    const bright = Math.max(...rgb) - Math.min(...rgb);
    const area = (p.size[0] ?? 1) * (p.size[1] ?? p.size[0] ?? 1);
    if (bright > 60 && area > best) [best, color] = [area, p.color];
  }
  const dir = facing < 0 ? -1 : 1;
  return { x: piece.footrest.pos[0] - dir * peg[0] * scale, dir, scale, color };
}
