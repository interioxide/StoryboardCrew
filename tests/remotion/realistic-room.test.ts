import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { DRESSING_FOOTPRINT, hungOnBackWall } from "../../remotion/lib/dressing.js";
import { buildDesk, buildFurniture, FURNITURE, type Furniture } from "../../remotion/lib/realisticFurniture.js";
import type { House } from "../../remotion/lib/realisticHouse.js";
import { buildRoom, roomHeight, type RoomOptions } from "../../remotion/lib/realisticRoom.js";
import { EnclosureModuleSchema } from "../../src/script/scriptJson.js";
import { HOUSE_STYLES } from "../../src/script/setPieceObjects.js";

const sound = (h: House): THREE.Box3 => {
  const box = new THREE.Box3();
  for (const p of h.parts) {
    const at = p.geo.getAttribute("position") as THREE.BufferAttribute;
    const n = p.geo.getAttribute("normal");
    expect(at.array.every(v => Number.isFinite(v)), p.pattern).toBe(true);
    for (let i = 0; i < n.count; i += 5) expect(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)), p.pattern).toBeCloseTo(1, 2);
    box.union(new THREE.Box3().setFromBufferAttribute(at));
  }
  return box;
};
const plain: RoomOptions = { windows: "none", arch: "none", ceiling: "none", wallColor: "#D8D2C5", trim: true };

describe("realistic furniture", () => {
  // Hung on the wall, or with curtains, leaves and cloth that reach past the bare size.
  const LOOSE: readonly Furniture[] = ["window", "plant"];
  for (const kind of FURNITURE) if (kind !== "poster") it(`${kind} keeps the size and floor contact people are placed by`, () => {
    const box = sound(buildFurniture(kind));
    const [w, h, d] = DRESSING_FOOTPRINT[kind];
    const slack = LOOSE.includes(kind) ? 1.8 : 1.2;
    expect(box.max.x - box.min.x).toBeLessThan(w * slack + 0.05);
    expect(box.max.x - box.min.x).toBeGreaterThan(w * 0.8);
    if (kind === "window") return;
    expect(box.max.z - box.min.z).toBeLessThan(d * slack + 0.2);
    expect(Math.abs(box.min.y)).toBeLessThan(0.03);
    // Things may stand on a counter and a headboard rises over a bed.
    if (kind !== "counter" && kind !== "bed") expect(box.max.y).toBeLessThan(h * 1.15 + 0.05);
  });
  it("keeps the desk's top where screens and papers are laid", () => {
    expect(sound(buildDesk("#7C5535", [2.86, 1.32, 1.34])).max.y).toBeCloseTo(1.32, 2);
  });
});

describe("realistic rooms", () => {
  for (const house of HOUSE_STYLES) it(`builds the inside of a ${house} with real openings`, () => {
    expect(EnclosureModuleSchema.parse({ type: "room", house }).house).toBe(house);
    const room = buildRoom({ ...plain, house });
    sound(room.built);
    sound(room.ceiling);
    expect(room.holes.length).toBeGreaterThan(1);
    for (const h of room.holes) expect(h.y + h.h).toBeLessThan(room.height);
  });
  for (const windows of ["stained-glass", "tall", "shuttered", "panoramic", "industrial", "curtained", "blinds", "arched", "lattice"] as const) it(`cuts ${windows} windows that fit the wall`, () => {
    for (const arch of ["none", "gothic"] as const) {
      const room = buildRoom({ ...plain, windows, arch });
      sound(room.built);
      expect(room.holes.length).toBeGreaterThan(2);
      for (const h of room.holes) expect(h.y + h.h).toBeLessThan(room.height - 0.3);
    }
  });
  it("leaves a wall whole when there are no windows", () => expect(buildRoom(plain).holes).toHaveLength(0));
  it("cuts no window behind something hung on the wall", () => {
    const hung = hungOnBackWall([{ kind: "poster", pos: [0, 3, -8.2] }, { kind: "sofa", pos: [5.5, 0, -8] }, { kind: "clock", pos: [-5.5, 3, -2] }]);
    expect(hung).toHaveLength(1);
    const middle = (o: RoomOptions) => buildRoom(o).holes.map(h => Math.round(h.x + h.w / 2 - 13));
    expect(middle({ ...plain, windows: "curtained" })).toContain(0);
    expect(middle({ ...plain, windows: "curtained", hung })).not.toContain(0);
  });
  it("keeps halls tall and ordinary rooms lower", () => {
    expect(roomHeight({ archStyle: "gothic" })).toBeGreaterThan(9);
    expect(roomHeight({ archStyle: "none", ceiling: "flat" })).toBeLessThan(7);
  });
});
