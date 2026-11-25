import React from "react";
import { Content, FitText, INK, Pop, type TemplateProps } from "./common";

export const Timeline: React.FC<TemplateProps> = ({ scene, plan }) => {
  const events = (Array.isArray(scene.templateProps.events) ? scene.templateProps.events : []) as { date?: unknown; label?: unknown }[];
  const slot = 920 / Math.max(1, events.length);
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
