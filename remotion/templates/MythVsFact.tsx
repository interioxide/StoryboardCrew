/** myth_vs_fact: the myth card lands and is struck through; the fact card stamps in as the cross morphs into a check. */
import React from "react";
import { CHECK_SHAPE, CROSS_SHAPE, MorphPath } from "../infographics/draw";
import { enterProgress, springIn } from "../infographics/motion";
import { InfographicFrame } from "../infographics/stage";
import { str, type TemplateProps } from "./common";
import { Badge, SideCard, splitBoxes } from "./Split";

export const MythVsFact: React.FC<TemplateProps> = ({ scene, plan }) => {
  const myth = str(scene.templateProps.myth);
  const fact = str(scene.templateProps.fact);
  return (
    <InfographicFrame scene={scene} plan={plan} bare>
      {ctx => {
        const { ig, s, frame, fps } = ctx;
        const b = splitBoxes(ctx);
        const ma = ctx.at("side:left"), fa = ctx.at("side:right");
        const strike = enterProgress(frame, ma + ig.enter_frames, ig.enter_frames);
        const morph = enterProgress(frame, fa, ig.enter_frames + 4);
        const iconIn = springIn(frame, ma + ig.stagger_frames, fps, ig.spring.pop);
        const icon = 92 * s;
        return (
          <>
            <SideCard ctx={ctx} text={myth} tag="MYTH" color={ig.negative} at={ma} from={b.from[0]} box={b.a} strike={strike} />
            <SideCard ctx={ctx} text={fact} tag="FACT" color={ig.positive} at={fa} from={b.from[1]} box={b.b} />
            <Badge ctx={ctx} at={ma + ig.stagger_frames} text="" x={b.badge.x} y={b.badge.y} color={morph > 0.5 ? ig.positive : ig.negative} />
            {iconIn > 0 && (
              <svg
                width={icon} height={icon} viewBox="0 0 100 100"
                style={{ position: "absolute", left: b.badge.x - icon / 2, top: b.badge.y - icon / 2, zIndex: 3, transform: `scale(${(iconIn * 0.62).toFixed(4)})` }}
              >
                <MorphPath from={CROSS_SHAPE} to={CHECK_SHAPE} progress={morph} fill={ig.card.fill} />
              </svg>
            )}
          </>
        );
      }}
    </InfographicFrame>
  );
};
