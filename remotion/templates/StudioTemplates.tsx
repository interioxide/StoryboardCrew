import React from "react";
import { Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { counterUp, drawOnArrow, easeBounce, easeInOut, easeOut, highlightSweep, popIn } from "../lib/easing";
import { DEFAULT_STYLE_BIBLE } from "../lib/styleBible";
import { showPlaceholderMap } from "../lib/geoMap";
import type { RenderPlan } from "../../src/render/types.js";
import { FONT, layoutOf } from "../theme";
import { INK, templateBoxes, TopHeadline, type TemplateProps } from "./common";

const OFF_WHITE = DEFAULT_STYLE_BIBLE.character.palette.off_white;
const ACCENT = DEFAULT_STYLE_BIBLE.character.palette.accent;
const MAIN = DEFAULT_STYLE_BIBLE.character.palette.main;
const HIGHLIGHT = DEFAULT_STYLE_BIBLE.captions.highlight_color;

type Spot = { top: number; left: number; width?: number };

/**
 * Where a studio template's panel sits: the 9:16 position as given, or in 16:9 the `panel` box under the
 * headline, `frac` of its width and centred.
 */
function spot(plan: RenderPlan, template: string, portrait: Spot, frac = 1): Spot & { height?: number } {
  const layout = layoutOf(plan);
  if (layout.orientation === "portrait") return portrait;
  const p = templateBoxes(template, layout).panel!;
  const width = Math.round(p.width * frac);
  return { top: p.top, left: p.left + Math.round((p.width - width) / 2), width, height: p.height };
}

/** Animated number counter component. */
export const NumberCounter: React.FC<{
  from?: number;
  to: number;
  suffix?: string;
  prefix?: string;
  durationFrames?: number;
}> = ({ from = 0, to, suffix = "", prefix = "", durationFrames = 24 }) => {
  const frame = useCurrentFrame();
  const val = counterUp(from, to, Math.min(1, frame / Math.max(1, durationFrames)));
  return (
    <span style={{ fontFamily: FONT, fontWeight: 900, fontSize: 108, color: HIGHLIGHT, WebkitTextStroke: `10px ${INK}`, paintOrder: "stroke fill" }}>
      {prefix}{val.toLocaleString("en-US")}{suffix}
    </span>
  );
};

/** Animated bar or icon-grid growth component. */
export const GrowthGrid: React.FC<{ count: number; total?: number; color?: string }> = ({
  count, total = 10, color = ACCENT,
}) => {
  const frame = useCurrentFrame();
  const lit = Math.min(total, counterUp(0, count, Math.min(1, frame / 26)));
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 86px)", gap: 18, justifyContent: "center" }}>
      {Array.from({ length: total }, (_, i) => {
        const active = i < lit;
        return (
          <div
            key={i}
            style={{
              width: 86,
              height: 86,
              borderRadius: 18,
              backgroundColor: active ? color : "rgba(247,244,236,0.22)",
              border: `6px solid ${INK}`,
              transform: active ? "scale(1)" : "scale(0.9)",
            }}
          />
        );
      })}
    </div>
  );
};

/** Public-domain image cutout with Ken Burns pan/zoom and torn paper-cutout border. */
export const PaperCutout: React.FC<{
  src: string;
  caption?: string;
  license: string;
  sourceUrl: string;
}> = ({ src, caption }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const p = durationInFrames <= 1 ? 0 : frame / (durationInFrames - 1);
  const scale = 1.0 + 0.12 * easeInOut(p);
  const panX = -14 + 28 * easeInOut(p);
  const isRemote = /^https?:\/\//i.test(src);

  return (
    <div
      style={{
        position: "relative",
        width: 780,
        height: 620,
        padding: 18,
        backgroundColor: OFF_WHITE,
        border: `7px solid ${INK}`,
        borderRadius: 12,
        boxShadow: `0 16px 0 ${INK}`,
        transform: "rotate(-1.5deg)",
        overflow: "hidden",
      }}
    >
      <div style={{ width: "100%", height: "100%", overflow: "hidden", borderRadius: 6, border: `4px solid ${INK}` }}>
        {!isRemote ? (
          <Img
            src={staticFile(src)}
            style={{ width: "100%", height: "100%", objectFit: "cover", transform: `translateX(${panX}px) scale(${scale})` }}
          />
        ) : (
          <div style={{ width: "100%", height: "100%", backgroundColor: "#D8CEBC" }} />
        )}
      </div>
      {caption && (
        <div
          style={{
            position: "absolute",
            bottom: 28,
            left: 32,
            right: 32,
            padding: "8px 18px",
            backgroundColor: INK,
            color: OFF_WHITE,
            fontFamily: FONT,
            fontWeight: 900,
            fontSize: 32,
            textAlign: "center",
            borderRadius: 10,
          }}
        >
          {caption}
        </div>
      )}
    </div>
  );
};

