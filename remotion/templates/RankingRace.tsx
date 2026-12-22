/** ranking-race: horizontal bars grow, shrink and smoothly re-rank across 2–6 time steps. */
import React from "react";
import { InfoIcon } from "../infographics/icons";
import { enterProgress } from "../infographics/motion";
import { shortNumber, withUnit } from "../infographics/scale";
import { InfographicFrame } from "../infographics/stage";
import { fitFont, seriesColor } from "../infographics/ui";
import { FONT } from "../theme";
import { str, type TemplateProps } from "./common";
import { raceValues, rankingRaceColumns, smoothRanks, type RaceItem as Item } from "../infographics/templateMath";





export const RankingRace: React.FC<TemplateProps> = ({ scene, plan }) => {
  const p = scene.templateProps;
  const steps = Array.isArray(p.steps) ? (p.steps as string[]) : ["Then", "Now"];
  const items = Array.isArray(p.items) ? (p.items as Item[]) : [];
  const unit = typeof p.unit === "string" ? p.unit : undefined;
  return (
    <InfographicFrame scene={scene} plan={plan} title={str(p.title, "")} maxBodyHeight={720}>
      {ctx => {
        const { ig, s, frame, w, h } = ctx;
        const stepFrames = steps.map((_, k) => ctx.at(`step:${k}`));
        const gaps = stepFrames.slice(1).map((f, k) => f - stepFrames[k]!);
        const T = Math.max(8, Math.min(Math.round(ig.count_up_frames * 1.2), ...(gaps.length ? gaps : [ig.count_up_frames])));
        const vals = raceValues(frame, stepFrames, items, T, ig.count_up_frames);
        const rk = smoothRanks(frame, stepFrames, items, T, ig.count_up_frames);
        const max = Math.max(1e-9, ...vals);
        const stepH = 96 * s;
        const rowH = (h - stepH) / Math.max(1, items.length);
        const barH = rowH * 0.68;
        const formattedValues = items.flatMap(it => it.values).map(v => withUnit(shortNumber(Math.round(v * 10) / 10), unit));
        const { nameW, trackW, valueFontSize } = rankingRaceColumns({ w, s, barH, formattedValues });
        let k = 0;
        for (let i = 0; i < stepFrames.length; i++) if (frame >= stepFrames[i]!) k = i;
        const roll = enterProgress(frame, stepFrames[k]!, 10);
        return (
          <>
            {items.map((it, i) => {
              const y = rk[i]! * rowH + (rowH - barH) / 2;
              const color = seriesColor(ig, i, it.color);
              const bw = Math.max(barH * 0.3, (vals[i]! / max) * trackW);
              const appear = enterProgress(frame, ctx.timing.reveal + i * 2, ig.enter_frames);
              const fs = fitFont(it.name, nameW - 16 * s, 30 * s, 16 * s);
              return (
                <div key={i} style={{ position: "absolute", left: 0, top: y, width: w, height: barH, opacity: appear }}>
                  <div style={{ position: "absolute", left: 0, width: nameW - 14 * s, top: 0, height: barH, display: "flex", alignItems: "center", justifyContent: "flex-end", fontFamily: FONT, fontWeight: 900, fontSize: fs, color: ig.card.ink, textAlign: "right" }}>
                    {it.name}
                  </div>
                  <div
                    style={{
                      position: "absolute", left: nameW, top: 0, height: barH, width: bw, borderRadius: barH * 0.28,
                      background: `linear-gradient(180deg, ${color}, ${color})`, boxShadow: `0 ${6 * s}px ${14 * s}px rgba(0,0,0,0.22), inset 0 ${barH * 0.12}px 0 rgba(255,255,255,0.28)`,
                      display: "flex", alignItems: "center", justifyContent: "flex-end", paddingRight: 8 * s, boxSizing: "border-box",
                    }}
                  >
                    {it.icon && bw > barH * 1.2 && <InfoIcon name={it.icon} size={barH * 0.62} color={ig.card.fill} />}
                  </div>
                  <div style={{ position: "absolute", left: nameW + bw + 12 * s, top: 0, height: barH, display: "flex", alignItems: "center", fontFamily: FONT, fontWeight: 900, fontSize: valueFontSize, color: ig.card.ink, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                    {withUnit(shortNumber(Math.round(vals[i]! * 10) / 10), unit)}
                  </div>
                </div>
              );
            })}
            <div style={{ position: "absolute", right: 0, bottom: 0, height: stepH, width: w, overflow: "hidden" }}>
              {[k - 1, k].filter(i => i >= 0).map(i => {
                const isNew = i === k;
                const y = isNew ? (1 - roll) * stepH : -roll * stepH;
                return (
                  <div key={i} style={{ position: "absolute", right: 10 * s, top: y, height: stepH, display: "flex", alignItems: "center", fontFamily: FONT, fontWeight: 900, fontSize: Math.min(84 * s, stepH * 0.9), color: ig.card.ink, opacity: (isNew ? roll : 1 - roll) * 0.85 * (frame >= stepFrames[0]! ? 1 : 0) }}>
                    {steps[i]}
                  </div>
                );
              })}
            </div>
          </>
        );
      }}
    </InfographicFrame>
  );
};
