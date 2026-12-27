/**
 * A tunnel boring machine's cycle: it pushes off the last ring, stops, draws its jacks back and builds the next
 * ring, then pushes again. It never moves while a ring is being built. Pure.
 */

/** Shares of one cycle. */
export const PUSH_END = 0.5;
export const RETRACT_END = 0.62;

export type Bore = {
  /** How far the machine has moved, in ring widths. */
  advance: number;
  /** Rings finished, counting from the start of the drive shown; a part-built one is the fraction. */
  rings: number;
  /** How far the jacks are drawn back from the newest ring, 0 pushing on it to 1 fully back. */
  retracted: number;
  cutting: boolean;
};

export function boreAt(cycles: number): Bore {
  const whole = Math.floor(Math.max(0, cycles));
  const p = Math.max(0, cycles) - whole;
  const pushing = p < PUSH_END;
  const retracted = pushing ? 0 : p < RETRACT_END ? (p - PUSH_END) / (RETRACT_END - PUSH_END) : 1;
  const building = p < RETRACT_END ? 0 : (p - RETRACT_END) / (1 - RETRACT_END);
  // While a new ring goes up, the jacks ahead of it close onto it at the very end.
  return { advance: whole + Math.min(1, p / PUSH_END), rings: whole + building, retracted: building > 0.9 ? (1 - building) * 10 : retracted, cutting: pushing };
}

/** Loose soil taken out for an advance of `length`: the cut circle swells when it is broken up. */
export const soilRemoved = (diameter: number, length: number, loosening: number) => (Math.PI / 4) * diameter ** 2 * length * loosening;

export type BoreRole = "machine" | "head" | "jacks" | "ahead";

/**
 * Where a point of a part's solid is now. Points are in the model's own coordinates, as the solids are built;
 * `min` and `max` are the part's ends along the tunnel and `axis` its centre line's height and depth.
 */
export function borePoint(
  role: BoreRole, [x, y, z]: [number, number, number],
  part: { min: number; max: number; axis: [number, number] },
  state: Bore, ringWidth: number, turn: number,
): [number, number, number] {
  const gone = state.advance * ringWidth;
  // The ground still to be bored is eaten from its near end.
  if (role === "ahead") return [Math.max(x, part.min + gone), y, z];
  if (role === "jacks") {
    // The front end rides with the machine; the back end stays on the newest ring until drawn back.
    const rear = x < (part.min + part.max) / 2;
    return [x + (rear ? Math.floor(state.rings) * ringWidth + state.retracted * Math.min(ringWidth, (part.max - part.min) * 0.6) : gone), y, z];
  }
  if (role !== "head" || !turn) return [x + gone, y, z];
  const [dy, dz] = [y - part.axis[0], z - part.axis[1]];
  return [x + gone, part.axis[0] + dy * Math.cos(turn) - dz * Math.sin(turn), part.axis[1] + dy * Math.sin(turn) + dz * Math.cos(turn)];
}
