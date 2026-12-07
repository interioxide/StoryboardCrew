import React from "react";
import type { InsertPlan } from "../../src/render/types.js";
import { CAPTION_FONT, FONT } from "../theme";
import { clockAngles, type InsertEnvelope } from "../lib/inserts";

export type InsertPalette = { line: string; paper: string; accent: string; main: string };

type Props = {
  ins: InsertPlan;
  env: InsertEnvelope;
  width: number;
  height: number;
  /** Bottom of the area the object may use (top of the caption band), in px. */
  maxBottom: number;
  palette: InsertPalette;
};

/**
 * Full-frame "show the word" insert: an ink-outlined illustrated object that slams in with a slight 3D tilt,
 * pushes in slowly while held, and sits above the caption band. The scene behind it is blurred by SceneView.
 */
export const InsertShot: React.FC<Props> = ({ ins, env, width, height, maxBottom, palette }) => {
  const portrait = height >= width;
  const objW = Math.round(width * (portrait ? 0.74 : 0.42));
  const objH = Math.round(Math.min(maxBottom - height * 0.1, objW * (ins.kind === "phone" ? 1.9 : ins.kind === "clock" || ins.kind === "counter" ? 1.0 : 1.25)));
  const centerY = Math.max(height * 0.08 + objH / 2, Math.min(maxBottom - objH / 2 - 12, height * (portrait ? 0.4 : 0.47)));
  // Held inserts keep moving (never-still frame): a 12 % push plus a slow sideways drift and turn.
  const push = 1 + env.hold * 0.12;
  const driftX = (env.hold - 0.5) * width * 0.03;
  const landScale = 0.86 + env.amount * 0.14;
  const tiltX = (1 - env.amount) * 18 + 4;
  const tiltY = -6 + env.hold * 9;
  const ink = palette.line;
  const accent = ins.accent ?? palette.accent;
  const stroke = Math.max(4, Math.round(width / 180));
  const box: React.CSSProperties = {
    position: "absolute",
    left: (width - objW) / 2,
    top: centerY - objH / 2,
    width: objW,
    height: objH,
    transform: `translateX(${driftX.toFixed(2)}px) perspective(${width * 2}px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) scale(${(landScale * push).toFixed(4)})`,
    transformOrigin: "50% 60%",
    opacity: env.amount,
    filter: `drop-shadow(0 ${Math.round(width / 60)}px ${Math.round(width / 40)}px rgba(0,0,0,0.45))`,
  };
  const titleSize = Math.round(objW / (ins.kind === "sign" ? 7 : 11));
  const lineSize = Math.round(objW / 17);
  const innerW = objW * 0.86;
  const fitOneLine = (maxSize: number, availPx: number, units: number) =>
    Math.max(14, Math.round(Math.min(maxSize, availPx / Math.max(1, units))));
  const docTitleSize = fitOneLine(objW / 13.5, innerW, ins.title.length * 0.78);
  const maxDocRowUnits = ins.lines.reduce((max, l) => {
    const [text, status] = l.split("|").map(x => x.trim());
    const units = text.length * 0.66 + (status ? status.length * 0.78 + 2.6 : 0);
    return Math.max(max, units);
  }, 1);
  const docLineSize = fitOneLine(objW / 21, innerW, maxDocRowUnits);

  const body = (() => {
    switch (ins.kind) {
      case "phone":
        return (
          <div style={{ width: "100%", height: "100%", background: ink, borderRadius: objW * 0.12, padding: objW * 0.035, boxSizing: "border-box" }}>
            <div style={{ width: "100%", height: "100%", background: palette.paper, borderRadius: objW * 0.09, overflow: "hidden", display: "flex", flexDirection: "column" }}>
              <div style={{ background: accent, color: palette.paper, fontFamily: CAPTION_FONT, fontWeight: 900, fontSize: titleSize, padding: `${objW * 0.06}px ${objW * 0.06}px ${objW * 0.04}px`, textAlign: "center" }}>{ins.title}</div>
              <div style={{ flex: 1, padding: objW * 0.05, display: "flex", flexDirection: "column", gap: objW * 0.035 }}>
                {ins.lines.map((l, i) => (
                  <div key={i} style={{
                    alignSelf: i % 2 ? "flex-end" : "flex-start", maxWidth: "82%", background: i % 2 ? accent : "#E6E2D8",
                    color: i % 2 ? palette.paper : ink, borderRadius: objW * 0.05, padding: `${objW * 0.025}px ${objW * 0.045}px`,
                    fontFamily: FONT, fontWeight: 800, fontSize: lineSize, border: `${stroke * 0.6}px solid ${ink}`,
                  }}>{l}</div>
                ))}
              </div>
            </div>
          </div>
        );
      case "sign":
        return (
          <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div style={{ width: "100%", flex: 1, background: accent, border: `${stroke * 1.4}px solid ${ink}`, borderRadius: objW * 0.04, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: objW * 0.06, boxSizing: "border-box", boxShadow: `inset 0 0 0 ${stroke}px ${palette.paper}` }}>
              <div style={{ color: palette.paper, fontFamily: CAPTION_FONT, fontWeight: 900, fontSize: titleSize, textAlign: "center", lineHeight: 1.05, WebkitTextStroke: `${stroke * 0.5}px ${ink}` }}>{ins.title}</div>
              {ins.lines.map((l, i) => <div key={i} style={{ color: palette.paper, fontFamily: FONT, fontWeight: 900, fontSize: lineSize * 1.2, marginTop: objW * 0.02, textAlign: "center" }}>{l}</div>)}
            </div>
            <div style={{ display: "flex", gap: objW * 0.5 }}>
              {[0, 1].map(k => <div key={k} style={{ width: objW * 0.05, height: objH * 0.22, background: "#6B5544", border: `${stroke * 0.8}px solid ${ink}` }} />)}
            </div>
          </div>
        );
      case "clock": {
        const a = clockAngles(ins.title) ?? { hour: 90, minute: 0 };
        const r = objW / 2;
        return (
          <svg viewBox={`0 0 ${objW} ${objH}`} width={objW} height={objH}>
            <circle cx={r} cy={r} r={r - stroke * 2} fill={palette.paper} stroke={accent} strokeWidth={stroke * 3} />
            <circle cx={r} cy={r} r={r - stroke * 2} fill="none" stroke={ink} strokeWidth={stroke} />
            {Array.from({ length: 12 }, (_, i) => {
              const ang = (i * 30 * Math.PI) / 180;
              return <line key={i} x1={r + Math.sin(ang) * r * 0.78} y1={r - Math.cos(ang) * r * 0.78} x2={r + Math.sin(ang) * r * 0.88} y2={r - Math.cos(ang) * r * 0.88} stroke={ink} strokeWidth={stroke * (i % 3 === 0 ? 1.6 : 0.8)} strokeLinecap="round" />;
            })}
            <line x1={r} y1={r} x2={r + Math.sin((a.hour * Math.PI) / 180) * r * 0.45} y2={r - Math.cos((a.hour * Math.PI) / 180) * r * 0.45} stroke={ink} strokeWidth={stroke * 2.2} strokeLinecap="round" />
            <line x1={r} y1={r} x2={r + Math.sin((a.minute * Math.PI) / 180) * r * 0.7} y2={r - Math.cos((a.minute * Math.PI) / 180) * r * 0.7} stroke={ink} strokeWidth={stroke * 1.4} strokeLinecap="round" />
            <circle cx={r} cy={r} r={stroke * 2} fill={accent} stroke={ink} strokeWidth={stroke * 0.6} />
          </svg>
        );
      }
      case "counter": {
        const counterLineMax = ins.lines.reduce((m, l) => Math.max(m, l.length * 0.66), 1);
        const counterLineSize = fitOneLine(objW / 20, objW * 0.88, counterLineMax);
        return (
          <div style={{ width: "100%", height: "100%", background: ink, borderRadius: objW * 0.06, border: `${stroke}px solid ${accent}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: objW * 0.05, boxSizing: "border-box" }}>
            <div style={{ color: accent, fontFamily: CAPTION_FONT, fontWeight: 900, fontSize: Math.round(Math.min(objW / 5, (objW * 0.8) / Math.max(1, ins.title.length * 0.66))), letterSpacing: objW * 0.005, textShadow: `0 0 ${objW * 0.03}px ${accent}`, whiteSpace: "nowrap" }}>{ins.title}</div>
            {ins.lines.map((l, i) => <div key={i} style={{ color: palette.paper, fontFamily: FONT, fontWeight: 800, fontSize: counterLineSize, marginTop: objW * 0.02, textAlign: "center", whiteSpace: "nowrap" }}>{l}</div>)}
          </div>
        );
      }
      case "photo":
        return (
          <div style={{ width: "100%", height: "100%", background: palette.paper, border: `${stroke}px solid ${ink}`, padding: objW * 0.05, paddingBottom: objW * 0.2, boxSizing: "border-box", transform: "rotate(-3deg)", position: "relative" }}>
            <div style={{ width: "100%", height: "100%", border: `${stroke * 0.6}px solid ${ink}`, background: `linear-gradient(180deg, ${palette.main} 0%, ${accent} 140%)` }} />
            <div style={{ position: "absolute", left: objW * 0.04, right: objW * 0.04, bottom: objW * 0.05, textAlign: "center", fontFamily: FONT, fontWeight: 900, fontSize: fitOneLine(lineSize * 1.2, objW * 0.88, ins.title.length * 0.68), color: ink, whiteSpace: "nowrap" }}>{ins.title}</div>
          </div>
        );
      case "ledger":
      case "document":
      default:
        return (
          <div style={{ width: "100%", height: "100%", background: palette.paper, border: `${stroke}px solid ${ink}`, borderRadius: objW * 0.015, padding: objW * 0.07, boxSizing: "border-box", position: "relative", overflow: "hidden" }}>
            <div style={{ fontFamily: CAPTION_FONT, fontWeight: 900, fontSize: docTitleSize, color: ink, borderBottom: `${stroke}px solid ${ink}`, paddingBottom: objW * 0.02, marginBottom: objW * 0.04, whiteSpace: "nowrap" }}>{ins.title}</div>
            {ins.lines.map((l, i) => {
              const [text, status] = l.split("|").map(x => x.trim());
              return (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: objW * 0.025, fontFamily: FONT, fontWeight: 800, fontSize: docLineSize, color: ink, padding: `${objW * 0.022}px 0`, borderBottom: ins.kind === "ledger" ? `${stroke * 0.4}px dashed ${ink}` : undefined }}>
                  <span style={{ whiteSpace: "nowrap" }}>{text}</span>
                  {status && <span style={{ color: palette.paper, background: accent, border: `${stroke * 0.5}px solid ${ink}`, padding: `0 ${objW * 0.02}px`, fontFamily: CAPTION_FONT, fontWeight: 900, transform: "rotate(-4deg)", whiteSpace: "nowrap", flexShrink: 0 }}>{status}</span>}
                </div>
              );
            })}
            {ins.kind === "document" && ins.lines.length < 5 && Array.from({ length: 5 - ins.lines.length }, (_, i) => (
              <div key={`f${i}`} style={{ height: docLineSize * 0.4, background: "#CFC8B8", margin: `${docLineSize * 0.55}px 0`, width: `${88 - i * 9}%`, borderRadius: docLineSize * 0.2 }} />
            ))}
          </div>
        );
    }
  })();

  return <div style={box}>{body}</div>;
};
