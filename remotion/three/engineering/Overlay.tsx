/**
 * Everything written or drawn over the machine: notes, legend, labels, dimensions and arrows. It is part of the
 * scene picture, so it shows in every overlay mode.
 */
import React from "react";
import type { StyleBible } from "../../../src/config/styleBibleTypes";
import { layoutLabels, type Box } from "../../lib/engineering/labelLayout";
import type { Rock } from "../../lib/model/terrain";
import { patternPoints } from "./TerrainMarks";

export type Zones = { top: number; bottom: number; left: number; right: number };
export type Pixel = [number, number];

/** A box of text tied to a point on the machine. `rest` places the box; `anchor` is where the part is now. */
export type Tag = { id: string; text: string; rest: Pixel; anchor: Pixel; from: number; to: number; keep?: Box | undefined };
export type Stroke = { id: string; points: Pixel[]; color: string; width: number; head?: boolean; ticks?: boolean };

export type Legend = { stops: readonly string[]; low: string; high: string };

const FONT = "Poppins, Inter, sans-serif";

export const Overlay: React.FC<{
  width: number;
  height: number;
  look: StyleBible["engineering"];
  zones: Zones;
  notes: string[];
  legend?: Legend | undefined;
  rocks?: { rock: Rock; name: string }[] | undefined;
  tags: Tag[];
  strokes: Stroke[];
  /** Drawn lines that label boxes must not cover. */
  avoid: Box[];
  /** The machine's outline on screen: labels keep off it when they can. */
  machine: Box;
  /** Scene fraction now. */
  now: number;
  /** Scene fraction a label takes to fade in. */
  fade: number;
  /** True on dark workshop stages so leader lines and legend text stay crisp and high-contrast. */
  darkStage?: boolean;
}> = ({ width, height, look, zones, notes, legend, rocks = [], tags, strokes, avoid, machine, now, fade, darkStage = false }) => {
  const lineInk = darkStage ? "#E2EAF4" : look.label_ink;
  const portrait = height > width;
  const size = Math.round(height * (portrait ? 0.019 : 0.03));
  const row = Math.round(size * 1.7);
  const textWidth = (s: string) => Math.ceil(s.length * size * 0.62 + size * 1.2);

  const legendBox: Box | undefined = legend && {
    x: zones.left, y: zones.top, w: Math.round(width * (portrait ? 0.42 : 0.22)), h: row * 2,
  };
  // The rock key sits along the bottom, two to a row, so it holds still while notes come and go above.
  const keyWidth = Math.max(0, ...rocks.map(r => textWidth(r.name))) + row * 1.6;
  const keyTop = zones.bottom - Math.ceil(rocks.length / 2) * (row + 8);
  const keyBoxes = rocks.map((_, i): Box => ({ x: zones.left + (i % 2) * (keyWidth + 8), y: keyTop + Math.floor(i / 2) * (row + 8), w: keyWidth, h: row }));
  // The channel watermark sits top right.
  const watermark: Box = { x: width * 0.66, y: 0, w: width * 0.34, h: zones.top + height * (portrait ? 0.045 : 0.09) };
  const area: Box = { x: zones.left, y: zones.top, w: width - zones.left - zones.right, h: zones.bottom - zones.top };
  const boxes = layoutLabels(
    tags.map(t => ({ anchor: t.rest, w: textWidth(t.text), h: row, from: t.from, to: t.to, keep: t.keep })),
    area,
    [...keyBoxes, ...(legendBox ? [legendBox] : []), watermark, ...avoid],
    machine,
  );
  const shown = tags.map((t, i) => ({ ...t, box: boxes[i]!, alpha: now < t.from || now >= t.to ? 0 : Math.min(1, (now - t.from) / fade) }));

  const pill = (box: Box, text: string, key: string, alpha = 1, wrap = false) => (
    <div
      key={key}
      style={{
        position: "absolute", left: box.x, top: box.y, width: box.w, height: box.h, opacity: alpha, boxSizing: "border-box",
        display: "flex", alignItems: "center", justifyContent: "center",
        whiteSpace: wrap ? "normal" : "nowrap", textAlign: "center", lineHeight: 1.15, padding: wrap ? "0 10px" : undefined,
        font: `600 ${size}px ${FONT}`, color: look.label_ink, background: look.label_fill,
        border: `2px solid ${look.label_ink}`, borderRadius: row * 0.3,
      }}
    >
      {text}
    </div>
  );

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        {strokes.map(s => {
          const d = s.points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
          const end = s.points.at(-1)!;
          const before = s.points.at(-2)!;
          const turn = (Math.atan2(end[1] - before[1], end[0] - before[0]) * 180) / Math.PI;
          const tick = (at: Pixel, to: Pixel, key: string) => {
            const n = Math.hypot(to[0] - at[0], to[1] - at[1]) || 1;
            const [dx, dy] = [(-(to[1] - at[1]) / n) * s.width * 3, ((to[0] - at[0]) / n) * s.width * 3];
            return <line key={key} x1={at[0] - dx} y1={at[1] - dy} x2={at[0] + dx} y2={at[1] + dy} stroke={s.color} strokeWidth={s.width} />;
          };
          return (
            <g key={s.id}>
              <path d={d} fill="none" stroke={look.label_fill} strokeWidth={s.width * 2.4} strokeLinejoin="round" strokeLinecap="round" />
              <path d={d} fill="none" stroke={s.color} strokeWidth={s.width} strokeLinejoin="round" strokeLinecap="round" />
              {s.ticks && [tick(s.points[0]!, s.points[1]!, "a"), tick(end, before, "b")]}
              {s.head && (
                <path
                  d={`M0 0 L${-s.width * 3.2} ${-s.width * 1.9} L${-s.width * 3.2} ${s.width * 1.9} Z`}
                  transform={`translate(${end[0]} ${end[1]}) rotate(${turn})`}
                  fill={s.color}
                />
              )}
            </g>
          );
        })}
        {shown.filter(t => t.alpha > 0).map(t => {
          const from: Pixel = [
            Math.min(t.box.x + t.box.w, Math.max(t.box.x, t.anchor[0])),
            Math.min(t.box.y + t.box.h, Math.max(t.box.y, t.anchor[1])),
          ];
          return (
            <g key={t.id} opacity={t.alpha}>
              <line x1={from[0]} y1={from[1]} x2={t.anchor[0]} y2={t.anchor[1]} stroke={lineInk} strokeWidth={3} />
              <circle cx={t.anchor[0]} cy={t.anchor[1]} r={size * 0.2} fill={look.label_fill} stroke={lineInk} strokeWidth={3} />
            </g>
          );
        })}
      </svg>
      {rocks.map((r, i) => {
        const box = keyBoxes[i]!;
        const [w, h] = [row * 1.4, row - 4];
        // The pattern is drawn with y up on the block; a picture has y down.
        const lines = patternPoints([[0, 0], [w, 0], [w, h], [0, h]], r.rock, h / 2);
        return (
          <div
            key={r.rock}
            style={{
              position: "absolute", left: box.x, top: box.y, width: box.w, height: box.h, boxSizing: "border-box",
              display: "flex", alignItems: "center", gap: size * 0.4, whiteSpace: "nowrap", overflow: "hidden",
              font: `600 ${size}px ${FONT}`, color: look.label_ink, background: look.label_fill,
              border: `2px solid ${look.label_ink}`, borderRadius: row * 0.3,
            }}
          >
            <svg width={w} height={h} style={{ background: look[`rock_${r.rock}`], flexShrink: 0 }}>
              {lines.map((a, k) => k % 2 === 0 && (
                <line key={k} x1={a[0]} y1={h - a[1]} x2={lines[k + 1]![0]} y2={h - lines[k + 1]![1]} stroke={look.rock_pattern} strokeWidth={2} />
              ))}
            </svg>
            {r.name}
          </div>
        );
      })}
      {legend && legendBox && (
        <div style={{ position: "absolute", left: legendBox.x, top: legendBox.y, width: legendBox.w }}>
          <div style={{ height: row * 0.6, border: `2px solid ${lineInk}`, background: `linear-gradient(to right, ${legend.stops.join(",")})` }} />
          <div style={{ display: "flex", justifyContent: "space-between", font: `600 ${Math.round(size * 0.85)}px ${FONT}`, color: darkStage ? look.label_fill : look.label_ink, textShadow: darkStage ? "0 2px 6px rgba(0,0,0,0.85)" : undefined }}>
            <span>{legend.low}</span>
            <span>{legend.high}</span>
          </div>
        </div>
      )}
      {shown.filter(t => t.alpha > 0).map(t => pill(t.box, t.text, t.id, t.alpha))}
    </div>
  );
};
