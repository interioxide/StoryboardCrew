/** How far each car engine part reaches, for cuts and checks. Pure: engine millimetres. */
import * as THREE from "three";
import { cylinders, engineSize, type CarEngine } from "./carEngine.ts";
import { engineLayout } from "./geometry.ts";
import type { EngineDims } from "./kinematics.ts";
import type { CarEnginePart } from "./parts.ts";

/** Depth of the oil pan's floor below the crank. */
export const PAN_FLOOR = -82;
export const FLYWHEEL_R = 95;

export function carBounds(d: EngineDims, e: CarEngine): Record<CarEnginePart, THREE.Box3> {
  const l = engineLayout(d);
  const size = engineSize(d, e);
  const banks = [...new Set(cylinders(e).map(c => c.bank))];
  const top = l.camY + 30;
  const z = size.length / 2;
  /** A box in a bank's own frame, over every bank, turned into the engine's. */
  const banked = (x: number, from: number, to: number) => {
    const out = new THREE.Box3();
    for (const bank of banks) {
      const turn = new THREE.Matrix4().makeRotationZ((-bank * Math.PI) / 180);
      out.union(new THREE.Box3(new THREE.Vector3(-x, from, -z), new THREE.Vector3(x, to, z)).applyMatrix4(turn));
    }
    return out;
  };
  const flat = (x: number, from: number, to: number, back = -z, front = z) =>
    new THREE.Box3(new THREE.Vector3(-x, from, back), new THREE.Vector3(x, to, front));
  const bore = d.bore / 2;
  const moving = banked(bore, d.rodLength - d.stroke / 2 - 16, d.rodLength + d.stroke / 2 + 18);
  const valves = banked(62, l.deckY - 2, l.camY + 4);
  return {
    "cylinder-block": banked(size.half, 44, l.deckY),
    "cylinder-head": banked(size.half, l.deckY, l.deckY + 40),
    "water-jacket": banked(bore + 10, 60, l.deckY),
    crankshaft: flat(36, -36, 36),
    "connecting-rod": banked(bore, -d.stroke / 2, d.rodLength + d.stroke / 2),
    piston: moving, "piston-pin": moving, "piston-rings": moving,
    camshaft: banked(62, l.camY - 20, top), tappets: valves,
    "intake-valve": valves, "exhaust-valve": valves, "valve-springs": valves,
    "spark-plug": banked(8, l.deckY - 2, l.deckY + 46), "fuel-injector": banked(8, l.deckY - 2, l.deckY + 46),
    flywheel: flat(FLYWHEEL_R, -FLYWHEEL_R, FLYWHEEL_R, -z - 46, -z - 28),
    "oil-pan": flat(size.half, PAN_FLOOR - 6, -38),
  };
}
