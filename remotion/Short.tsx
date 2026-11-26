import React from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import type { RenderPlan, ScenePlan } from "../src/render/types.js";
import { Background } from "./Background";
import { Captions } from "./captions/Captions";
import { FollowBadge } from "./FollowBadge";
import { CharacterCast } from "./characters/CharacterCast";
import { Illustration } from "./Illustration";
import { Scene3D } from "./three/Scene3D";
import { TEMPLATES } from "./templates";
import { musicVolumeProps } from "./lib/motion";
import { LAYOUT } from "./theme";

const SceneView: React.FC<{ scene: ScenePlan; plan: RenderPlan }> = ({ scene, plan }) => {
  const frame = useCurrentFrame(); // scene-local
  const Template = TEMPLATES[scene.template];
  const revealAt = scene.revealFrames[0] ?? 3;
  const stage = LAYOUT.stage;
  const cinematic = (plan.presentation ?? "cinematic") === "cinematic";
  const showTemplate = Boolean(Template) && (!cinematic || scene.role === "outro");
  return (
    <AbsoluteFill>
      {scene.blenderClip ? (
        <>
          <OffthreadVideo
            src={staticFile(scene.blenderClip)}
            muted
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
          />
          {!cinematic && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                pointerEvents: "none",
                background:
                  "linear-gradient(180deg, rgba(15,18,28,0.42) 0%, rgba(15,18,28,0) 22%, rgba(15,18,28,0) 72%, rgba(15,18,28,0.44) 100%)",
              }}
            />
          )}
        </>
      ) : scene.scene3d ? (
        <Scene3D
          scene3d={scene.scene3d}
          characters={scene.characters}
          globalFrame={scene.startFrame + frame}
          revealAt={revealAt}
          durationFrames={scene.durationFrames}
        />
      ) : (
        <>
          <Background color={scene.bgColor} />
          {scene.illustration && (
            <div
              style={
                cinematic
                  ? { position: "absolute", inset: 0, width: 1080, height: 1920 }
                  : { position: "absolute", top: stage.top, left: stage.left, width: stage.width, height: stage.height }
              }
            >
              <Illustration
                sceneId={scene.id}
                svg={scene.illustration.svg}
                motion={scene.illustration.motion}
                revealAt={revealAt}
                durationFrames={scene.durationFrames}
                fullBleed={cinematic}
              />
            </div>
          )}
          {scene.characters.length > 0 && (
            <CharacterCast characters={scene.characters} frame={scene.startFrame + frame} sceneFrame={frame} revealAt={revealAt} />
          )}
        </>
      )}
      {showTemplate && Template && <Template scene={scene} plan={plan} />}
      {scene.role !== "outro" && <Captions scene={scene} style={plan.style} presentation={plan.presentation ?? "cinematic"} />}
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
      {plan.followBadge && <FollowBadge startFrame={plan.followBadge.startFrame} text={plan.followBadge.text} />}
    </AbsoluteFill>
  );
};
