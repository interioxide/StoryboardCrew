/** gauge: a ring or semicircle meter that sweeps to a value while the number counts, with optional bands. */
import React from "react";
import { countUp, enterProgress, formatCount, springIn } from "../infographics/motion";
import { slicePath } from "../infographics/scale";
import { InfographicFrame } from "../infographics/stage";
import { fitFont } from "../infographics/ui";
import { FONT } from "../theme";
import { str, type TemplateProps } from "./common";
import { gaugeAngle, gaugeTrack, type GaugeStyle } from "../infographics/templateMath";




export const Gauge: React.FC<TemplateProps> = ({ scene, plan }) => {
  const p = scene.templateProps;
  const value = Number(p.value ?? 0);
  const max = Number(p.max ?? 100);
  const style: GaugeStyle = p.style === "semicircle" ? "semicircle" : "ring";
  const unit = typeof p.unit === "string" ? p.unit : "";
  const prefix = typeof p.prefix === "string" ? p.prefix : "";
  const decimals = typeof p.decimals === "number" ? p.decimals : undefined;
  const bands = Array.isArray(p.bands) ? (p.bands as { to: number; color?: string }[]) : [];
  return (
    <InfographicFrame scene={scene} plan={plan} title={str(p.label, "")} maxBodyHeight={640}>
      {ctx => {
        const { ig, s, frame, fps, w, h } = ctx;
        const at = ctx.at("value");
        const sweepFrames = Math.round(ig.count_up_frames * 1.3);
        const prog = enterProgress(frame, at, sweepFrames);
        const semi = style === "semicircle";
        const r = semi ? Math.min(w / 2, h * 0.78) - 20 * s : Math.min(w, h) / 2 - 24 * s;
        const thick = r * 0.2;
        const cx = w / 2;
        const cy = semi ? h * 0.82 : h / 2;
        const [a0, a1] = gaugeTrack(style);
        const end = gaugeAngle(prog, value, max, style);
        const shown = formatCount(countUp(frame, at, sweepFrames, 0, value), value, { decimals, prefix, suffix: unit });
        const pop = springIn(frame, ctx.timing.reveal, fps, ig.spring.enter);
        const tipX = Math.sin(end) * (r - thick / 2);
        const tipY = -Math.cos(end) * (r - thick / 2);
        let prev = 0;
        return (
          <svg width={w} height={h} style={{ overflow: "visible" }}>
            <defs>
              <linearGradient id="ig-gauge" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor={ig.series_palette[0]} />
                <stop offset="100%" stopColor={ig.positive} />
              </linearGradient>
            </defs>
            <g transform={`translate(${cx} ${cy}) scale(${(0.85 + 0.15 * pop).toFixed(4)})`} opacity={Math.min(1, pop * 2)}>
              <path d={slicePath(r - thick, r, a0, a1, thick / 2)} fill={ig.card.muted} opacity={0.45} />
              {bands.map((b, k) => {
                const from = a0 + (a1 - a0) * Math.max(0, Math.min(1, prev / max));
                const to = a0 + (a1 - a0) * Math.max(0, Math.min(1, b.to / max));
                prev = b.to;
                const bp = enterProgress(frame, ctx.timing.reveal + k * ig.stagger_frames, ig.enter_frames);
                const color = b.color ?? [ig.positive, ig.series_palette[2]!, ig.negative, ig.series_palette[1]!][k % 4]!;
                return <path key={k} d={slicePath(r + 8 * s, r + 20 * s, from, from + (to - from) * bp)} fill={color} />;
              })}
              {prog > 0 && <path d={slicePath(r - thick, r, a0, Math.max(a0 + 0.001, end), thick / 2)} fill="url(#ig-gauge)" />}
              {prog > 0 && <circle cx={tipX} cy={tipY} r={thick * 0.62} fill={ig.card.fill} stroke={ig.positive} strokeWidth={5 * s} />}
              {semi && (
                <g transform={`rotate(${((end * 180) / Math.PI).toFixed(3)})`}>
                  <path d={`M${-10 * s},0 L0,${-(r - thick - 18 * s)} L${10 * s},0 Z`} fill={ig.card.ink} />
                  <circle r={18 * s} fill={ig.card.ink} />
                </g>
              )}
              <text
                y={semi ? -r * 0.42 : 0} textAnchor="middle" dominantBaseline="central" fontFamily={FONT} fontWeight={900}
                fontSize={fitFont(formatCount(value, value, { decimals, prefix, suffix: unit }), (r - thick) * 1.5, r * 0.55, 40 * s)} fill={ig.card.ink}
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {shown}
              </text>
              {!semi && (
                <text y={r * 0.34} textAnchor="middle" dominantBaseline="central" fontFamily={FONT} fontWeight={800} fontSize={26 * s} fill={ig.card.ink} opacity={0.55}>
                  {`of ${prefix}${max.toLocaleString("en-US")}${unit}`}
                </text>
              )}
            </g>
          </svg>
        );
      }}
    </InfographicFrame>
  );
};
