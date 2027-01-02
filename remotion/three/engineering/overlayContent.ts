/** Turns a planned machine scene into the overlay's notes, legend, text tags and drawn lines. */
import * as THREE from "three";
import type { StyleBible } from "../../../src/config/styleBibleTypes";
import type { Point } from "../../lib/engineering/annotations";
import type { Box } from "../../lib/engineering/labelLayout";
import { scaleNotes } from "../../lib/engineering/notes";
import type { Vec3 } from "../../lib/engineering/lens";
import type { Legend, Pixel, Stroke, Tag } from "./Overlay";
import type { Annotations, SubjectSpec } from "./subject";

type Timed = { atPct?: number | undefined; untilPct?: number | undefined };

export function overlayContent({ spec, annotations, bounds, gridLabel, look, width, height, view, restView, seenAt, toWorld, explodedBy, box, hasActors, showing }: {
  spec: SubjectSpec;
  annotations: Annotations;
  bounds: Record<string, THREE.Box3>;
  gridLabel: string;
  look: StyleBible["engineering"];
  width: number;
  height: number;
  view: { pos: Vec3; lookAt: Vec3; fov: number; up?: Vec3 | undefined };
  /** The view label boxes are placed from, so they hold still while the camera moves. */
  restView: { pos: Vec3; lookAt: Vec3; fov: number; up?: Vec3 | undefined };
  /** For a subject with its own camera: the view and the annotations at a share of the scene. */
  seenAt?: ((t: number) => { view: { pos: Vec3; lookAt: Vec3; fov: number; up?: Vec3 | undefined }; annotations: Annotations }) | undefined;
  /** The subject's millimetres to world units. */
  toWorld: (p: Point) => Point;
  explodedBy: (part: string) => Point;
  box: { min: Vec3; max: Vec3 };
  hasActors: boolean;
  showing: (t: Timed) => boolean;
}): { notes: string[]; legend: Legend | undefined; tags: Tag[]; strokes: Stroke[]; avoid: Box[]; machine: Box; rocks?: Annotations["rocks"] } {
  const through = (v: { pos: Vec3; lookAt: Vec3; fov: number; up?: Vec3 | undefined }) => {
    const camera = new THREE.PerspectiveCamera(v.fov, width / height, 0.1, 1000);
    camera.position.set(...v.pos);
    if (v.up) camera.up.set(...v.up);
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
  const moved = (part: string, p: Point): Point => {
    const s = explodedBy(part);
    return [p[0] + s[0], p[1] + s[1], p[2] + s[2]];
  };
  const data = spec.data;
  const span = (t: Timed) => ({ from: t.atPct ?? 0, to: t.untilPct ?? 1.01 });
  const line = height * 0.0028;

  const tags: Tag[] = [];
  const strokes: Stroke[] = [];

  spec.labels.forEach((l, i) => {
    const text = l.value === undefined ? l.text! : l.text ? `${l.text}: ${data.numbers[l.value]}` : data.texts[l.value]!;
    if (seenAt) {
      // The box is placed from the middle of the label's own time and holds still; its line follows the part.
      const { from, to } = span(l);
      const middle = seenAt((from + Math.min(1, to)) / 2);
      const see = through(middle.view);
      const corners = middle.annotations.keep?.(l.part, l.spot).map(p => see(toWorld(p)));
      const [xs, ys] = [0, 1].map(k => corners?.map(c => c[k]!) ?? []) as [number[], number[]];
      tags.push({
        id: `label-${i}`, text, rest: see(toWorld(middle.annotations.restAnchor(l.part, l.spot))), anchor: project(annotations.anchor(l.part, l.spot)), ...span(l),
        ...(corners ? { keep: { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) } } : {}),
      });
      return;
    }
    tags.push({ id: `label-${i}`, text, rest: restProject(annotations.restAnchor(l.part, l.spot)), anchor: project(moved(l.part, annotations.anchor(l.part, l.spot))), ...span(l) });
  });

  spec.dimensions.forEach((dim, i) => {
    const shape = annotations.dimension(dim.value);
    if (!shape) return;
    const points = shape.points.map(project);
    const centreOf = (at: Pixel[]): Pixel =>
      at.length === 2 ? [(at[0]![0] + at[1]![0]) / 2, (at[0]![1] + at[1]![1]) / 2] : at[Math.floor((at.length - 1) / 2)]!;
    const still = shape.points.map(restProject);
    if (showing(dim)) strokes.push({ id: `dim-${i}`, points, color: look.dimension_line, width: line, ticks: true });
    tags.push({ id: `dim-${i}`, text: data.texts[dim.value]!, rest: centreOf(still), anchor: centreOf(points), ...span(dim) });
  });

  spec.arrows.forEach((a, i) => {
    const path = annotations.arrow(a.kind, a.part);
    if (!path) return;
    const points = path.map(p => project(moved(a.part, p)));
    if (showing(a)) strokes.push({ id: `arrow-${i}`, points, color: a.kind === "force" ? look.force_arrow : look.torque_arrow, width: line * 2.4, head: true });
    if (a.value !== undefined) {
      tags.push({ id: `arrow-${i}`, text: data.texts[a.value]!, rest: restProject(moved(a.part, path[0]!)), anchor: points[0]!, ...span(a) });
    }
  });

  const n = data.notes;
  const notes = [
    // A diagram with symbols in it has no one scale to state.
    ...(gridLabel ? [...scaleNotes(spec.displayScale, spec.exaggerate, n), n.square.replace("{n}", gridLabel)] : []),
    ...annotations.notes,
  ];

  const legend = spec.heat && showing(spec.heat)
    ? { stops: look.heat_stops, low: data.numbers.coolestTemp ?? n.cooler, high: data.numbers.hottestTemp ?? n.hotter }
    : undefined;

  // The space the parts take on screen. With people in the scene, the whole framed box stands in.
  const cuboid = (min: Vec3, max: Vec3): Point[] =>
    [min[0], max[0]].flatMap(x => [min[1], max[1]].flatMap(y => [min[2], max[2]].map((z): Point => [x, y, z])));
  const shapes: Pixel[][] = hasActors
    ? [cuboid(box.min, box.max).map(restScreen)]
    : Object.entries(bounds)
      .map(([part, b]) => cuboid(b.min.toArray(), b.max.toArray()).map(p => restProject(moved(part, p))));
  // In a close-up, parts outside the picture take no room from the labels.
  const inPicture = shapes.filter(c => c.some(p => p[0] > 0) && c.some(p => p[0] < width) && c.some(p => p[1] > 0) && c.some(p => p[1] < height));
  const covered = (inPicture.length ? inPicture : shapes).flat();
  const xs = covered.map(c => c[0]);
  const ys = covered.map(c => c[1]);
  const outline: Box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };

  // Labels keep off the measuring lines themselves.
  const pad = height * 0.008;
  const avoid = spec.dimensions.flatMap((dim): Box[] => {
    const shape = annotations.dimension(dim.value);
    if (!shape) return [];
    const at = shape.points.map(restProject);
    const px = at.map(c => c[0]);
    const py = at.map(c => c[1]);
    return [{ x: Math.min(...px) - pad, y: Math.min(...py) - pad, w: Math.max(...px) - Math.min(...px) + 2 * pad, h: Math.max(...py) - Math.min(...py) + 2 * pad }];
  });

  return { notes, legend, tags, strokes, avoid, machine: outline, rocks: annotations.rocks };
}