/** host_plus_map: Route draw-on (trim path), bouncing pin drop, region highlight glow, zoom. */
export const HostPlusMap: React.FC<TemplateProps> = ({ scene, plan }) => {
  const frame = useCurrentFrame();
  const at = scene.revealFrames[0] ?? 3;
  const place = String(scene.templateProps.place ?? "Location");
  const routeLabel = String(scene.templateProps.routeLabel ?? "");
  const p = Math.min(1, Math.max(0, (frame - at) / 28));
  const pinDrop = easeBounce(Math.min(1, Math.max(0, (frame - (at + 10)) / 16)));
  const zoom = 1 + 0.14 * easeInOut(p);
  const pathLen = 520;
  // 16:9: the 820×680 map keeps its shape and is fitted to the panel's height, centred.
  const panel = spot(plan, "host_plus_map", { top: 430, left: 90, width: 820 });
  const mapH = panel.height ? Math.min(680, panel.height - 20) : 680;
  const mapW = Math.round((820 * mapH) / 680);
  const box = panel.height ? { top: panel.top, left: panel.left + Math.round((panel.width! - mapW) / 2) } : panel;

  return (
    <>
      <TopHeadline text={place} at={at} plan={plan} max={82} lines={2} />
      {showPlaceholderMap(scene) && (
      <div style={{ position: "absolute", top: box.top, left: box.left, width: mapW, height: mapH, overflow: "hidden", borderRadius: 32, border: `7px solid ${INK}`, backgroundColor: "#1F5485", boxShadow: `0 12px 0 ${INK}` }}>
        <svg width={mapW} height={mapH} viewBox="0 0 820 680" style={{ transform: `scale(${zoom})`, transformOrigin: `${(540 * mapW) / 820}px ${(260 * mapH) / 680}px` }}>
          <path d="M60,480 L190,340 L370,300 L560,220 L740,290 L760,560 L120,580 Z" fill="#E8D8BC" stroke={INK} strokeWidth={7} strokeLinejoin="round" />
          {/* Highlighted region glow */}
          <circle cx={540} cy={270} r={95} fill={HIGHLIGHT} opacity={0.32 * easeOut(p)} />
          {/* Route draw-on trim path */}
          <path
            d="M170,450 Q340,360 540,270"
            fill="none"
            stroke={ACCENT}
            strokeWidth={12}
            strokeLinecap="round"
            strokeDasharray={pathLen}
            strokeDashoffset={drawOnArrow(pathLen, p)}
          />
          {/* Bouncing map pin */}
          <g transform={`translate(540, ${270 - (1 - pinDrop) * 180})`}>
            <path d="M0,0 C-26,-32 -36,-56 -36,-76 A36,36 0 1,1 36,-76 C36,-56 26,-32 0,0 Z" fill={ACCENT} stroke={INK} strokeWidth={6} />
            <circle cx={0} cy={-76} r={14} fill={OFF_WHITE} stroke={INK} strokeWidth={4} />
          </g>
        </svg>
        {routeLabel && (
          <div style={{ position: "absolute", bottom: 20, left: 24, padding: "8px 20px", borderRadius: 14, backgroundColor: INK, color: HIGHLIGHT, fontFamily: FONT, fontWeight: 900, fontSize: 32 }}>
            {routeLabel}
          </div>
        )}
      </div>
      )}
    </>
  );
};

