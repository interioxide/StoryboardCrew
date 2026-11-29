import React from "react";
import { Sequence } from "remotion";
import { Pop } from "./templates/common";
import type { PlanLayout } from "../src/render/types.js";
import { FONT, LAYOUT } from "./theme";

/** Looping ending: a small "+ <follow label>" pill with the channel name, just above the captions. No narration, no hard stop. */
export const FollowBadge: React.FC<{ startFrame: number; text: string; label?: string; layout?: Pick<PlanLayout, "captions"> }> = ({ startFrame, text, label = "Follow", layout = LAYOUT }) => (
  <Sequence from={startFrame} name="follow badge">
    <Pop at={0} style={{ position: "absolute", top: layout.captions.top - 120, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          display: "flex", alignItems: "center", gap: 14, padding: "14px 30px 14px 16px", borderRadius: 999,
          background: "#FF3B3B", color: "#fff", fontFamily: FONT, fontWeight: 900, fontSize: 40,
          boxShadow: "0 6px 0 rgba(0,0,0,0.25)",
        }}
      >
        <span style={{ width: 52, height: 52, borderRadius: 999, background: "#fff", color: "#FF3B3B", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 44, lineHeight: 1 }}>+</span>
        <span>{label}</span>
        <span style={{ fontWeight: 800, opacity: 0.9, fontSize: 32 }}>{text}</span>
      </div>
    </Pop>
  </Sequence>
);
