/** process-flow: 2–6 numbered steps; each arrow draws on before the next step enters (column in 9:16, row in 16:9). */
import React from "react";
import { DrawPath } from "../infographics/draw";
import { InfoIcon } from "../infographics/icons";
import { enterProgress, springIn } from "../infographics/motion";
import { InfographicFrame, depthShadow, rgba } from "../infographics/stage";
import { fitFont, seriesColor } from "../infographics/ui";
import { FONT } from "../theme";
import { str, type TemplateProps } from "./common";
import { arrowWindows } from "../infographics/templateMath";


type Step = { label: string; icon?: string };

export const ProcessFlow: React.FC<TemplateProps> = ({ scene, plan }) => {
  const steps = (Array.isArray(scene.templateProps.steps) ? scene.templateProps.steps : []) as Step[];
  const title = str(scene.templateProps.title, "");
  return (
    <InfographicFrame scene={scene} plan={plan} title={title || undefined} bare>
      {ctx => {
        const { ig, s, frame, fps, w, h, wide } = ctx;
        const n = Math.max(1, steps.length);
        const stepFrames = steps.map((_, i) => ctx.at(`step:${i}`));
        const arrows = arrowWindows(stepFrames, ig.enter_frames);
        const gap = (wide ? 64 : 38) * s;
        const nodeW = wide ? (w - gap * (n - 1)) / n : w;
        const nodeH = wide ? Math.min(h * 0.68, 300 * s) : Math.min((h - gap * (n - 1)) / n, 156 * s);
        const total = wide ? n * nodeW + (n - 1) * gap : n * nodeH + (n - 1) * gap;
        const start = wide ? (w - total) / 2 : (h - total) / 2;
        const pos = (i: number) =>
          wide ? { x: start + i * (nodeW + gap), y: (h - nodeH) / 2 } : { x: (w - nodeW) / 2, y: start + i * (nodeH + gap) };
        const badge = (wide ? 0.34 * nodeH : 0.62 * nodeH);
        return (
          <svg width={w} height={h} style={{ overflow: "visible", position: "absolute", left: 0, top: 0 }}>
            {arrows.map((a, k) => {
              const from = pos(k), to = pos(k + 1);
              const d = wide
                ? `M${from.x + nodeW + 8 * s},${from.y + nodeH / 2} L${to.x - 14 * s},${to.y + nodeH / 2}`
                : `M${from.x + nodeW / 2},${from.y + nodeH + 6 * s} L${to.x + nodeW / 2},${to.y - 12 * s}`;
              const p = enterProgress(frame, a.start, a.end - a.start);
              const tip = wide ? { x: to.x - 14 * s, y: to.y + nodeH / 2 } : { x: to.x + nodeW / 2, y: to.y - 12 * s };
              const headRot = wide ? 0 : 90;
              return (
                <g key={k}>
                  <DrawPath d={d} progress={p} stroke={ig.card.fill} strokeWidth={8 * s} strokeLinecap="round" strokeDasharray={undefined} opacity={0.95} />
                  {p >= 0.98 && (
                    <path transform={`translate(${tip.x} ${tip.y}) rotate(${headRot})`} d={`M${-16 * s},${-14 * s} L${4 * s},0 L${-16 * s},${14 * s} Z`} fill={ig.card.fill} />
                  )}
                </g>
              );
            })}
            {steps.map((st, i) => {
              const at = stepFrames[i]!;
              const sp = springIn(frame, at, fps, ig.spring.enter);
              if (sp <= 0) return null;
              const { x, y } = pos(i);
              const color = seriesColor(ig, i);
              const fs = fitFont(st.label, wide ? (nodeW - 30 * s) * 1.8 : (nodeW - badge - 60 * s) * 1.6, 54 * s, 24 * s);
              return (
                <foreignObject key={i} x={x} y={y} width={nodeW} height={nodeH} style={{ overflow: "visible" }}>
                  <div
                    style={{
                      width: nodeW, height: nodeH, boxSizing: "border-box", borderRadius: ig.card.radius * s * 0.75,
                      background: ctx.overVisual ? rgba(ig.card.fill, 0.94) : ig.card.fill,
                      backdropFilter: ctx.overVisual ? "blur(10px)" : undefined, WebkitBackdropFilter: ctx.overVisual ? "blur(10px)" : undefined,
                      border: `${Math.max(1.5, Math.round(2 * s))}px solid ${rgba(ig.card.ink, 0.08)}`,
                      borderLeft: !wide ? `${8 * s}px solid ${color}` : undefined,
                      borderTop: wide ? `${8 * s}px solid ${color}` : undefined,
                      boxShadow: depthShadow(ig.depth), display: "flex", flexDirection: wide ? "column" : "row", alignItems: "center",
                      justifyContent: wide ? "center" : "flex-start", gap: 18 * s, padding: `${12 * s}px ${20 * s}px`,
                      transform: `translate${wide ? "Y" : "X"}(${((1 - sp) * 48 * s).toFixed(2)}px) scale(${(0.88 + 0.12 * sp).toFixed(4)})`,
                      opacity: Math.min(1, sp * 2.2),
                    }}
                  >
                    <div style={{ flex: "none", width: badge, height: badge, borderRadius: "50%", background: color, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "inset 0 -6px 0 rgba(0,0,0,0.15)" }}>
                      {st.icon ? (
                        <InfoIcon name={st.icon} size={badge * 0.58} color={ig.card.fill} />
                      ) : (
                        <span style={{ fontFamily: FONT, fontWeight: 900, fontSize: badge * 0.55, color: ig.card.fill }}>{i + 1}</span>
                      )}
                    </div>
                    <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: fs, color: ig.card.ink, textAlign: wide ? "center" : "left", lineHeight: 1.1 }}>{st.label}</div>
                  </div>
                </foreignObject>
              );
            })}
          </svg>
        );
      }}
    </InfographicFrame>
  );
};