/** host_plus_split: Side-by-side card comparison inside safe zones. */
export const HostPlusSplit: React.FC<TemplateProps> = ({ scene, plan }) => {
  const frame = useCurrentFrame();
  const at = scene.revealFrames[0] ?? 3;
  const left = String(scene.templateProps.left ?? "");
  const right = String(scene.templateProps.right ?? "");
  const pop = popIn(Math.min(1, Math.max(0, (frame - at) / 9)));

  return (
    <>
      <TopHeadline text={`${left} vs ${right}`} at={at} plan={plan} max={72} lines={2} />
      <div style={{ position: "absolute", ...spot(plan, "host_plus_split", { top: 470, left: 70, width: 860 }), height: undefined, display: "flex", gap: 26, transform: `scale(${pop.scale})`, opacity: pop.opacity }}>
        <div style={{ flex: 1, padding: 30, borderRadius: 28, backgroundColor: MAIN, color: OFF_WHITE, border: `7px solid ${INK}`, boxShadow: `0 10px 0 ${INK}`, fontFamily: FONT, fontWeight: 900, fontSize: 44, textAlign: "center" }}>{left}</div>
        <div style={{ flex: 1, padding: 30, borderRadius: 28, backgroundColor: ACCENT, color: OFF_WHITE, border: `7px solid ${INK}`, boxShadow: `0 10px 0 ${INK}`, fontFamily: FONT, fontWeight: 900, fontSize: 44, textAlign: "center" }}>{right}</div>
      </div>
    </>
  );
};

/** host_plus_document: Unified compact primary source document card in top third (never overlaps headline or character face). */
export const HostPlusDocument: React.FC<TemplateProps> = ({ scene, plan }) => {
  const frame = useCurrentFrame();
  const at = scene.revealFrames[0] ?? 3;
  const heading = String(scene.templateProps.heading ?? "Primary Source");
  const excerpt = String(scene.templateProps.excerpt ?? "");
  const sweep = highlightSweep(Math.min(1, Math.max(0, (frame - (at + 6)) / 18)));
  const pop = popIn(Math.min(1, Math.max(0, (frame - at) / 8)));

  return (
    <div
      style={{
        position: "absolute",
        ...spot(plan, "host_plus_document", { top: 175, left: 75, width: 840 }, 2 / 3),
        height: undefined,
        boxSizing: "border-box",
        padding: "20px 28px 24px",
        borderRadius: 22,
        backgroundColor: OFF_WHITE,
        border: `6px solid ${INK}`,
        boxShadow: `0 10px 0 ${INK}`,
        transform: `rotate(-0.6deg) scale(${pop.scale})`,
        opacity: pop.opacity,
      }}
    >
      <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 32, color: ACCENT, letterSpacing: "0.01em", marginBottom: 10, lineHeight: 1.15 }}>
        {heading}
      </div>
      <div style={{ position: "relative", display: "inline-block", fontFamily: FONT, fontWeight: 900, fontSize: 38, color: INK, lineHeight: 1.22 }}>
        <span style={{ position: "absolute", inset: "3px -6px", width: `${Math.round(sweep * 100)}%`, backgroundColor: HIGHLIGHT, zIndex: 0, borderRadius: 8 }} />
        <span style={{ position: "relative", zIndex: 1 }}>{excerpt}</span>
      </div>
    </div>
  );
};

/** host_plus_timeline: Vertical stepped timeline within safe zones. */
export const HostPlusTimeline: React.FC<TemplateProps> = ({ scene, plan }) => {
  const frame = useCurrentFrame();
  const events = (Array.isArray(scene.templateProps.events) ? scene.templateProps.events : []) as { date: string; label: string }[];
  return (
    <>
      <TopHeadline text={events.map(e => e.date).join(" → ")} at={scene.revealFrames[0] ?? 3} plan={plan} max={74} lines={1} />
      <div style={{ position: "absolute", ...spot(plan, "host_plus_timeline", { top: 440, left: 90, width: 820 }, 2 / 3), height: undefined, display: "flex", flexDirection: "column", gap: 22 }}>
        {events.map((ev, i) => {
          const at = scene.revealFrames[i] ?? (scene.revealFrames[0] ?? 3) + i * 8;
          const pop = popIn(Math.min(1, Math.max(0, (frame - at) / 9)));
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 22, padding: "20px 28px", borderRadius: 22, backgroundColor: OFF_WHITE, border: `6px solid ${INK}`, boxShadow: `0 8px 0 ${INK}`, transform: `scale(${pop.scale})`, opacity: pop.opacity }}>
              <span style={{ padding: "8px 18px", borderRadius: 12, backgroundColor: ACCENT, color: OFF_WHITE, fontFamily: FONT, fontWeight: 900, fontSize: 34 }}>{ev.date}</span>
              <span style={{ fontFamily: FONT, fontWeight: 800, fontSize: 36, color: INK }}>{ev.label}</span>
            </div>
          );
        })}
      </div>
    </>
  );
};

