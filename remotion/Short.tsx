import React from "react";
import { AbsoluteFill, Img, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { cueVolume, levelAt } from "./lib/world/sounds";
import type { RenderPlan, ScenePlan } from "../src/render/types.js";
import { Background } from "./Background";
import { Captions, CaptionScrim, HeadlineScrim } from "./captions/Captions";
import { FollowBadge } from "./FollowBadge";
import { OnScreenLayer } from "./OnScreenLayer";
import { showsInfographicCredit, templateDraws } from "./lib/templateGate";
import { NumberTickerLayer } from "./components/NumberTicker";
import { followLabel, resolveOutroStyle } from "./lib/outro";
import { CharacterCast } from "./characters/CharacterCast";
import { GeoMap } from "./maps/GeoMap";
import { Globe3D } from "./maps/Globe3D";
import { Scene3D } from "./three/Scene3D";
import { cameraOf } from "./lib/stagedScene";
import { PassageVeil, veilClip } from "./fx/PassageVeil";
import { veil as veilAt } from "./lib/passage";
import { WorldView } from "./three/world/WorldView";
import { worldClear } from "./lib/world/views";
import { TEMPLATES } from "./templates";
import { castRegion } from "./templates/boxes";
import { FilmGrainOverlay, FxOverlay, TransitionOverlay } from "./fx/FxOverlay";
import { CrtOverlay, crtSyncTwitchPx } from "./fx/CrtOverlay";
import { evaluateCamera } from "./lib/camera";
import { cameraStyleOf } from "./lib/sceneCamera";
import { isTalking, duckedVolume, musicVolumeProps } from "./lib/motion";
import { DEFAULT_STYLE_BIBLE, finishOf, peopleOf, scaleFrames } from "./lib/styleBible";
import { layoutOf } from "./theme";
import { inOwnSpan, PASSAGE, sceneTransitionStyle, sequenceSpans, type ExitTransitionCue, type TransitionCue } from "./lib/transitions";

/** Transitions drawn entirely by the stage cross-fade (no overlay graphic). */
const PURE_DISSOLVES = new Set(["dissolve", "quick_dissolve", "camera_carry", "memory_fade", "color_drain", "dawn_rise"]);

/** Scene frames where emphasised words start. */
const emphasisFrames = (scene: ScenePlan, fps: number): number[] =>
  (scene.emphasisWordIndices ?? []).flatMap(i => {
    const w = scene.words[i];
    return w ? [Math.round((w.startMs / 1000) * fps)] : [];
  });

const SceneView: React.FC<{
  scene: ScenePlan;
  plan: RenderPlan;
  enter: TransitionCue | null;
  exit: ExitTransitionCue | null;
  /** The scene this one plays on from as one shot. */
  joined?: ScenePlan;
  /** The scenes before and after, for a one-take's passages. */
  before?: ScenePlan | undefined;
  after?: ScenePlan | undefined;
}> = ({ scene, plan, enter, exit, joined, before, after }) => {
  const frame = useCurrentFrame(); // scene-local
  const { fps } = useVideoConfig();
  const Template = TEMPLATES[scene.template];
  const isOpeningScene = scene.role === "hook" || scene.startFrame === 0;
  const revealAt = isOpeningScene ? 0 : (scene.revealFrames[0] ?? 3);
  const layout = layoutOf(plan);
  const { width, height } = plan;
  const cinematic = (plan.presentation ?? "cinematic") === "cinematic";
  const bible = plan.styleBible ?? DEFAULT_STYLE_BIBLE;
  const isDedicatedCard = scene.role === "outro" || scene.role === "shoutout";
  // Closing/shoutout cards and infographic templates always draw; in captions-only no other template does.
  const gate = { template: scene.template, role: scene.role, captionsOnly: Boolean(plan.captionsOnly), cinematic, hideInfographics: Boolean(plan.hideInfographics) };
  const showTemplate = Boolean(Template) && !plan.world && templateDraws(gate);
  // Avoid double-transforming 3D scenes with 2D CSS zoom/rotate on top of the Three.js camera.
  const cam = scene.camera && !scene.scene3d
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
  const transDur = scaleFrames(bible.timing_frames.transition_max, fps, bible.canvas.fps);
  const mouthShape = scene.mouthShapes?.[frame];
  const headAccentBob = scene.headAccentBob?.[frame] ?? 0;
  const speakingNow = mouthShape ? mouthShape !== "X" : isTalking((frame / fps) * 1000, scene.words);
  const outroStyle = resolveOutroStyle(plan);
  const cast = scene.characters.length > 0 ? castRegion(scene.template, layout, outroStyle === "logo") : null;
  // Opening scene starts at full crisp opacity on frame 0 (no fade-in).
  const scrimOpacity = isOpeningScene ? 1 : Math.min(1, (scene.startFrame + frame) / Math.max(1, transDur));

  const docRevealStyle = { ...(bible.document_reveal ?? DEFAULT_STYLE_BIBLE.document_reveal), captionTopPct: layout.captions.top / height, safeTopPct: bible.safe_zones.top };
  const comes = scene.passage, goes = after?.passage;
  const passageIn = comes && before?.scene3d && frame < comes.over + comes.settle
    ? {
        passage: comes, t: frame,
        last: cameraOf({
          scene3d: before.scene3d, characters: before.characters, durationFrames: before.durationFrames, sceneId: before.id, emphasisFrames: emphasisFrames(before, fps),
          revealAt: before.role === "hook" || before.startFrame === 0 ? 0 : (before.revealFrames[0] ?? 3),
          fps, width, height, cameraStyle: cameraStyleOf(bible), docCfg: docRevealStyle, modelCatalog: plan.modelCatalog, people3d: Boolean(peopleOf(plan).people),
        }, before.durationFrames + Math.min(frame, comes.over)),
      }
    : undefined;
  const passageOut = goes && frame > scene.durationFrames - goes.lead ? { passage: goes, t: frame - scene.durationFrames } : undefined;
  const veil = passageIn && veilAt(passageIn.passage, passageIn.last, frame, width, height);

  const visualContent = plan.world ? null : (
    <>
      {scene.scene3d ? (
        <Scene3D
          scene3d={scene.scene3d}
          characters={scene.characters}
          places={scene.places}
          globalFrame={scene.startFrame + frame}
          revealAt={revealAt}
          durationFrames={scene.durationFrames}
          width={width}
          height={height}
          talking={speakingNow}
          mouthShape={mouthShape}
          photoHeadMeta={scene.photoHeadMeta}
          sceneId={scene.id}
          {...(enter?.kind === "camera_carry" && frame < enter.frames
            ? { carry: { role: "in" as const, progress: frame / enter.frames } }
            : exit?.kind === "camera_carry" && frame >= exit.startAt
              ? { carry: { role: "out" as const, progress: (frame - exit.startAt) / exit.frames } }
              : {})}
          cameraStyle={cameraStyleOf(bible)}
          engineering={bible.engineering ?? DEFAULT_STYLE_BIBLE.engineering}
          zones={{
            top: height * bible.safe_zones.top,
            bottom: layout.captions.top - height * 0.045,
            left: Math.max(40, width * (bible.safe_zones.left ?? 0)),
            right: width * bible.safe_zones.right,
          }}
          postFx={{
            depthOfField: bible.render_flags.depth_of_field ?? true,
            dofStrength: bible.render_flags.dof_strength ?? 1,
            bloom: bible.render_flags.bloom ?? true,
            bloomStrength: bible.render_flags.bloom_strength ?? 0.12,
            bloomThreshold: bible.render_flags.bloom_threshold ?? 0.97,
            practicalGlow: bible.render_flags.practical_glow ?? 0.3,
            ambientOcclusion: bible.render_flags.ambient_occlusion ?? false,
            aoIntensity: bible.render_flags.ao_intensity ?? 0.45,
          }}
          renderStyle={{
            look: plan.look ?? "illustrated",
            ...finishOf(plan),
            ...peopleOf(plan),
            shadingMode: bible.render_flags.shading_mode ?? DEFAULT_STYLE_BIBLE.render_flags.shading_mode,
            inkOutlines: plan.look === "realistic" ? "off" : bible.render_flags.ink_outlines ?? DEFAULT_STYLE_BIBLE.render_flags.ink_outlines,
            contactShadows: bible.render_flags.contact_shadows ?? DEFAULT_STYLE_BIBLE.render_flags.contact_shadows,
            worldUvScale: bible.render_flags.world_uv_scale ?? DEFAULT_STYLE_BIBLE.render_flags.world_uv_scale,
            cameraRelativeRim: bible.render_flags.camera_relative_rim ?? DEFAULT_STYLE_BIBLE.render_flags.camera_relative_rim,
            glbHarmonize: bible.render_flags.glb_harmonize ?? DEFAULT_STYLE_BIBLE.render_flags.glb_harmonize,
            architecturalTrim: bible.render_flags.architectural_trim ?? DEFAULT_STYLE_BIBLE.render_flags.architectural_trim,
            surfaceWear: bible.render_flags.surface_wear ?? DEFAULT_STYLE_BIBLE.render_flags.surface_wear,
          }}
          modelCatalog={plan.modelCatalog}
          clothSway={(bible.acting ?? DEFAULT_STYLE_BIBLE.acting).cloth_sway}
          docRevealStyle={docRevealStyle}
          passageIn={passageIn}
          passageOut={passageOut}
          emphasisFrames={emphasisFrames(scene, fps)}
          {...(joined?.scene3d ? {
            joinFrom: {
              scene3d: joined.scene3d, characters: joined.characters, durationFrames: joined.durationFrames, sceneId: joined.id,
              emphasisFrames: emphasisFrames(joined, fps), revealAt: 0,
            },
          } : {})}
        />
      ) : scene.geoMap ? (
        <>
          {(() => {
            const MapRenderer = scene.geoMap.renderer === "globe3d" ? Globe3D : GeoMap;
            return (
              <MapRenderer
                sceneId={scene.id}
                spec={scene.geoMap}
                timing={scene.geoMapTiming}
                joinFrom={joined?.geoMap}
                revealAt={revealAt}
                durationFrames={scene.durationFrames}
              />
            );
          })()}
          {scene.geoMap.hostOverlay && scene.characters.length > 0 && (() => {
            const ov = scene.geoMap.hostOverlay!;
            const isWide = width > height;
            const pipW = ov.size === "md" ? (isWide ? 320 : 280) : (isWide ? 240 : 210);
            const pipH = ov.size === "md" ? (isWide ? 320 : 280) : (isWide ? 240 : 210);
            const marginX = isWide ? 36 : 24;
            const bottomY = Math.max(24, height - layout.captions.top + 18);
            const leftX = ov.corner === "bottom-right" ? width - marginX - pipW : marginX;
            const topY = Math.max(96, height - bottomY - pipH);
            return (
              <div
                style={{
                  position: "absolute",
                  left: leftX,
                  top: topY,
                  width: pipW,
                  height: pipH,
                  borderRadius: 24,
                  overflow: "hidden",
                  background: "rgba(15, 22, 38, 0.86)",
                  border: "4px solid #1D1D1F",
                  boxShadow: "0 10px 28px rgba(0, 0, 0, 0.45)",
                  pointerEvents: "none",
                }}
              >
                <CharacterCast
                  characters={[{ ...scene.characters[0]!, position: "center" }]}
                  region={{ left: 0, top: 0, width: pipW, height: pipH }}
                  orientation="landscape"
                  frame={scene.startFrame + frame}
                  sceneFrame={frame}
                  revealAt={revealAt}
                  mouthShape={mouthShape}
                  headAccentBob={headAccentBob}
                  frozen={scene.frozen}
                />
              </div>
            );
          })()}
        </>
      ) : (
        <>
          <Background color={scene.bgColor} />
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

  const stageTransitionStyle =
    enter?.kind === PASSAGE && frame < enter.frames
      ? veil && veilClip(veil)
    : enter && frame < enter.frames
      ? sceneTransitionStyle(enter.kind, "in", frame / enter.frames, width, height)
      : exit && exit.kind !== PASSAGE && frame >= exit.startAt
        ? sceneTransitionStyle(exit.kind, "out", (frame - exit.startAt) / exit.frames, width, height)
        : undefined;
  const accentDur = enter ? enter.frames : transDur;

  const crtActive = scene.crt ?? (bible.render_flags.crt_finish ?? false);
  const crtTwitch = crtActive && !isOpeningScene ? crtSyncTwitchPx(frame) : 0;

  return (
    <AbsoluteFill>
      {/* Only the visual stage transforms during moving transitions; logo & captions stay rock-steady above it. */}
      <AbsoluteFill style={{ overflow: "hidden", ...stageTransitionStyle, ...(crtTwitch ? { transform: `${stageTransitionStyle?.transform ?? ""} translateX(${crtTwitch}px)`.trim() } : {}) }}>
        {camStyle ? <div style={camStyle}>{visualContent}</div> : visualContent}
        {layout.scrim && !cinematic && !plan.captionsOnly && !isDedicatedCard && (
          <HeadlineScrim band={layout.headline} ink={bible.captions.stroke_color} opacity={scrimOpacity} />
        )}
        {showTemplate && Template && <Template scene={scene} plan={plan} />}
        {scene.fx?.map((fxName, idx) => (
          isOpeningScene && fxName === "impact_flash" ? null : (
            <FxOverlay key={`${fxName}-${idx}`} name={fxName} width={width} height={height} startFrame={revealAt + idx * 4} durationFrames={10} />
          )
        ))}
        {crtActive && <CrtOverlay width={width} height={height} />}
      </AbsoluteFill>
      {veil && <PassageVeil veil={veil} look={bible.passages ?? DEFAULT_STYLE_BIBLE.passages} />}
      {scene.transition && !PURE_DISSOLVES.has(scene.transition) && !isOpeningScene && (
        <TransitionOverlay kind={scene.transition} width={width} height={height} durationFrames={accentDur} sceneId={scene.id} />
      )}
      {plan.channelLogo && !plan.hideWatermark && !isDedicatedCard && inOwnSpan(frame, scene.durationFrames) && (
        <Img
          src={staticFile(plan.channelLogo)}
          style={{
            position: "absolute",
            top: layout.orientation === "landscape" ? 32 : 80,
            right: 28,
            width: layout.orientation === "landscape" ? "18%" : "30%",
            height: "auto",
            opacity: 0.4,
            pointerEvents: "none",
          }}
        />
      )}
      {!isDedicatedCard && !plan.captionsOnly && inOwnSpan(frame, scene.durationFrames) && <OnScreenLayer scene={scene} plan={plan} />}
      {showsInfographicCredit(gate, scene.sourceCredit) && inOwnSpan(frame, scene.durationFrames) && (
        <OnScreenLayer scene={{ ...scene, onScreen: [], cta: undefined }} plan={plan} />
      )}
      {!isDedicatedCard && inOwnSpan(frame, scene.durationFrames) && Boolean(scene.numberTickers?.length) && (
        <NumberTickerLayer scene={scene} plan={plan} />
      )}
      {layout.scrim && !isDedicatedCard && inOwnSpan(frame, scene.durationFrames) && (
        <CaptionScrim
          band={layout.captions}
          ink={bible.captions.stroke_color}
          opacity={scrimOpacity}
        />
      )}
      {!isDedicatedCard && inOwnSpan(frame, scene.durationFrames) && (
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
  const frame = useCurrentFrame();
  const ranges = React.useMemo(() => speakingRanges(plan, fps), [plan, fps]);
  const spans = React.useMemo(() => sequenceSpans(plan.scenes, fps), [plan.scenes, fps]);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {plan.world && <WorldView plan={plan.world} frame={frame} width={plan.width} height={plan.height} clear={worldClear(plan.styleBible ?? DEFAULT_STYLE_BIBLE, plan)} {...finishOf(plan)} {...peopleOf(plan)} />}
      {plan.scenes.map((s, i) => {
        const span = spans[i]!;
        return (
          <Sequence key={s.id} from={span.from} durationInFrames={span.duration} name={`${s.id} ${s.template}`}>
            <SceneView scene={s} plan={plan} enter={span.enter} exit={span.exit} before={plan.scenes[i - 1]} after={plan.scenes[i + 1]} {...(s.continuesShot && i > 0 ? { joined: plan.scenes[i - 1]! } : {})} />
            {s.audioSrc && (
              <Sequence durationInFrames={s.durationFrames} layout="none">
                <Audio src={staticFile(s.audioSrc)} />
              </Sequence>
            )}
          </Sequence>
        );
      })}
      {plan.sfxVolume > 0 &&
        plan.sfx.map((c, i) => (
          <Sequence key={`sfx${i}`} from={c.frame} durationInFrames={Math.max(1, Math.round(fps * (c.seconds ?? 0.6)))} name={`sfx ${c.name}`}>
            <Audio src={staticFile(`sfx/${c.name}.wav`)} volume={c.seconds === undefined ? plan.sfxVolume : f => plan.sfxVolume * cueVolume(f, Math.round(fps * c.seconds!), c.volume)} />
          </Sequence>
        ))}
      {plan.sfxVolume > 0 &&
        plan.loops?.map((l, i) => (
          <Sequence key={`loop${i}`} from={l.from} durationInFrames={Math.max(1, l.to - l.from)} name={`loop ${l.name}`}>
            <Audio src={staticFile(`sfx/${l.name}.wav`)} loop loopVolumeCurveBehavior="extend"
              volume={f => duckedVolume(f + l.from, plan.sfxVolume * levelAt(l.levels, f + l.from), ranges, (plan.styleBible ?? DEFAULT_STYLE_BIBLE).world.sound.under_voice)} />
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
