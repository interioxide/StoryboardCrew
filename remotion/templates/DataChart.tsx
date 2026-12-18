/**
 * data-chart: bar, stacked-bar, line, area, pie and donut on the cinematic infographic stage.
 * Nice rounded axes, gridlines that draw on, bars that spring up on their word, curves that draw on,
 * value labels that count, and an optional highlight callout after the reveal.
 */
import React from "react";
import type { InfographicsStyle } from "../../src/config/styleBibleTypes.js";
import { CalloutBubble, fitFont, roundedTopBar, seriesColor } from "../infographics/ui";
import { DrawPath } from "../infographics/draw";
import { countUp, enterProgress, springIn } from "../infographics/motion";
import { areaPath, bandAxis, curvePath, pieAngles, shortNumber, slicePath, stackSeries, valueAxis, withUnit } from "../infographics/scale";
import { InfographicFrame, type InfographicCtx } from "../infographics/stage";
import { FONT } from "../theme";
import { str, type TemplateProps } from "./common";

type Series = { name: string; color: string; values: number[] };
type ChartType = "bar" | "stacked-bar" | "line" | "area" | "pie" | "donut";

function readProps(p: Record<string, unknown>, ig: InfographicsStyle) {
  const labels = Array.isArray(p.labels) ? (p.labels as string[]) : ["A", "B"];
  const series: Series[] = (Array.isArray(p.series) ? (p.series as { name: string; color?: string; values: number[] }[]) : [{ name: "Value", values: [1, 2] }]).map((sr, j) => ({
    name: sr.name,
    color: seriesColor(ig, j, sr.color),
    values: labels.map((_, i) => sr.values[i] ?? 0),
  }));
  const highlight = p.highlight && typeof p.highlight === "object" ? (p.highlight as { index: number; note: string }) : undefined;
  return {
    title: str(p.title, "Data"),
    type: (p.chartType as ChartType) ?? "bar",
    unit: typeof p.unit === "string" ? p.unit : undefined,
    labels,
    series,
    highlight,
  };
}

const Legend: React.FC<{ series: Series[]; ctx: InfographicCtx; y: number }> = ({ series, ctx, y }) => {
  if (series.length < 2) return null;
  const size = 26 * ctx.s;
  const item = ctx.w / series.length;
  return (
    <g>
      {series.map((sr, j) => {
        const p = enterProgress(ctx.frame, ctx.timing.reveal + j * ctx.ig.stagger_frames, ctx.ig.enter_frames);
        const cx = item * j + item / 2;
        const fs = fitFont(sr.name, item - 50 * ctx.s, size, 16 * ctx.s);
        return (
          <g key={j} opacity={p}>
            <rect x={cx - (sr.name.length * fs * 0.28) - 30 * ctx.s} y={y - 10 * ctx.s} width={20 * ctx.s} height={20 * ctx.s} rx={6 * ctx.s} fill={sr.color} />
            <text x={cx - (sr.name.length * fs * 0.28)} y={y} dominantBaseline="central" fontFamily={FONT} fontWeight={800} fontSize={fs} fill={ctx.ig.card.ink}>{sr.name}</text>
          </g>
        );
      })}
    </g>
  );
};

