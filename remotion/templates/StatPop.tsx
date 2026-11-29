import React from "react";
import { abs, Content, FitText, frameOf, hasVisual, INK, Pop, str, type TemplateProps } from "./common";
import { FONT } from "../theme";

export const StatPop: React.FC<TemplateProps> = ({ scene, plan }) => {
  const at = scene.revealFrames[0]!;
  const value = str(scene.templateProps.value);
  const label = str(scene.templateProps.label);
  const { boxes: b, wide, s } = frameOf(scene, plan);

  if (wide) {
    // 16:9: the number in the left half, the label in the right half.
    const visual = hasVisual(scene);
    const v = visual ? b.bandValue! : b.value!, l = visual ? b.bandLabel! : b.label!;
    const cell: React.CSSProperties = { display: "flex", alignItems: "center", justifyContent: "center" };
    return (
      <>
        <div style={{ ...abs(v), ...cell }}>
          <Pop at={at}>
            <FitText text={value} width={v.width} max={(visual ? 200 : 330) * s} min={(visual ? 88 : 120) * s} lines={1} color={plan.style.textColor}
              style={{ WebkitTextStroke: `${(visual ? 16 : 18) * s}px ${plan.style.textOutline}`, paintOrder: "stroke fill", filter: visual ? "drop-shadow(0 8px 14px rgba(0,0,0,0.32))" : undefined }} />
          </Pop>
        </div>
        <div style={{ ...abs(l), ...cell }}>
          <Pop at={at + (visual ? 7 : 8)}>
            {visual ? (
              <div style={{ maxWidth: l.width, boxSizing: "border-box", backgroundColor: INK, color: "#FFF", padding: `${10 * s}px ${30 * s}px`, borderRadius: 999, border: `${5 * s}px solid #FFF`, fontFamily: FONT, fontWeight: 900, fontSize: 48 * s, textAlign: "center", boxShadow: "0 8px 0 rgba(0,0,0,0.28)" }}>
                {label}
              </div>
            ) : (
              <FitText text={label} width={l.width} max={96 * s} min={48 * s} lines={3} weight={800} />
            )}
          </Pop>
        </div>
      </>
    );
  }

  if (hasVisual(scene)) {
    const band = b.band!;
    return (
      <div style={{ position: "absolute", top: band.top, left: band.left, width: band.width, display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
        <Pop at={at}>
          <FitText text={value} width={920} max={170} min={88} lines={1} color={plan.style.textColor}
            style={{ WebkitTextStroke: `16px ${plan.style.textOutline}`, paintOrder: "stroke fill", filter: "drop-shadow(0 8px 14px rgba(0,0,0,0.32))" }} />
        </Pop>
        <Pop at={at + 7}>
          <div style={{ backgroundColor: INK, color: "#FFF", padding: "10px 30px", borderRadius: 999, border: "5px solid #FFF", fontFamily: FONT, fontWeight: 900, fontSize: 40, boxShadow: "0 8px 0 rgba(0,0,0,0.28)" }}>
            {label}
          </div>
        </Pop>
      </div>
    );
  }

  return (
    <Content region={b.content}>
      <Pop at={at}>
        <FitText text={value} width={920} max={330} min={120} lines={1} color={plan.style.textColor}
          style={{ WebkitTextStroke: `18px ${plan.style.textOutline}`, paintOrder: "stroke fill" }} />
      </Pop>
      <Pop at={at + 8}>
        <FitText text={label} width={860} max={84} min={48} lines={2} weight={800} />
      </Pop>
    </Content>
  );
};
