/** A cell's ions, and the heat spreading from a failed separator. */
import React from "react";
import type { Assembly } from "../../lib/model/assemble";
import { ions } from "../../lib/model/ions";
import { partKind } from "../../lib/model/registry";
import type { ModelSpec } from "../../../src/script/scriptJson";

type Chosen = NonNullable<ModelSpec["data"]>["selections"];

export function CellMarkers({ assembly, chosen, at, ion, heat }: {
  assembly: Assembly;
  chosen: Chosen;
  at: { tSec: number; minutes: number; marks?: number[]; change?: number };
  ion: string;
  heat: string;
}) {
  const now = (at.marks ?? []).filter(mark => at.minutes >= mark + (at.change ?? 0) / 2).length;
  const state = chosen[now];
  if (!state?.cells) return null;
  return (
    <>
      {assembly.instances.filter(i => i.kind === partKind("cell")).flatMap(i => {
        const cell = state.cells![i.id]!;
        const [w, h] = [i.context.size.width!, i.context.size.height!];
        const [x, y, z] = i.position;
        const flowing = Math.hypot(...(state.circuit?.current[i.id] ?? [0, 0])) > 0.002;
        const size = w * 0.022;
        const since = at.tSec;
        return [
          ...ions(cell.level, flowing, cell.charging, at.tSec).map((p, n) => (
            <mesh key={`${i.id}-${n}`} position={[x + p.x * w, y + p.y * h, z + w * 0.02]} renderOrder={1003}>
              <sphereGeometry args={[size, 12, 10]} />
              <meshBasicMaterial color={ion} toneMapped={false} depthTest={false} />
            </mesh>
          )),
          ...(cell.failing ? [0, 1, 2].map(ring => {
            const u = (since * 0.5 + ring / 3) % 1;
            return (
              <mesh key={`${i.id}-heat-${ring}`} position={[x, y + h * 0.5, z + w * 0.05]} renderOrder={1002}>
                <ringGeometry args={[w * 0.3 * u, w * 0.3 * u + w * 0.03, 32]} />
                <meshBasicMaterial color={heat} toneMapped={false} depthTest={false} transparent opacity={1 - u} />
              </mesh>
            );
          }) : []),
        ];
      })}
    </>
  );
}