/** Bars, stacked bars, lines and areas share one value axis and category axis. */
const AxisChart: React.FC<{ d: ReturnType<typeof readProps>; ctx: InfographicCtx }> = ({ d, ctx }) => {
  const { ig, s, frame, fps } = ctx;
  const legendH = d.series.length > 1 ? 50 * s : 0;
  const labelH = 64 * s;
  const axisW = 84 * s;
  const headroom = (d.highlight ? 86 : 30) * s;
  const plot = { x: axisW, y: legendH + headroom, w: ctx.w - axisW - 10 * s, h: ctx.h - legendH - headroom - labelH };
  const stacked = d.type === "stacked-bar";
  const stacks = stacked ? stackSeries(d.series.map(sr => sr.values)) : [];
  const maxVals = stacked ? stacks.flatMap(l => l.map(v => v[1])) : d.series.flatMap(sr => sr.values);
  const { scale: y, ticks } = valueAxis(maxVals, [plot.y + plot.h, plot.y], 4);
  const base = y(0);
  const band = bandAxis(d.labels, [plot.x, plot.x + plot.w], d.type === "line" || d.type === "area" ? 0.5 : 0.26);
  const hiAt = ctx.at("highlight");
  const hiP = d.highlight ? springIn(frame, hiAt, fps, ig.spring.pop) : 0;
  const dim = (i: number) => (d.highlight && i !== d.highlight.index ? 1 - 0.5 * Math.min(1, hiP) : 1);
  const lineChart = d.type === "line" || d.type === "area";
  const xAt = (i: number) => band(`${i}:${d.labels[i]}`)! + band.bandwidth() / 2;
  const drawFrames = Math.round(ig.count_up_frames * 1.2);

  return (
    <svg width={ctx.w} height={ctx.h} style={{ overflow: "visible" }}>
      <defs>
        {d.series.map((sr, j) => (
          <linearGradient key={j} id={`ig-area-${j}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={sr.color} stopOpacity={0.45} />
            <stop offset="100%" stopColor={sr.color} stopOpacity={0.02} />
          </linearGradient>
        ))}
      </defs>
      <Legend series={d.series} ctx={ctx} y={legendH / 2} />
      {ticks.map((t, k) => {
        const gp = enterProgress(frame, ctx.timing.reveal + k * 2, ig.enter_frames + 6);
        const ty = y(t);
        return (
          <g key={k}>
            <DrawPath d={`M${plot.x},${ty} L${plot.x + plot.w},${ty}`} progress={gp} stroke={t === 0 ? ig.card.ink : ig.card.muted} strokeWidth={(t === 0 ? 3 : 2) * s} strokeDasharray={t === 0 ? undefined : `${6 * s} ${8 * s}`} strokeLinecap="round" />
            <text x={plot.x - 14 * s} y={ty} textAnchor="end" dominantBaseline="central" fontFamily={FONT} fontWeight={800} fontSize={24 * s} fill={ig.card.ink} opacity={0.7 * gp}>
              {withUnit(shortNumber(t), d.unit)}
            </text>
          </g>
        );
      })}
      {d.labels.map((l, i) => {
        const at = lineChart ? ctx.timing.reveal + i * 2 : ctx.at(`item:${i}`);
        const p = enterProgress(frame, at, ig.enter_frames);
        const fs = fitFont(l, band.step() * 0.96, 28 * s, 15 * s);
        return (
          <text key={i} x={xAt(i)} y={plot.y + plot.h + labelH / 2 + (1 - p) * 16 * s} textAnchor="middle" dominantBaseline="central" fontFamily={FONT} fontWeight={800} fontSize={fs} fill={ig.card.ink} opacity={p * dim(i)}>
            {l}
          </text>
        );
      })}

      {!lineChart && d.labels.map((_, i) => {
        const at = ctx.at(`item:${i}`);
        const groupW = band.bandwidth();
        const n = stacked ? 1 : d.series.length;
        const bw = groupW / n;
        return (
          <g key={i} opacity={dim(i)}>
            {d.series.map((sr, j) => {
              const segAt = at + j * Math.max(1, Math.round(ig.stagger_frames / 2));
              const g = springIn(frame, segAt, fps, ig.spring.enter);
              const v0 = stacked ? stacks[j]![i]![0] : 0;
              const v1 = stacked ? stacks[j]![i]![1] : sr.values[i]!;
              const yTop = y(v0 + (v1 - v0) * g);
              const yBase = y(v0);
              const x = band(`${i}:${d.labels[i]}`)! + (stacked ? 0 : j * bw) + (stacked ? 0 : 3 * s);
              const w = stacked ? groupW : bw - 6 * s;
              const top = !stacked || j === d.series.length - 1;
              const pathD = top ? roundedTopBar(x, yTop, w, yBase, 12 * s) : yBase - yTop > 0 ? `M${x},${yBase} L${x},${yTop} L${x + w},${yTop} L${x + w},${yBase} Z` : "";
              const shown = countUp(frame, segAt, Math.round(ig.count_up_frames * 0.7), 0, sr.values[i]!);
              const labelSize = fitFont(withUnit(shortNumber(sr.values[i]!), d.unit), (stacked ? w : bw) + 10 * s, 26 * s, 14 * s);
              return (
                <g key={j}>
                  {pathD && <path d={pathD} fill={sr.color} />}
                  {pathD && <path d={pathD} fill="url(#ig-sheen)" opacity={0.25} />}
                  {g > 0.05 && (stacked ? (yBase - yTop > labelSize * 1.3) : true) && (
                    <text
                      x={x + w / 2} y={stacked ? (yTop + yBase) / 2 : yTop - 14 * s} textAnchor="middle" dominantBaseline={stacked ? "central" : "auto"}
                      fontFamily={FONT} fontWeight={900} fontSize={labelSize} fill={stacked ? ig.card.fill : ig.card.ink} opacity={Math.min(1, g * 1.5)}
                    >
                      {withUnit(shortNumber(Math.round(shown * 10) / 10), d.unit)}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        );
      })}

      {lineChart && d.series.map((sr, j) => {
        const at = ctx.at(`series:${j}`);
        const p = enterProgress(frame, at, drawFrames);
        const pts = sr.values.map((v, i) => [xAt(i), y(v)] as [number, number]);
        const line = curvePath(pts);
        const clipW = plot.x + (pts.at(-1)![0] - pts[0]![0]) * p + (pts[0]![0] - plot.x);
        return (
          <g key={j}>
            <clipPath id={`ig-clip-${j}`}><rect x={0} y={0} width={Math.max(0, clipW)} height={ctx.h} /></clipPath>
            {d.type === "area" && <path d={areaPath(pts, base)} fill={`url(#ig-area-${j})`} clipPath={`url(#ig-clip-${j})`} />}
            <DrawPath d={line} progress={p} stroke={sr.color} strokeWidth={8 * s} strokeLinecap="round" strokeLinejoin="round" />
            {pts.map(([px, py], i) => {
              const reach = pts.length > 1 ? i / (pts.length - 1) : 1;
              const dp = springIn(frame, at + Math.round(reach * drawFrames * 0.85), fps, ig.spring.pop);
              if (dp <= 0) return null;
              return <circle key={i} cx={px} cy={py} r={10 * s * dp} fill={ig.card.fill} stroke={sr.color} strokeWidth={6 * s} />;
            })}
            {p >= 0.98 && (() => {
              const [lx, ly] = pts.at(-1)!;
              const v = sr.values.at(-1)!;
              const lp = enterProgress(frame, at + drawFrames, ig.enter_frames);
              return (
                <text x={lx} y={ly - 26 * s} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={28 * s} fill={sr.color} opacity={lp}>
                  {withUnit(shortNumber(v), d.unit)}
                </text>
              );
            })()}
          </g>
        );
      })}

      {d.highlight && hiP > 0 && (() => {
        const i = d.highlight.index;
        const vals = stacked ? stacks.at(-1)!.map(v => v[1]) : d.series[0]!.values;
        const tipX = xAt(i);
        const tipY = y(vals[i] ?? 0) - (lineChart ? 16 * s : 52 * s);
        const color = lineChart ? d.series[0]!.color : ig.card.ink;
        return (
          <>
            {lineChart && <circle cx={tipX} cy={y(vals[i] ?? 0)} r={(14 + 18 * (1 - Math.min(1, hiP))) * s} fill="none" stroke={color} strokeWidth={4 * s} opacity={Math.min(1, hiP)} />}
            <CalloutBubble x={tipX} y={tipY} text={d.highlight.note} ig={ig} s={s} progress={Math.min(1, hiP)} color={color} />
          </>
        );
      })()}
      <defs>
        <linearGradient id="ig-sheen" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#fff" stopOpacity={0.6} />
          <stop offset="45%" stopColor="#fff" stopOpacity={0} />
        </linearGradient>
      </defs>
    </svg>
  );
};

/** Pie and donut: slices sweep in clockwise on their words; a legend counts each share. */
const PieChart: React.FC<{ d: ReturnType<typeof readProps>; ctx: InfographicCtx }> = ({ d, ctx }) => {
  const { ig, s, frame, fps, wide } = ctx;
  const values = d.series[0]!.values;
  const total = values.reduce((a, b) => a + Math.max(0, b), 0) || 1;
  const angles = pieAngles(values);
  const legendW = wide ? ctx.w * 0.45 : ctx.w;
  const legendH = wide ? ctx.h : Math.min(ctx.h * 0.4, d.labels.length * 52 * s);
  const pieBox = wide ? { x: 0, y: 0, w: ctx.w - legendW, h: ctx.h } : { x: 0, y: 0, w: ctx.w, h: ctx.h - legendH - 20 * s };
  const r = Math.min(pieBox.w, pieBox.h) / 2 - 16 * s;
  const cx = pieBox.x + pieBox.w / 2;
  const cy = pieBox.y + pieBox.h / 2;
  const inner = d.type === "donut" ? r * 0.58 : 0;
  const hiP = d.highlight ? springIn(frame, ctx.at("highlight"), fps, ig.spring.pop) : 0;
  const lx = wide ? pieBox.w + 20 * s : 20 * s;
  const ly = wide ? (ctx.h - d.labels.length * 56 * s) / 2 : pieBox.h + 20 * s;
  const rowH = wide ? 56 * s : legendH / Math.max(1, d.labels.length);
  const center = countUp(frame, ctx.timing.reveal, ig.count_up_frames * 2, 0, total);

  return (
    <svg width={ctx.w} height={ctx.h} style={{ overflow: "visible" }}>
      <g transform={`translate(${cx} ${cy})`}>
        <circle r={r} fill={ig.card.muted} opacity={0.25} />
        {angles.map((a, i) => {
          const p = enterProgress(frame, ctx.at(`item:${i}`), Math.round(ig.enter_frames * 1.4));
          if (p <= 0) return null;
          const end = a.start + (a.end - a.start) * p;
          const isHi = d.highlight?.index === i;
          const push = isHi ? 18 * s * Math.min(1, hiP) : 0;
          const mid = (a.start + end) / 2;
          return (
            <g key={i} transform={`translate(${Math.sin(mid) * push} ${-Math.cos(mid) * push})`} opacity={d.highlight && !isHi ? 1 - 0.4 * Math.min(1, hiP) : 1}>
              <path d={slicePath(inner, r, a.start, end, 6 * s)} fill={seriesColor(ig, i)} stroke={ig.card.fill} strokeWidth={4 * s} />
            </g>
          );
        })}
        {d.type === "donut" && (
          <>
            <text y={-8 * s} textAnchor="middle" dominantBaseline="central" fontFamily={FONT} fontWeight={900} fontSize={fitFont(withUnit(shortNumber(total), d.unit), inner * 1.6, 64 * s, 24 * s)} fill={ig.card.ink}>
              {withUnit(shortNumber(Math.round(center)), d.unit)}
            </text>
            <text y={34 * s} textAnchor="middle" dominantBaseline="central" fontFamily={FONT} fontWeight={800} fontSize={22 * s} fill={ig.card.ink} opacity={0.6}>
              {d.series[0]!.name}
            </text>
          </>
        )}
        {d.highlight && hiP > 0 && (() => {
          const a = angles[d.highlight.index]!;
          const mid = (a.start + a.end) / 2;
          return <CalloutBubble x={Math.sin(mid) * (r * 0.8)} y={-Math.cos(mid) * (r * 0.8)} text={d.highlight.note} ig={ig} s={s} progress={Math.min(1, hiP)} color={ig.card.ink} />;
        })()}
      </g>
      {d.labels.map((l, i) => {
        const p = enterProgress(frame, ctx.at(`item:${i}`), ig.enter_frames);
        const pct = countUp(frame, ctx.at(`item:${i}`), ig.count_up_frames, 0, (Math.max(0, values[i]!) / total) * 100);
        const y = ly + i * rowH + rowH / 2;
        const fs = Math.min(30 * s, rowH * 0.6);
        return (
          <g key={i} opacity={p} transform={`translate(${(1 - p) * 24 * s} 0)`}>
            <rect x={lx} y={y - fs * 0.45} width={fs * 0.9} height={fs * 0.9} rx={fs * 0.25} fill={seriesColor(ig, i)} />
            <text x={lx + fs * 1.3} y={y} dominantBaseline="central" fontFamily={FONT} fontWeight={800} fontSize={fitFont(l, legendW * 0.6, fs, 14 * s)} fill={ig.card.ink}>{l}</text>
            <text x={lx + legendW - 40 * s} y={y} textAnchor="end" dominantBaseline="central" fontFamily={FONT} fontWeight={900} fontSize={fs} fill={ig.card.ink}>{`${Math.round(pct)}%`}</text>
          </g>
        );
      })}
    </svg>
  );
};

export const DataChart: React.FC<TemplateProps> = ({ scene, plan }) => (
  <InfographicFrame scene={scene} plan={plan} title={str(scene.templateProps.title, "Data")}>
    {ctx => {
      const d = readProps(scene.templateProps, ctx.ig);
      return d.type === "pie" || d.type === "donut" ? <PieChart d={d} ctx={ctx} /> : <AxisChart d={d} ctx={ctx} />;
    }}
  </InfographicFrame>
);

