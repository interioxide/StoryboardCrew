import React from "react";
import { AbsoluteFill } from "remotion";
import type { RenderPlan } from "../src/render/types.js";
import { Background } from "./Background";
import { Mascot } from "./mascot/Mascot";
import { FitText } from "./templates/common";

export const Thumbnail: React.FC<RenderPlan> = plan => (
  <AbsoluteFill>
    <Background color={plan.style.palette[0] ?? "#FFD84D"} />
    <div style={{ position: "absolute", top: 220, left: 60, width: 960, height: 760, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <FitText text={plan.thumbnailText} width={960} max={260} min={110} lines={2} color={plan.style.textColor}
        style={{ WebkitTextStroke: `22px ${plan.style.textOutline}`, paintOrder: "stroke fill" }} />
    </div>
    <div style={{ position: "absolute", left: 250, top: 1050 }}>
      <Mascot pose="surprised" talking={false} frame={0} color={plan.style.mascotColor} size={580} />
    </div>
  </AbsoluteFill>
);
