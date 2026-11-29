import React from "react";
import { AbsoluteFill, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import type { RenderPlan, ScenePlan } from "../src/render/types.js";
import { Background } from "./Background";
import { Captions, CaptionScrim, HeadlineScrim } from "./captions/Captions";
import { FollowBadge } from "./FollowBadge";
import { followLabel, resolveOutroStyle } from "./lib/outro";
import { CharacterCast } from "./characters/CharacterCast";
import { Illustration } from "./Illustration";
import { GeoMap } from "./maps/GeoMap";
import { Scene3D } from "./three/Scene3D";
import { TEMPLATES } from "./templates";
import { castRegion } from "./templates/boxes";
import { FilmGrainOverlay, FxOverlay, TransitionOverlay } from "./fx/FxOverlay";
import { evaluateCamera } from "./lib/camera";
import { isTalking, musicVolumeProps } from "./lib/motion";
import { DEFAULT_STYLE_BIBLE, scaleFrames24 } from "./lib/styleBible";
import { layoutOf } from "./theme";

const SceneView: React.FC<{ scene: ScenePlan; plan: RenderPlan }> = ({ scene, plan }) => {
  const frame = useCurrentFrame(); // scene-local
  const { fps } = useVideoConfig();
  const Template = TEMPLATES[scene.template];
  const isOpeningScene = scene.role === "hook" || scene.startFrame === 0;
  const revealAt = isOpeningScene ? 0 : (scene.revealFrames[0] ?? 3);
  const layout = layoutOf(plan);
  const stage = layout.stage;
  const { width, height } = plan;
  const cinematic = (plan.presentation ?? "cinematic") === "cinematic";
  const bible = plan.styleBible ?? DEFAULT_STYLE_BIBLE;
  const showTemplate = Boolean(Template) && (!cinematic || scene.role === "outro" || scene.template.startsWith("host_plus_") || scene.template === "size_comparison" || scene.template === "full_cutaway");
  const cam = scene.camera
    ? evaluateCamera(scene.camera, frame, scene.durationFrames, revealAt, bible.render_flags.motion_blur_whip)
    : null;
  const camStyle: React.CSSProperties | undefined = cam
    ? {
        position: "absolute",
        inset: 0,
        transform: `translate(${cam.translateX}px, ${cam.translateY}px) scale(${cam.scale}) rotate(${cam.rotateDeg}deg)`,
        transformOrigin: "center center",
        filter: cam.motionBlurPx > 0 ? `blur(${cam.motionBlurPx}px)` : undefined,
      }
    : undefined;
  const transDur = scaleFrames24(bible.timing_frames_at_24fps.transition_max, fps);
  const mouthShape = scene.mouthShapes?.[frame];
  const headAccentBob = scene.headAccentBob?.[frame] ?? 0;
  const speakingNow = mouthShape ? mouthShape !== "X" : isTalking((frame / fps) * 1000, scene.words);
  const outroStyle = resolveOutroStyle(plan);
  const cast = scene.characters.length > 0 ? castRegion(scene.template, layout, outroStyle === "logo" || outroStyle === "host") : null;
  // 16:9 scrims fade in over the first transition at video start.
  const scrimOpacity = Math.min(1, (scene.startFrame + frame) / Math.max(1, transDur));

  const visualContent = (
    <>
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
          width={width}
          height={height}
        />
      ) : scene.geoMap ? (
        <GeoMap
          sceneId={scene.id}
          spec={scene.geoMap}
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
                  ? { position: "absolute", inset: 0, width, height }
                  : { position: "absolute", top: stage.top, left: stage.left, width: stage.width, height: stage.height }
              }
            >
              <Illustration
                sceneId={scene.id}
                svg={scene.illustration.svg}
                motion={scene.camera ? "none" : scene.illustration.motion}
                actors={scene.illustration.actors}
                revealAt={revealAt}
                durationFrames={scene.durationFrames}
                frameWidth={width}
                frameHeight={height}
                fullBleed={cinematic}
                frozen={scene.frozen}
                talking={speakingNow}
                instantReveal={scene.role === "hook" || scene.startFrame === 0}
              />
            </div>
          )}
          {cast && (
            <CharacterCast
              characters={scene.characters}
              region={cast}
              orientation={layout.orientation}
              frame={scene.startFrame + frame}
              sceneFrame={frame}
              revealAt={revealAt}
              mouthShape={mouthShape}
              headAccentBob={headAccentBob}
              frozen={scene.frozen}
            />
          )}
        </>
      )}
    </>
  );

  return (
    <AbsoluteFill>
      {camStyle ? <div style={camStyle}>{visualContent}</div> : visualContent}
      {layout.scrim && !cinematic && scene.role !== "outro" && (
        <HeadlineScrim band={layout.headline} ink={bible.captions.stroke_color} opacity={scrimOpacity} />
      )}
      {showTemplate && Template && <Template scene={scene} plan={plan} />}
      {scene.fx?.map((fxName, idx) => (
        <FxOverlay key={`${fxName}-${idx}`} name={fxName} width={width} height={height} startFrame={revealAt + idx * 4} durationFrames={10} />
      ))}
      {scene.transition && !isOpeningScene && <TransitionOverlay kind={scene.transition} width={width} height={height} durationFrames={transDur} sceneId={scene.id} />}
      {plan.channelLogo && scene.role !== "outro" && (
        <Img
          src={staticFile(plan.channelLogo)}
          style={{
            position: "absolute",
            top: layout.orientation === "landscape" ? 40 : 80,
            right: 36,
            width: layout.orientation === "landscape" ? "14%" : "25%",
            height: "auto",
            opacity: 0.4,
            pointerEvents: "none",
          }}
        />
      )}
      {layout.scrim && scene.role !== "outro" && (
        <CaptionScrim
          band={layout.captions}
          ink={bible.captions.stroke_color}
          opacity={scrimOpacity}
        />
      )}
      {scene.role !== "outro" && (
        <Captions
          scene={scene}
          style={plan.style}
          presentation={plan.presentation ?? "cinematic"}
          styleBible={bible}
          layout={layout}
        />
      )}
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
      {plan.followBadge && <FollowBadge startFrame={plan.followBadge.startFrame} text={plan.followBadge.text} label={followLabel(plan)} layout={layoutOf(plan)} />}
      {(plan.styleBible?.render_flags.film_grain_overlay ?? DEFAULT_STYLE_BIBLE.render_flags.film_grain_overlay) && (
        <FilmGrainOverlay width={plan.width} height={plan.height} opacity={plan.styleBible?.render_flags.grain_opacity ?? DEFAULT_STYLE_BIBLE.render_flags.grain_opacity} />
      )}
    </AbsoluteFill>
  );
};
