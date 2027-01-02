import type React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { scheduleWhiteboardStrokes, strokeProgressAt } from "../lib/whiteboardSchedule";
import type { TemplateProps } from "./common";

type WhiteboardProps = {
  title?: string;
  items?: string[];
};

const BG = "#FEFEFC";
const INK = "#161616";
const ACCENT = "#B82924";

/**
 * Single-pen stroke-by-stroke whiteboard diagram reveal template.
 * Draws the title underline, node boxes, connecting arrows, and labels sequentially with SVG stroke-dashoffset.
 */
export const WhiteboardSketch: React.FC<TemplateProps> = ({ scene, plan }) => {
  const frame = useCurrentFrame();
  const props = scene.templateProps as WhiteboardProps;
  const fallbackTexts = (scene.onScreen ?? []).map(o => o.text);
  const title = props.title ?? fallbackTexts[0] ?? "";
  const items: string[] = (props.items && props.items.length > 0 ? props.items : fallbackTexts.slice(1)).slice(0, 5);
  const { width, height } = plan;
  const isWide = width > height;

  // Build ordered single-pen stroke queue: title rule, then each item box + connector arrow
  const queue = [
    ...(title ? [{ id: "title-rule", weight: 0.7 }] : []),
    ...items.flatMap((_, i) => [
      { id: `box-${i}`, weight: 1.2 },
      ...(i < items.length - 1 ? [{ id: `arrow-${i}`, weight: 0.6 }] : []),
    ]),
  ];
  const schedule = scheduleWhiteboardStrokes(queue, scene.durationFrames, 4, 12);
  const prog = (id: string) => {
    const s = schedule.find(st => st.id === id);
    return s ? strokeProgressAt(s, frame) : 1;
  };

  const marginX = isWide ? 140 : 84;
  const boxW = width - marginX * 2;
  const startY = isWide ? 185 : 320;
  const stepY = isWide ? 102 : 175;
  const boxH = isWide ? 72 : 112;
  const perim = (boxW + boxH) * 2;

  return (
    <AbsoluteFill style={{ backgroundColor: BG }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {title && (() => {
          const p = prog("title-rule");
          const ruleW = Math.min(boxW * 0.7, 560);
          const x0 = (width - ruleW) / 2;
          const ty = isWide ? 115 : 210;
          return (
            <g>
              <text
                x={width / 2}
                y={ty}
                textAnchor="middle"
                fill={INK}
                fontSize={isWide ? 48 : 54}
                fontWeight={800}
                fontFamily="sans-serif"
                opacity={Math.min(1, p * 2.5)}
              >
                {title}
              </text>
              <line
                x1={x0}
                y1={ty + 18}
                x2={x0 + ruleW}
                y2={ty + 18}
                stroke={ACCENT}
                strokeWidth={5}
                strokeLinecap="round"
                strokeDasharray={ruleW}
                strokeDashoffset={ruleW * (1 - p)}
              />
            </g>
          );
        })()}

        {items.map((label, i) => {
          const bp = prog(`box-${i}`);
          const y = startY + i * stepY;
          const ap = i < items.length - 1 ? prog(`arrow-${i}`) : 0;
          const arrowLen = Math.max(16, stepY - boxH - 12);
          return (
            <g key={i}>
              <rect
                x={marginX}
                y={y}
                width={boxW}
                height={boxH}
                rx={14}
                fill="none"
                stroke={INK}
                strokeWidth={4}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={perim}
                strokeDashoffset={perim * (1 - bp)}
              />
              <text
                x={marginX + 34}
                y={y + boxH / 2 + 10}
                fill={INK}
                fontSize={isWide ? 30 : 36}
                fontWeight={700}
                fontFamily="sans-serif"
                opacity={bp > 0.35 ? Math.min(1, (bp - 0.35) / 0.45) : 0}
              >
                {`${i + 1}. ${label}`}
              </text>
              {i < items.length - 1 && (
                <g>
                  <line
                    x1={width / 2}
                    y1={y + boxH + 4}
                    x2={width / 2}
                    y2={y + boxH + 4 + arrowLen}
                    stroke={ACCENT}
                    strokeWidth={4}
                    strokeLinecap="round"
                    strokeDasharray={arrowLen}
                    strokeDashoffset={arrowLen * (1 - ap)}
                  />
                  {ap > 0.85 && (
                    <path
                      d={`M ${width / 2 - 10} ${y + boxH + arrowLen - 6} L ${width / 2} ${y + boxH + 4 + arrowLen} L ${width / 2 + 10} ${y + boxH + arrowLen - 6}`}
                      fill="none"
                      stroke={ACCENT}
                      strokeWidth={4}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
