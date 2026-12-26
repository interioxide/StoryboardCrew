/** Turns a planned machine scene into the overlay's notes, legend, text tags and drawn lines. */
import * as THREE from "three";
import type { StyleBible } from "../../../src/config/styleBibleTypes";
import type { MachineData, MachineSpec } from "../../../src/script/scriptJson";
import { dimensionOf, forceArrow, partAnchor, torqueArrow, type Point, DIMENSION_VALUES, FORCE_PARTS, TORQUE_PARTS } from "../../lib/engineering/annotations";
import type { Box } from "../../lib/engineering/labelLayout";
import { partBounds } from "../../lib/engineering/bounds";
import { strokeName } from "../../lib/engineering/kinematics";
import type { Vec3 } from "../../lib/engineering/lens";
import type { EnginePart } from "../../lib/engineering/parts";
import type { Legend, Pixel, Stroke, Tag } from "./Overlay";

type Timed = { atPct?: number | undefined; untilPct?: number | undefined };

export function overlayContent({ machine, data, angle, look, width, height, view, restView, toWorld, explodedBy, box, hasActors, showing }: {
  machine: MachineSpec;
  data: MachineData;
  angle: number;
  look: StyleBible["engineering"];
  width: number;
  height: number;
  view: { pos: Vec3; lookAt: Vec3; fov: number };
  /** The view label boxes are placed from, so they hold still while the camera moves. */
  restView: { pos: Vec3; lookAt: Vec3; fov: number };
  /** Engine millimetres to world units. */
  toWorld: (p: Point) => Point;
  explodedBy: (part: EnginePart) => Point;
  box: { min: Vec3; max: Vec3 };
  hasActors: boolean;
  showing: (t: Timed) => boolean;
}): { notes: string[]; legend: Legend | undefined; tags: Tag[]; strokes: Stroke[]; avoid: Box[]; machine: Box } {
  const through = (v: { pos: Vec3; lookAt: Vec3; fov: number }) => {
    const camera = new THREE.PerspectiveCamera(v.fov, width / height, 0.1, 1000);
    camera.position.set(...v.pos);
    camera.lookAt(...v.lookAt);
    camera.updateMatrixWorld();
    return (world: Point): Pixel => {
      const p = new THREE.Vector3(...world).project(camera);
      return [((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height];
    };
  };
  const screen = through(view);
  const restScreen = through(restView);
  const project = (p: Point) => screen(toWorld(p));
  const restProject = (p: Point) => restScreen(toWorld(p));
  const moved = (part: EnginePart, p: Point): Point => {
    const s = explodedBy(part);
    return [p[0] + s[0], p[1] + s[1], p[2] + s[2]];
  };
  const d = data.dims;
  const rest = machine.motion.startDeg;
  const span = (t: Timed) => ({ from: t.atPct ?? 0, to: t.untilPct ?? 1.01 });
  const line = height * 0.0028;

  const tags: Tag[] = [];
  const strokes: Stroke[] = [];

  machine.labels.forEach((l, i) => {
    const part = l.part as EnginePart;
    const text = l.value === undefined ? l.text! : l.text ? `${l.text}: ${data.numbers[l.value]}` : data.texts[l.value]!;
    tags.push({ id: `label-${i}`, text, rest: restProject(partAnchor(d, rest, part)), anchor: project(moved(part, partAnchor(d, angle, part))), ...span(l) });
  });

  machine.dimensions.forEach((dim, i) => {
    if (!(DIMENSION_VALUES as readonly string[]).includes(dim.value)) return;
    const shape = dimensionOf(d, dim.value as (typeof DIMENSION_VALUES)[number]);
    const points = shape.points.map(project);
    const centreOf = (at: Pixel[]): Pixel =>
      at.length === 2 ? [(at[0]![0] + at[1]![0]) / 2, (at[0]![1] + at[1]![1]) / 2] : at[Math.floor((at.length - 1) / 2)]!;
    const still = shape.points.map(restProject);
    if (showing(dim)) strokes.push({ id: `dim-${i}`, points, color: look.dimension_line, width: line, ticks: true });
    tags.push({ id: `dim-${i}`, text: data.texts[dim.value]!, rest: centreOf(still), anchor: centreOf(points), ...span(dim) });
  });

  machine.arrows.forEach((a, i) => {
    const force = a.kind === "force";
    if (!((force ? FORCE_PARTS : TORQUE_PARTS) as readonly string[]).includes(a.part)) return;
    const part = a.part as EnginePart;
    const push = force ? forceArrow(d, angle, part as (typeof FORCE_PARTS)[number]) : null;
    if (force && !push) return;
    const points = (push ? [push.from, push.to] : torqueArrow(d, part as (typeof TORQUE_PARTS)[number]))
      .map(p => project(moved(part, p)));
    if (showing(a)) strokes.push({ id: `arrow-${i}`, points, color: force ? look.force_arrow : look.torque_arrow, width: line * 2.4, head: true });
    if (a.value !== undefined) {
      const start = push ? push.from : torqueArrow(d, part as (typeof TORQUE_PARTS)[number])[0]!;
      tags.push({ id: `arrow-${i}`, text: data.texts[a.value]!, rest: restProject(moved(part, start)), anchor: points[0]!, ...span(a) });
    }
  });

  const n = data.notes;
  const say = (s: string, value: number | string) => s.replace("{n}", String(value));
  const notes = [
    ...(machine.displayScale !== 1 ? [say(n.scale, machine.displayScale)] : []),
    say(n.square, "50 mm"),
    ...(data.slowed && data.slowed !== 1 ? [say(n.slowed, data.slowed.toLocaleString("en-US"))] : []),
    ...(data.typicalTiming ? [n.typical] : []),
    ...(machine.strokeName ? [n[strokeName(angle)]] : []),
  ];

  const legend = machine.heat && showing(machine.heat)
    ? { stops: look.heat_stops, low: data.numbers.coolestTemp ?? n.cooler, high: data.numbers.hottestTemp ?? n.hotter }
    : undefined;

  // The space the parts take on screen. With people in the scene, the whole framed box stands in.
  const cuboid = (min: Vec3, max: Vec3): Point[] =>
    [min[0], max[0]].flatMap(x => [min[1], max[1]].flatMap(y => [min[2], max[2]].map((z): Point => [x, y, z])));
  const covered = hasActors
    ? cuboid(box.min, box.max).map(restScreen)
    : (Object.entries(partBounds(d)) as [EnginePart, THREE.Box3][])
      .flatMap(([part, b]) => cuboid(b.min.toArray(), b.max.toArray()).map(p => restProject(moved(part, p))));
  const xs = covered.map(c => c[0]);
  const ys = covered.map(c => c[1]);
  const outline: Box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };

  // Labels keep off the measuring lines themselves.
  const pad = height * 0.008;
  const avoid = machine.dimensions.flatMap((dim): Box[] => {
    if (!(DIMENSION_VALUES as readonly string[]).includes(dim.value)) return [];
    const at = dimensionOf(d, dim.value as (typeof DIMENSION_VALUES)[number]).points.map(restProject);
    const px = at.map(c => c[0]);
    const py = at.map(c => c[1]);
    return [{ x: Math.min(...px) - pad, y: Math.min(...py) - pad, w: Math.max(...px) - Math.min(...px) + 2 * pad, h: Math.max(...py) - Math.min(...py) + 2 * pad }];
  });

  return { notes, legend, tags, strokes, avoid, machine: outline };
}
