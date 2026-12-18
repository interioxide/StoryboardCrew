/** Infographic axes, ticks and paths (d3-scale / d3-shape). Pure: returns numbers and SVG path strings. */
import { scaleBand, scaleLinear } from "d3-scale";
import { arc as d3arc, area as d3area, curveMonotoneX, line as d3line, pie as d3pie, stack as d3stack } from "d3-shape";

/** A linear value axis from 0 (or the data minimum when negative) to a rounded maximum, with ~`count` rounded ticks. */
export function valueAxis(values: number[], rangePx: [number, number], count = 4) {
  const max = Math.max(1e-9, ...values);
  const min = Math.min(0, ...values);
  const scale = scaleLinear().domain([min, max]).range(rangePx).nice(count);
  return { scale, ticks: scale.ticks(count), domain: scale.domain() as [number, number] };
}

/** Evenly banded categories (bars) with padding. */
export function bandAxis(labels: string[], rangePx: [number, number], padding = 0.28) {
  return scaleBand<string>().domain(labels.map((l, i) => `${i}:${l}`)).range(rangePx).padding(padding);
}

/** Short axis label: 1.2K, 3.4M, 5B; small numbers keep up to 1 decimal. */
export function shortNumber(v: number): string {
  const a = Math.abs(v);
  const f = (n: number, s: string) => `${Number.isInteger(n) ? n : n.toFixed(1)}${s}`;
  if (a >= 1e12) return f(v / 1e12, "T");
  if (a >= 1e9) return f(v / 1e9, "B");
  if (a >= 1e6) return f(v / 1e6, "M");
  if (a >= 1e4) return f(v / 1e3, "K");
  return Number.isInteger(v) ? v.toLocaleString("en-US") : v.toFixed(1);
}

/** Value with a unit: "$" prefixes, anything else suffixes. */
export const withUnit = (text: string, unit?: string) => (unit === "$" ? `$${text}` : unit ? `${text}${unit}` : text);

/** Smooth monotone curve through points. */
export function curvePath(points: [number, number][]): string {
  return d3line().curve(curveMonotoneX)(points) ?? "";
}

/** Smooth monotone area between a curve and a baseline. */
export function areaPath(points: [number, number][], baseline: number): string {
  return d3area<[number, number]>().curve(curveMonotoneX).x(p => p[0]).y0(baseline).y1(p => p[1])(points) ?? "";
}

/** Stacks series per category: `[series][category] = [y0, y1]` in data units. */
export function stackSeries(series: number[][]): [number, number][][] {
  const n = Math.max(0, ...series.map(s => s.length));
  const rows = Array.from({ length: n }, (_, i) => Object.fromEntries(series.map((s, j) => [String(j), s[i] ?? 0])));
  const keys = series.map((_, j) => String(j));
  return d3stack<Record<string, number>>().keys(keys)(rows).map(layer => layer.map(d => [d[0], d[1]] as [number, number]));
}

/** Pie / donut slices as start/end angles (radians, clockwise from 12 o'clock), in data order. */
export function pieAngles(values: number[]): { start: number; end: number; value: number }[] {
  return d3pie<number>().sort(null).value(v => Math.max(0, v))(values).map(a => ({ start: a.startAngle, end: a.endAngle, value: a.data }));
}

/** SVG path of a ring / pie slice centred on (0,0). */
export function slicePath(inner: number, outer: number, start: number, end: number, corner = 0): string {
  return d3arc().cornerRadius(corner)({ innerRadius: inner, outerRadius: outer, startAngle: start, endAngle: end }) ?? "";
}
