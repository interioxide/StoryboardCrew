import React from "react";
import { useCurrentFrame } from "remotion";
import { easeOut } from "../lib/easing";
import { FONT } from "../theme";
import { frameOf, hasVisual, INK, Pop, str, type TemplateProps } from "./common";

type ChartSeries = { name: string; color?: string; values: number[] };

const DEFAULT_COLORS = ["#38BDF8", "#F97316", "#10B981"];

function formatVal(v: number, unit?: string): string {
  const num = v >= 1000 ? v.toLocaleString("en-US", { maximumFractionDigits: 0 }) : String(v);
  return unit === "$" ? `$${num}` : unit ? `${num}${unit}` : num;
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(startAngle));
  const y1 = cy + r * Math.sin(rad(startAngle));
  const x2 = cx + r * Math.cos(rad(endAngle));
  const y2 = cy + r * Math.sin(rad(endAngle));
  const large = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`;
}

export const DataChart: React.FC<TemplateProps> = ({ scene, plan }) => {
  const frame = useCurrentFrame();
  const at = scene.revealFrames[0] ?? 0;
  const p = easeOut(Math.max(0, Math.min(1, (frame - at) / 22)));
  const { boxes: b, wide, s } = frameOf(scene, plan);
  const visual = hasVisual(scene);

  const title = str(scene.templateProps.title, "Data");
  const chartType = (scene.templateProps.chartType as "bar" | "line" | "pie" | "donut") ?? "bar";
  const unit = typeof scene.templateProps.unit === "string" ? scene.templateProps.unit : undefined;
  const labels = Array.isArray(scene.templateProps.labels) ? (scene.templateProps.labels as string[]) : ["A", "B"];
  const series = Array.isArray(scene.templateProps.series)
    ? (scene.templateProps.series as ChartSeries[]).map((sr, i) => ({
        name: sr.name,
        color: sr.color ?? DEFAULT_COLORS[i % DEFAULT_COLORS.length]!,
        values: sr.values,
      }))
    : [{ name: "Value", color: DEFAULT_COLORS[0]!, values: [10, 20] }];

  const region = visual ? (b.band ?? b.headline) : b.content;
  const cardW = wide ? (visual ? 780 * s : 1120 * s) : 940;
  const cardH = wide ? (visual ? 340 * s : 560 * s) : (visual ? 345 : 620);
  const topY = !wide && visual ? 182 : region.top;
  const svgW = 860;
  const svgH = visual ? 268 : 420;
  const padL = 88;
  const padR = 88;
  const padT = 40;
  const padB = 48;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const allVals = series.flatMap(sr => sr.values);
  const maxVal = Math.max(1, ...allVals) * 1.15;

  return (
    <div
      style={{
        position: "absolute",
        top: topY,
        left: region.left + (region.width - cardW) / 2,
        width: cardW,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      <Pop at={at}>
        <div
          style={{
            width: cardW,
            height: cardH,
            backgroundColor: "rgba(247, 244, 236, 0.96)",
            borderRadius: 24 * s,
            border: `${5 * s}px solid ${INK}`,
            boxShadow: `0 ${10 * s}px 0 rgba(29,29,31,0.28)`,
            padding: `${14 * s}px ${22 * s}px ${10 * s}px`,
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          {/* Header + Legend */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: (visual ? 28 : 34) * s, color: INK, lineHeight: 1.1 }}>
              {title}
            </div>
            <div style={{ display: "flex", gap: 14 * s, flexWrap: "wrap", justifyContent: "flex-end" }}>
              {series.map((sr, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 6 * s }}>
                  <span style={{ width: 16 * s, height: 16 * s, borderRadius: 4, backgroundColor: sr.color, border: `2.5px solid ${INK}`, display: "inline-block" }} />
                  <span style={{ fontFamily: FONT, fontWeight: 800, fontSize: (visual ? 20 : 22) * s, color: INK }}>{sr.name}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Chart SVG */}
          <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: "100%", height: "100%", overflow: "visible" }}>
            {chartType === "bar" && (
              <>
                {[0.25, 0.5, 0.75, 1].map((t, gi) => {
                  const gy = padT + plotH * (1 - t);
                  return <line key={gi} x1={padL} y1={gy} x2={svgW - padR} y2={gy} stroke="#CBD5E1" strokeWidth={2} strokeDasharray="6 6" />;
                })}
                <line x1={padL} y1={padT + plotH} x2={svgW - padR} y2={padT + plotH} stroke={INK} strokeWidth={4} />
                {labels.map((lbl, li) => {
                  const groupW = plotW / labels.length;
                  const gx = padL + groupW * li + groupW * 0.14;
                  const usableW = groupW * 0.72;
                  const barW = Math.min(72, usableW / series.length - 8);
                  return (
                    <g key={li}>
                      {series.map((sr, si) => {
                        const val = sr.values[li] ?? 0;
                        const h = (val / maxVal) * plotH * p;
                        const bx = gx + si * (barW + 8) + (usableW - series.length * (barW + 8)) / 2;
                        const by = padT + plotH - h;
                        return (
                          <g key={si}>
                            <rect x={bx} y={by} width={barW} height={Math.max(2, h)} rx={6} fill={sr.color} stroke={INK} strokeWidth={3.5} />
                            {p > 0.45 && (
                              <text
                                x={bx + barW / 2}
                                y={Math.max(22, by - 10)}
                                textAnchor="middle"
                                fill={INK}
                                stroke="#F7F4EC"
                                strokeWidth={6}
                                paintOrder="stroke"
                                fontFamily={FONT}
                                fontWeight={900}
                                fontSize={22}
                              >
                                {formatVal(val, unit)}
                              </text>
                            )}
                          </g>
                        );
                      })}
                      <text x={padL + groupW * (li + 0.5)} y={svgH - 10} textAnchor="middle" fill={INK} fontFamily={FONT} fontWeight={800} fontSize={22}>
                        {lbl}
                      </text>
                    </g>
                  );
                })}
              </>
            )}

            {chartType === "line" && (() => {
              const allPts = series.map((sr, si) =>
                labels.map((_, li) => {
                  const x = padL + (labels.length === 1 ? plotW / 2 : (li / (labels.length - 1)) * plotW);
                  const val = sr.values[li] ?? 0;
                  const y = padT + plotH - (val / maxVal) * plotH;
                  return { si, li, x, y, val, color: sr.color };
                })
              );

              // Collision-free label Y positions per x-index (highest point above, lower point below, min 28px gap)
              const labelYMap = new Map<string, number>();
              const minGap = 28;
              const minY = 20;
              const maxY = padT + plotH - 8;
              for (let li = 0; li < labels.length; li++) {
                const col = allPts.map(pts => pts[li]!).sort((a, b) => a.y - b.y);
                const placed = col.map((pt, rank) => {
                  if (col.length === 1) return Math.max(minY, pt.y - 18);
                  if (rank === 0) return Math.max(minY, pt.y - 18);
                  const below = pt.y + 26;
                  return below <= maxY ? below : Math.max(minY, pt.y - 18);
                });
                // Push apart downward if colliding
                for (let k = 1; k < placed.length; k++) {
                  if (placed[k]! - placed[k - 1]! < minGap) {
                    placed[k] = placed[k - 1]! + minGap;
                  }
                }
                // If bottom overflowed maxY, shift upward while keeping minGap
                if (placed.length > 0 && placed[placed.length - 1]! > maxY) {
                  placed[placed.length - 1] = maxY;
                  for (let k = placed.length - 2; k >= 0; k--) {
                    if (placed[k + 1]! - placed[k]! < minGap) {
                      placed[k] = Math.max(minY, placed[k + 1]! - minGap);
                    }
                  }
                }
                col.forEach((pt, idx) => {
                  labelYMap.set(`${pt.si}-${pt.li}`, placed[idx]!);
                });
              }

              return (
                <>
                  {[0.25, 0.5, 0.75, 1].map((t, gi) => {
                    const gy = padT + plotH * (1 - t);
                    return <line key={gi} x1={padL} y1={gy} x2={svgW - padR} y2={gy} stroke="#CBD5E1" strokeWidth={2} strokeDasharray="6 6" />;
                  })}
                  <line x1={padL} y1={padT + plotH} x2={svgW - padR} y2={padT + plotH} stroke={INK} strokeWidth={4} />
                  {labels.map((lbl, li) => {
                    const x = padL + (labels.length === 1 ? plotW / 2 : (li / (labels.length - 1)) * plotW);
                    return (
                      <text key={li} x={x} y={svgH - 10} textAnchor="middle" fill={INK} fontFamily={FONT} fontWeight={800} fontSize={22}>
                        {lbl}
                      </text>
                    );
                  })}
                  {/* Pass 1: Lines */}
                  {series.map((sr, si) => {
                    const pts = allPts[si]!;
                    const d = pts.map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x} ${pt.y}`).join(" ");
                    let pathLen = 1;
                    for (let k = 1; k < pts.length; k++) {
                      pathLen += Math.hypot(pts[k]!.x - pts[k - 1]!.x, pts[k]!.y - pts[k - 1]!.y);
                    }
                    return (
                      <g key={`line-${si}`}>
                        <path
                          d={d}
                          fill="none"
                          stroke={INK}
                          strokeWidth={10}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeDasharray={pathLen}
                          strokeDashoffset={pathLen * (1 - p)}
                        />
                        <path
                          d={d}
                          fill="none"
                          stroke={sr.color}
                          strokeWidth={5.5}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeDasharray={pathLen}
                          strokeDashoffset={pathLen * (1 - p)}
                        />
                      </g>
                    );
                  })}
                  {/* Pass 2: Dots */}
                  {allPts.map((pts, si) =>
                    pts.map((pt, pi) => {
                      const threshold = pi / Math.max(1, pts.length - 1);
                      if (p < threshold * 0.85) return null;
                      return (
                        <circle key={`dot-${si}-${pi}`} cx={pt.x} cy={pt.y} r={8.5} fill={pt.color} stroke={INK} strokeWidth={3.5} />
                      );
                    })
                  )}
                  {/* Pass 3: Labels always on top with crisp halo & zero overlap */}
                  {allPts.map((pts, si) =>
                    pts.map((pt, pi) => {
                      const threshold = pi / Math.max(1, pts.length - 1);
                      if (p < threshold * 0.85) return null;
                      const ly = labelYMap.get(`${si}-${pi}`) ?? (pt.y - 18);
                      return (
                        <text
                          key={`lbl-${si}-${pi}`}
                          x={pt.x}
                          y={ly}
                          textAnchor="middle"
                          fill={INK}
                          stroke="#F7F4EC"
                          strokeWidth={7}
                          paintOrder="stroke"
                          fontFamily={FONT}
                          fontWeight={900}
                          fontSize={22}
                        >
                          {formatVal(pt.val, unit)}
                        </text>
                      );
                    })
                  )}
                </>
              );
            })()}

            {(chartType === "pie" || chartType === "donut") && (() => {
              const vals = series[0]?.values ?? [];
              const total = Math.max(1e-6, vals.reduce((acc, v) => acc + Math.max(0, v), 0));
              const cx = svgW * 0.34;
              const cy = svgH * 0.5;
              const r = Math.min(svgH * 0.42, 118);
              let angle = 0;
              return (
                <g>
                  {vals.map((v, i) => {
                    const share = Math.max(0, v) / total;
                    const sweep = Math.max(0.5, share * 360 * p);
                    const start = angle;
                    angle += share * 360 * p;
                    const sliceColor = DEFAULT_COLORS[i % DEFAULT_COLORS.length]!;
                    return (
                      <path
                        key={i}
                        d={describeArc(cx, cy, r, start, start + sweep)}
                        fill={sliceColor}
                        stroke={INK}
                        strokeWidth={4}
                      />
                    );
                  })}
                  {chartType === "donut" && (
                    <circle cx={cx} cy={cy} r={r * 0.48} fill="#F7F4EC" stroke={INK} strokeWidth={4} />
                  )}
                  {labels.map((lbl, i) => {
                    const val = vals[i] ?? 0;
                    const pctText = `${Math.round((val / total) * 100)}%`;
                    const ly = 46 + i * 38;
                    const lx = svgW * 0.58;
                    return (
                      <g key={i}>
                        <rect x={lx} y={ly - 16} width={20} height={20} rx={5} fill={DEFAULT_COLORS[i % DEFAULT_COLORS.length]!} stroke={INK} strokeWidth={3} />
                        <text x={lx + 30} y={ly} fill={INK} fontFamily={FONT} fontWeight={800} fontSize={20}>
                          {lbl}: {formatVal(val, unit)} ({pctText})
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })()}
          </svg>
        </div>
      </Pop>
    </div>
  );
};
