/** How far each named part reaches in the engine's own millimetres, over the whole cycle. Used to range-check cuts. */
import * as THREE from "three";
import { engineLayout, engineSolids, SOLID_PART, type EngineSolids } from "./geometry.ts";
import type { EngineDims } from "./kinematics.ts";
import type { EnginePart } from "./parts.ts";

export function partBounds(d: EngineDims): Record<EnginePart, THREE.Box3> {
  const l = engineLayout(d);
  const r = d.stroke / 2;
  const solids = engineSolids(d);
  const out = {} as Record<EnginePart, THREE.Box3>;
  for (const [name, list] of Object.entries(solids) as [keyof EngineSolids, THREE.BufferGeometry[]][]) {
    const box = new THREE.Box3();
    list.forEach((g, i) => {
      g.computeBoundingBox();
      const b = g.boundingBox!.clone();
      const spin = (cy: number) => {
        const reach = Math.max(...[b.min, b.max].flatMap(p => [Math.abs(p.x), Math.abs(p.y)]));
        b.min.set(-reach, cy - reach, b.min.z);
        b.max.set(reach, cy + reach, b.max.z);
      };
      const move = (x: number, y: number, z = 0) => b.translate(new THREE.Vector3(x, y, z));
      const lean = (side: number) => b
        .applyMatrix4(new THREE.Matrix4().makeRotationZ(-side * l.lean))
        .translate(new THREE.Vector3(side * l.seatX, l.seatY, 0));
      if (name === "crankshaft") spin(0);
      else if (name === "rod") {
        b.min.set(-r - 16, -r - 16, b.min.z);
        b.max.set(r + 16, d.rodLength + r + 11, b.max.z);
      } else if (name === "piston" || name === "rings" || name === "pin") {
        b.min.y += d.rodLength - r;
        b.max.y += d.rodLength + r;
      } else if (name === "camshaft") spin(l.camY);
      else if (name === "sprockets") spin(i === 0 ? 0 : l.camY);
      else if (name === "intakeRocker") move(-l.pivotX, l.rockerY);
      else if (name === "exhaustRocker") move(l.pivotX, l.rockerY);
      else if (name === "intakeValve") lean(-1);
      else if (name === "exhaustValve") lean(1);
      else if (name === "springs") {
        b.translate(new THREE.Vector3(0, l.springSeat, 0));
        const other = b.clone();
        lean(-1);
        box.union(other.applyMatrix4(new THREE.Matrix4().makeRotationZ(-l.lean)).translate(new THREE.Vector3(l.seatX, l.seatY, 0)));
      } else if (name === "plug") {
        b.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 4)).translate(new THREE.Vector3(0, l.deckY - 1.5, -10));
      }
      box.union(b);
    });
    out[SOLID_PART[name] as EnginePart] = box;
  }
  return out;
}
