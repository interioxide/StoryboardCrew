import React from "react";
import { Content, FitText, hasVisual, INK, Pop, type TemplateProps } from "./common";
import { LAYOUT } from "../theme";

export const Timeline: React.FC<TemplateProps> = ({ scene, plan }) => {
  const events = (Array.isArray(scene.templateProps.events) ? scene.templateProps.events : []) as { date?: unknown; label?: unknown }[];
  const slot = 920 / Math.max(1, events.length);

  if (hasVisual(scene)) {
    return (
      <div style={{ position: "absolute", top: LAYOUT.headline.top, left: 60, width: 960, height: 260 }}>
        <div style={{ position: "absolute", top: 108, left: 0, right: 0, height: 10, borderRadius: 5, backgroundColor: INK }} />
        {events.map((e, i) => {
          const itemSlot = 960 / Math.max(1, events.length);
          return (
            <Pop key={i} at={scene.revealFrames[i] ?? scene.revealFrames[0]!}
              style={{ position: "absolute", left: i * itemSlot, width: itemSlot, top: 0, height: 260, display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div style={{ height: 82, display: "flex", alignItems: "flex-end" }}>
                <FitText text={String(e.date ?? "")} width={itemSlot - 16} max={52} min={26} lines={1} color={plan.style.textColor}
                  style={{ WebkitTextStroke: `8px ${plan.style.textOutline}`, paintOrder: "stroke fill" }} />
              </div>
              <div style={{ marginTop: 9, width: 34, height: 34, borderRadius: "50%", backgroundColor: "#fff", border: `7px solid ${INK}`, boxSizing: "border-box" }} />
              <div style={{ marginTop: 10, boxSizing: "border-box", maxWidth: itemSlot - 10, backgroundColor: "rgba(255,255,255,0.92)", padding: "5px 10px", borderRadius: 14, border: `4px solid ${INK}` }}>
                <FitText text={String(e.label ?? "")} width={itemSlot - 38} max={28} min={18} lines={2} weight={800} />
              </div>
            </Pop>
          );
        })}
      </div>
    );
  }

  return (
    <Content>
      <div style={{ position: "relative", width: 920, height: 520 }}>
        <div style={{ position: "absolute", top: 250, left: 0, right: 0, height: 14, borderRadius: 7, backgroundColor: INK }} />
        {events.map((e, i) => (
          <Pop key={i} at={scene.revealFrames[i] ?? scene.revealFrames[0]!}
            style={{ position: "absolute", left: i * slot, width: slot, top: 0, height: 520, display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div style={{ height: 200, display: "flex", alignItems: "flex-end" }}>
              <FitText text={String(e.date ?? "")} width={slot - 16} max={84} min={34} lines={1} color={plan.style.textColor}
                style={{ WebkitTextStroke: `10px ${plan.style.textOutline}`, paintOrder: "stroke fill" }} />
            </div>
            <div style={{ marginTop: 26, width: 52, height: 52, borderRadius: "50%", backgroundColor: "#fff", border: `10px solid ${INK}` }} />
            <div style={{ marginTop: 24 }}>
              <FitText text={String(e.label ?? "")} width={slot - 16} max={52} min={28} lines={3} weight={800} />
            </div>
          </Pop>
        ))}
      </div>
    </Content>
  );
};
