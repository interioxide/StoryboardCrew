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
    <InfographicFrame scene={scene} plan={plan}>
      {ctx => {
        const { ig, s, frame, fps, w, h } = ctx;
        const at = ctx.at("card");
        const drop = springIn(frame, at + 6, fps, { damping: 9, stiffness: 160, mass: 0.8 });
        const nameIn = springIn(frame, at + 16, fps, ig.spring.enter);
        const mapH = h - 140 * s;
        const ripples = [0, 1, 2].map(k => {
          const t = (frame - (at + 14) - k * 12) / 36;
          return t < 0 ? null : (t % 1);
        });
        return (
          <>
            <svg width={w} height={mapH} viewBox="0 0 844 454" preserveAspectRatio="xMidYMid meet">
              <rect x={-200} y={-200} width={1244} height={854} fill={ig.series_palette[3] ?? ig.series_palette[0]} opacity={0.25} />
              <path d={LAND} fill={ig.series_palette[0]} opacity={0.85} />
              <path d={LAND} fill="none" stroke={ig.card.fill} strokeWidth={6} opacity={0.7} />
              {ripples.map((r, k) => r === null ? null : (
                <ellipse key={k} cx={422} cy={262} rx={30 + 110 * r} ry={(30 + 110 * r) * 0.38} fill="none" stroke={ig.card.fill} strokeWidth={5} opacity={(1 - r) * 0.8} />
              ))}
              <g transform={`translate(0 ${((drop - 1) * 260).toFixed(2)})`} opacity={frame < at + 6 ? 0 : 1}>
                <ellipse cx={422} cy={262} rx={26} ry={9} fill="rgba(0,0,0,0.25)" />
                <path d="M422,262 C392,212 372,192 372,162 A50,50 0 1 1 472,162 C472,192 452,212 422,262 Z" fill={ig.negative} stroke={ig.card.ink} strokeWidth={6} />
                <circle cx={422} cy={160} r={18} fill={ig.card.fill} />
              </g>
            </svg>
            <div style={{ position: "absolute", left: 0, top: mapH + 10 * s, width: w, height: 120 * s, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT, fontWeight: 900, fontSize: fitFont(place, w, 80 * s, 36 * s), color: ig.card.ink, opacity: Math.min(1, nameIn * 2), transform: `translateY(${((1 - nameIn) * 30 * s).toFixed(2)}px)` }}>
              {place}
            </div>
          </>
        );
      }}
    </InfographicFrame>
  );
};