/** Where the PaperCutout sits: 9:16 as before; 16:9 centred in the panel and shrunk to its height (the cutout is 830×670 with padding and border). */
function cutawaySpot(plan: RenderPlan): React.CSSProperties {
  const p = spot(plan, "full_cutaway", { top: 450, left: 100 });
  if (!p.height) return p;
  const scale = Math.min(1, p.height / 670);
  return { top: p.top, left: p.left + Math.round((p.width! - 830 * scale) / 2), transform: `scale(${scale})`, transformOrigin: "top left" };
}

/** full_cutaway: Full-frame cutaway diagram or public-domain PaperCutout with label. */
export const FullCutaway: React.FC<TemplateProps> = ({ scene, plan }) => {
  const at = scene.revealFrames[0] ?? 3;
  const label = String(scene.templateProps.label ?? "");
  const src = typeof scene.templateProps.src === "string" ? scene.templateProps.src : "";
  const license = typeof scene.templateProps.license === "string" ? scene.templateProps.license : "";
  const sourceUrl = typeof scene.templateProps.source_url === "string" ? scene.templateProps.source_url : "";
  return (
    <>
      {label && <TopHeadline text={label} at={at} plan={plan} max={80} lines={2} />}
      {src && (
        <div style={{ position: "absolute", ...cutawaySpot(plan) }}>
          <PaperCutout src={src} caption={label} license={license} sourceUrl={sourceUrl} />
        </div>
      )}
    </>
  );
};

/** size_comparison: Side-by-side scale comparison with animated NumberCounter + GrowthGrid. */
export const SizeComparison: React.FC<TemplateProps> = ({ scene, plan }) => {
  const at = scene.revealFrames[0] ?? 3;
  const label = String(scene.templateProps.label ?? "Scale");
  const count = Number(scene.templateProps.count ?? 8);
  const total = Number(scene.templateProps.total ?? 10);
  const value = Number(scene.templateProps.value ?? count);
  const suffix = typeof scene.templateProps.suffix === "string" ? scene.templateProps.suffix : "";
  return (
    <>
      <TopHeadline text={label} at={at} plan={plan} max={78} lines={2} />
      <div style={{ position: "absolute", ...spot(plan, "size_comparison", { top: 450, left: 70, width: 860 }), display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 36 }}>
        <NumberCounter to={value} suffix={suffix} />
        <GrowthGrid count={count} total={total} />
      </div>
    </>
  );
};

/** myth_vs_fact: High-contrast MYTH crossed out vs FACT stamp. */
export const MythVsFact: React.FC<TemplateProps> = ({ scene, plan }) => {
  const frame = useCurrentFrame();
  const at = scene.revealFrames[0] ?? 3;
  const myth = String(scene.templateProps.myth ?? "");
  const fact = String(scene.templateProps.fact ?? "");
  const factPop = popIn(Math.min(1, Math.max(0, (frame - (at + 10)) / 9)));

  return (
    <>
      <TopHeadline text="MYTH vs FACT" at={at} plan={plan} max={76} lines={1} />
      <div style={{ position: "absolute", ...spot(plan, "myth_vs_fact", { top: 450, left: 80, width: 840 }, 2 / 3), height: undefined, display: "flex", flexDirection: "column", gap: 28 }}>
        <div style={{ padding: "28px 32px", borderRadius: 24, backgroundColor: "#E63946", color: OFF_WHITE, border: `7px solid ${INK}`, boxShadow: `0 10px 0 ${INK}`, fontFamily: FONT, fontWeight: 900, fontSize: 40 }}>
          MYTH: <span style={{ textDecoration: "line-through", opacity: 0.9 }}>{myth}</span>
        </div>
        <div style={{ padding: "28px 32px", borderRadius: 24, backgroundColor: MAIN, color: OFF_WHITE, border: `7px solid ${INK}`, boxShadow: `0 10px 0 ${INK}`, fontFamily: FONT, fontWeight: 900, fontSize: 42, transform: `scale(${factPop.scale})`, opacity: factPop.opacity }}>
          FACT: {fact}
        </div>
      </div>
    </>
  );
};
