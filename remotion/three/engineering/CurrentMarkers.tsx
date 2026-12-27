/** Dots along each wire for its solved current, and the light of each running lamp. */
import React from "react";
import type { Assembly } from "../../lib/model/assemble";
import { currentDots } from "../../lib/model/currentDots";
import { add, length, scale as times, sub } from "../../lib/model/registry";
import type { ModelSpec } from "../../../src/script/scriptJson";

type Chosen = NonNullable<ModelSpec["data"]>["selections"];
type Circuit = NonNullable<Chosen[number]["circuit"]>;

const largest = (c: Circuit) => Math.max(0, ...Object.values(c.current).map(([re, im]) => Math.hypot(re, im)));

export function CurrentMarkers({ assembly, chosen, at, color, electron, glow, through = true }: {
  assembly: Assembly;
  chosen: Chosen;
  at: { tSec: number; minutes: number; marks?: number[]; change?: number };
  color: string;
  /** A battery circuit shows electrons, which run against the current, and the other way again on charge. */
  electron: string;
  glow: string;
  /** Drawn over everything; false where walls in front should hide the wiring. */
  through?: boolean;
}) {
  const state = chosen[(at.marks ?? []).filter(mark => at.minutes >= mark + (at.change ?? 0) / 2).length];
  const circuit = state?.circuit;
  const routes = assembly.instances.filter(i => i.context.ends && state?.data?.includes(i.id));
  const fastest = Math.max(1e-9, ...assembly.instances.map(i => i.context.values.rate ?? 0));
  // Data hops between parts in an arc, clear of what is between them.
  const data = routes.flatMap(route => {
    const [from, to] = route.context.ends!;
    const size = Math.max(4, length(sub(to, from)) / 30);
    const speed = 0.25 + 0.55 * (route.context.values.rate! / fastest);
    return Array.from({ length: 7 }, (_, n) => {
      const u = (at.tSec * speed + n / 7) % 1;
      return (
        <mesh key={`${route.id}-${n}`} position={add(add(from, times(sub(to, from), u)), [0, 0, Math.sin(Math.PI * u) * size * 7])} renderOrder={1003}>
          <boxGeometry args={[size * 1.6, size * 1.6, size * 1.6]} />
          <meshBasicMaterial color={color} toneMapped={false} depthTest={false} />
        </mesh>
      );
    });
  });
  if (!circuit) return data.length ? <>{data}</> : null;
  // A conducting transistor's channel lights between its source and drain.
  const channels = assembly.instances.filter(i => i.kind.microscopic && Math.hypot(...(circuit.current[i.id] ?? [0, 0])) > 0.002);
  const cells = Object.values(state.cells ?? {});
  const way = cells.length ? (cells.some(c => c.charging) ? 1 : -1) : 1;
  // Sized against the usual load, so that a fault's surge reads as more, not the load as nothing.
  const usual = largest(chosen[0]!.circuit!) || Math.max(...chosen.map(s => (s.circuit ? largest(s.circuit) : 0)));
  const wires = assembly.instances.filter(i => i.context.ends && i.context.options.role);
  const lamps = assembly.instances.filter(i => circuit.power[i.id] !== undefined && i.kind.glows);
  return (
    <>
      {wires.flatMap(wire => {
        const [from, to] = wire.context.ends!;
        const run = sub(to, from);
        const flow = circuit.current[wire.id];
        const size = (wire.context.size.diameter ?? 6) * 0.85;
        return currentDots(flow ? [flow[0] * way, flow[1] * way] : flow, circuit.frequency, usual, length(run), size, at.tSec).map((u, n) => (
          <mesh key={`${wire.id}-${n}`} position={add(from, times(run, u))} renderOrder={1003}>
            <sphereGeometry args={[size, 10, 8]} />
            <meshBasicMaterial color={cells.length ? electron : color} toneMapped={false} depthTest={!through} />
          </mesh>
        ));
      })}
      {data}
      {channels.map(i => {
        const w = i.context.size.width!;
        return (
          <mesh key={`${i.id}-channel`} position={add(i.position, [0, -w * 0.02, w * 0.122])} renderOrder={1002}>
            <planeGeometry args={[w * 0.42, w * 0.05]} />
            <meshBasicMaterial color={glow} toneMapped={false} />
          </mesh>
        );
      })}
      {lamps.map(lamp => {
        const power = Math.min(1, circuit.power[lamp.id]!);
        const width = lamp.context.size.width!;
        return power > 0.01 ? (
          <mesh key={lamp.id} position={add(lamp.position, [0, width * 0.52, width * 0.21])} renderOrder={1002}>
            <circleGeometry args={[width * 0.3, 24]} />
            <meshBasicMaterial color={glow} toneMapped={false} transparent opacity={power} />
          </mesh>
        ) : null;
      })}
    </>
  );
}
