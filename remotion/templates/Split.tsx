import React from "react";
import { Card, Content, FitText, INK, Pop, str, type TemplateProps } from "./common";
import { FONT } from "../theme";

/** Two cards side by side with a VS badge; optional tags above each card. */
export const Split: React.FC<TemplateProps & { tags?: [string, string] }> = ({ scene, tags }) => {
  const at = scene.revealFrames[0]!;
  const side = (text: string, tag: string | undefined, delay: number, tilt: string) => (
    <Pop at={at + delay} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
      {tag && <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 60, color: INK, letterSpacing: 4 }}>{tag}</div>}
      <Card style={{ width: 420, height: 480, rotate: tilt, padding: "30px 26px" }}>
        <FitText text={text} width={330} max={96} min={40} lines={4} />
      </Card>
    </Pop>
  );
  return (
    <Content>
      <div style={{ display: "flex", gap: 60, alignItems: "flex-end", position: "relative" }}>
        {side(str(scene.templateProps.left), tags?.[0], 0, "-3deg")}
        {side(str(scene.templateProps.right), tags?.[1], 10, "3deg")}
        <Pop at={at + 18} style={{ position: "absolute", left: 450 - 75, bottom: -40 }}>
          <div style={{ width: 150, height: 150, borderRadius: "50%", backgroundColor: INK, color: "#fff", fontFamily: FONT, fontWeight: 900, fontSize: 64, display: "flex", alignItems: "center", justifyContent: "center" }}>VS</div>
        </Pop>
      </div>
    </Content>
  );
};

export const ComparisonSplit: React.FC<TemplateProps> = p => <Split {...p} />;
export const ThenVsNow: React.FC<TemplateProps> = p => <Split {...p} tags={["THEN", "NOW"]} />;
