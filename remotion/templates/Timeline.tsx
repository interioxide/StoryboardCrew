import React from "react";
import type { Region } from "../../src/render/types.js";
import { abs, Content, FitText, frameOf, hasVisual, INK, Pop, type TemplateProps } from "./common";

type Event = { date?: unknown; label?: unknown };

/** 16:9: events on one horizontal line across the box, labels alternating above (even) and below (odd) the line. */
const WideTimeline: React.FC<TemplateProps & { events: Event[]; box: Region; slots: Region[]; visual: boolean; s: number }> = ({
  scene, plan, events, box, slots, visual, s,
}) => {
  const line = (visual ? 10 : 14) * s, dot = (visual ? 34 : 52) * s, gap = (visual ? 10 : 24) * s;
  const mid = box.height / 2;
  const half = mid - dot / 2 - gap;
  return (
    <div style={abs(box)}>
      <div style={{ position: "absolute", top: mid - line / 2, left: 0, right: 0, height: line, borderRadius: line / 2, backgroundColor: INK }} />
      {events.map((e, i) => {
        const r = slots[i]!;
        const above = i % 2 === 0;
        const date = (
          <FitText text={String(e.date ?? "")} width={r.width - 16} max={(visual ? 64 : 84) * s} min={(visual ? 26 : 34) * s} lines={1} color={plan.style.textColor}
            style={{ WebkitTextStroke: `${(visual ? 8 : 10) * s}px ${plan.style.textOutline}`, paintOrder: "stroke fill" }} />
        );
        const label = visual ? (
          <div style={{ boxSizing: "border-box", maxWidth: r.width - 10, backgroundColor: "rgba(255,255,255,0.92)", padding: `${5 * s}px ${10 * s}px`, borderRadius: 14 * s, border: `${4 * s}px solid ${INK}` }}>
            <FitText text={String(e.label ?? "")} width={r.width - 38} max={40 * s} min={18 * s} lines={2} weight={800} />
          </div>
        ) : (
          <FitText text={String(e.label ?? "")} width={r.width - 16} max={52 * s} min={28 * s} lines={2} weight={800} />
        );
        return (
          <Pop key={i} at={scene.revealFrames[i] ?? scene.revealFrames[0]!}
            style={{ position: "absolute", left: r.left - box.left, top: 0, width: r.width, height: box.height }}>
            <div style={{ position: "absolute", top: mid - dot / 2, left: (r.width - dot) / 2, width: dot, height: dot, borderRadius: "50%", backgroundColor: "#fff", border: `${(visual ? 7 : 10) * s}px solid ${INK}`, boxSizing: "border-box" }} />
            <div style={{ position: "absolute", left: 0, width: r.width, height: half, top: above ? 0 : mid + dot / 2 + gap, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: above ? "flex-end" : "flex-start", gap: 8 * s }}>
              {date}
              {label}
            </div>
          </Pop>
        );
      })}
    </div>
  );
};

export const Timeline: React.FC<TemplateProps> = ({ scene, plan }) => {
  const events = (Array.isArray(scene.templateProps.events) ? scene.templateProps.events : []) as Event[];
  const { boxes: b, wide, s } = frameOf(scene, plan, Math.max(1, events.length));
  const slot = b.track!.width / Math.max(1, events.length);

  if (wide) {
    const visual = hasVisual(scene);
    const slots = events.map((_, i) => b[`${visual ? "bandEvent" : "event"}${i}`]!);
    return <WideTimeline scene={scene} plan={plan} events={events} box={visual ? b.band! : b.track!} slots={slots} visual={visual} s={s} />;
  }

  if (hasVisual(scene)) {
    const band = b.band!;
    return (
      <div style={{ position: "absolute", top: band.top, left: band.left, width: band.width, height: band.height }}>
        <div style={{ position: "absolute", top: 108, left: 0, right: 0, height: 10, borderRadius: 5, backgroundColor: INK }} />
        {events.map((e, i) => {
          const itemSlot = band.width / Math.max(1, events.length);
          return (
            <Pop key={i} at={scene.revealFrames[i] ?? scene.revealFrames[0]!}
              style={{ position: "absolute", left: i * itemSlot, width: itemSlot, top: 0, height: band.height, display: "flex", flexDirection: "column", alignItems: "center" }}>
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
    <Content region={b.content}>
      <div style={{ position: "relative", width: b.track!.width, height: b.track!.height }}>
        <div style={{ position: "absolute", top: 250, left: 0, right: 0, height: 14, borderRadius: 7, backgroundColor: INK }} />
        {events.map((e, i) => (
          <Pop key={i} at={scene.revealFrames[i] ?? scene.revealFrames[0]!}
            style={{ position: "absolute", left: i * slot, width: slot, top: 0, height: b.track!.height, display: "flex", flexDirection: "column", alignItems: "center" }}>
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
