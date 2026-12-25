/** map-pin: a stylised (not to scale) land card; the pin drops with a bounce and ripples, then the place name rises in. */
import React from "react";
import { springIn } from "../infographics/motion";
import { InfographicFrame } from "../infographics/stage";
import { fitFont } from "../infographics/ui";
import { FONT } from "../theme";
import { str, type TemplateProps } from "./common";

const LAND = "M80,300 C60,200 160,120 260,140 C330,60 470,70 520,140 C620,110 760,160 740,260 C790,330 700,410 600,380 C520,430 380,420 320,380 C220,420 110,390 80,300 Z";

export const MapPin: React.FC<TemplateProps> = ({ scene, plan }) => {
  const place = str(scene.templateProps.place);
  return (
    <InfographicFrame scene={scene} plan={plan} maxBodyHeight={560}>
      {ctx => {
        const { ig, s, frame, fps, w, h } = ctx;
        const at = ctx.at("card");
        const drop = springIn(frame, at + 6, fps, { damping: 9, stiffness: 160, mass: 0.8 });
        const nameIn = springIn(frame, at + 16, fps, ig.spring.enter);
        const mapH = h - 108 * s;
        const shadowScale = Math.max(0.35, Math.min(1, drop));
        const ripples = [0, 1, 2].map(k => {
          const t = (frame - (at + 14) - k * 12) / 36;
          return t < 0 ? null : (t % 1);
        });
        return (
          <>
            <svg width={w} height={mapH} viewBox="0 0 844 454" preserveAspectRatio="xMidYMid meet" style={{ borderRadius: 18 * s, overflow: "hidden" }}>
              <rect x={0} y={0} width={844} height={454} fill={ig.series_palette[3] ?? ig.series_palette[0]} opacity={0.18} />
              {[140, 280, 420, 560, 700].map(gx => (
                <line key={gx} x1={gx} y1={0} x2={gx} y2={454} stroke={ig.card.ink} strokeWidth={1.5} opacity={0.07} />
              ))}
              {[110, 225, 340].map(gy => (
                <line key={gy} x1={0} y1={gy} x2={844} y2={gy} stroke={ig.card.ink} strokeWidth={1.5} opacity={0.07} />
              ))}
              <path d={LAND} fill={ig.series_palette[0]} opacity={0.18} transform="translate(0 8)" />
              <path d={LAND} fill={ig.series_palette[0]} opacity={0.9} />
              <path d={LAND} fill="none" stroke={ig.card.fill} strokeWidth={6} opacity={0.85} />
              {ripples.map((r, k) => r === null ? null : (
                <ellipse key={k} cx={422} cy={262} rx={28 + 108 * r} ry={(28 + 108 * r) * 0.36} fill="none" stroke={ig.card.fill} strokeWidth={5} opacity={(1 - r) * 0.85} />
              ))}
              <g opacity={frame < at + 6 ? 0 : 1}>
                <ellipse cx={422} cy={262} rx={26 * shadowScale} ry={9 * shadowScale} fill="rgba(0,0,0,0.28)" />
                <g transform={`translate(0 ${((drop - 1) * 240).toFixed(2)})`}>
                  <path d="M422,262 C392,212 372,192 372,162 A50,50 0 1 1 472,162 C472,192 452,212 422,262 Z" fill={ig.negative} stroke={ig.card.ink} strokeWidth={6} />
                  <circle cx={422} cy={160} r={18} fill={ig.card.fill} />
                </g>
              </g>
            </svg>
            <div style={{ position: "absolute", left: 0, top: mapH + 8 * s, width: w, height: 100 * s, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4 * s, opacity: Math.min(1, nameIn * 2), transform: `translateY(${((1 - nameIn) * 24 * s).toFixed(2)}px)` }}>
              <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 18 * s, letterSpacing: "0.14em", color: ig.series_palette[0], textTransform: "uppercase" }}>Location</div>
              <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: fitFont(place, w, 64 * s, 32 * s), color: ig.card.ink, lineHeight: 1.05 }}>
                {place}
              </div>
            </div>
          </>
        );
      }}
    </InfographicFrame>
  );
};
