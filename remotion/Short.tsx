import React from "react";
import { AbsoluteFill, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import type { RenderPlan, ScenePlan } from "../src/render/types.js";
import { Background } from "./Background";
import { Captions } from "./captions/Captions";
import { Mascot } from "./mascot/Mascot";
import { TEMPLATES } from "./templates";
import { isTalking, mouthAt, musicVolumeProps } from "./lib/motion";
import { LAYOUT } from "./theme";

const SceneView: React.FC<{ scene: ScenePlan; plan: RenderPlan }> = ({ scene, plan }) => {
  const frame = useCurrentFrame(); // scene-local
  const { fps } = useVideoConfig();
  const Template = TEMPLATES[scene.template];
  const m = LAYOUT.mascot;
  const talking = isTalking((frame / fps) * 1000, scene.words);
  return (
    <AbsoluteFill>
      <Background color={scene.bgColor} />
      {Template && <Template scene={scene} plan={plan} />}
      <div style={{ position: "absolute", left: m.left, top: m.top }}>
        <Mascot
          pose={scene.pose}
          talking={talking}
          mouth={mouthAt(scene.mouth ?? [], frame, scene.startFrame + frame, talking)}
          frame={scene.startFrame + frame}
          poseFrame={frame}
          color={plan.style.mascotColor}
          size={m.size}
        />
      </div>
      <Captions scene={scene} style={plan.style} />
    </AbsoluteFill>
  );
};

/** Global frame ranges where the voice is speaking (gaps under 10 frames merged). */
function speakingRanges(plan: RenderPlan, fps: number): [number, number][] {
  const out: [number, number][] = [];
  for (const s of plan.scenes)
    for (const w of s.words) {
      const a = s.startFrame + Math.floor((w.startMs / 1000) * fps);
      const b = s.startFrame + Math.ceil((w.endMs / 1000) * fps);
      const last = out.at(-1);
      if (last && a - last[1] < 10) last[1] = Math.max(last[1], b);
      else out.push([a, b]);
    }
  return out;
}

export const Short: React.FC<RenderPlan> = plan => {
  const { fps } = useVideoConfig();
  const ranges = React.useMemo(() => speakingRanges(plan, fps), [plan, fps]);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {plan.scenes.map(s => (
        <Sequence key={s.id} from={s.startFrame} durationInFrames={s.durationFrames} name={`${s.id} ${s.template}`}>
          <SceneView scene={s} plan={plan} />
          {s.audioSrc && <Audio src={staticFile(s.audioSrc)} />}
        </Sequence>
      ))}
      {plan.sfxVolume > 0 &&
        plan.sfx.map((c, i) => (
          <Sequence key={`sfx${i}`} from={c.frame} durationInFrames={Math.round(fps * 0.6)} name={`sfx ${c.name}`}>
            <Audio src={staticFile(`sfx/${c.name}.wav`)} volume={plan.sfxVolume} />
          </Sequence>
        ))}
      {plan.music && (
        <Audio src={staticFile(plan.music.src)} {...musicVolumeProps(plan.music.volume, ranges)} />
      )}
    </AbsoluteFill>
  );
};
