# Design

## Context

- Nearly all ordinary surfaces go through `SurfaceMaterial` (`remotion/three/materials.tsx`). Landscapes and sky are in `Environments.tsx`, water in `Water3D.tsx`, effects in `Vfx3D.tsx`. All read flags from `RenderStyleContext`.
- The good shaders sit inside single views: `cutawayMaterials.ts` (ground, water, plants, sky, weathered metal and concrete), `volcanoMaterials.ts` (land, billowing puffs) and `fireworksMaterials.ts` (wood, paper, grass, night sky, city, smoke, embers).
- Some objects build their own materials instead: vehicle interiors, space, underwater, anatomy, documents, and parts of props, set pieces, animals and environments.
- `src/script/autoCamera.ts` already picks a camera from the story for ordinary scenes. It leaves `machine` and `model` scenes on `dolly-in`; realistic views aim their own `shots`.
- Those views work in metres scaled for the engineering stage and light themselves. Ordinary scenes use world units (about 1 m), Three.js lights, shadows, fog and depth of field.
- Style bibles belong to a channel, so a flag there alone would also change old videos when they are rendered again.

## Goals / Non-Goals

**Goals:** one switch per video; one set of shaders shared by views and ordinary scenes; no change to a video without the switch; a fixed way to add a subject.

**Non-Goals:** realistic people; full realistic views for the rest of the library; remaking old videos; changing maps, infographics, captions or the outro.

## Decisions

**1. The look is stored on the video.** `look` in the channel's style bible is only the default for new videos. `new-video` writes `Look:` to `brief.md`, and `script.json` carries `look`. *Alternative:* a style-bible flag only; rejected because it changes old videos.

**2. A look, not a third shading mode.** `RenderStyleConfig` gains `look`; realistic uses the `pbr` path. Many places test `shadingMode === "pbr"`, and a third value would silently turn those off.

**3. Extend the standard lit materials, don't replace them.** The shared surfaces add world-space noise for colour, grain, wear and roughness to `meshStandardMaterial` through `onBeforeCompile`, as `weathered` already does. Lights, shadows, fog and blur then keep working. *Alternative:* the views' self-lit shaders everywhere; rejected because they ignore scene lamps and shadows. Self-lit shaders stay for sky, far city, smoke and fire.

**4. Move shared GLSL out, then reuse it.** Noise, wood, paper, grass, city, sky and puffs move to `remotion/three/realistic/`. The four views import them from there. Each move must leave the reference stills unchanged, so moving and changing never happen in one step.

**5. Scripts keep the same words.** `ground.kind`, `backdrop`, `weather`, `lighting` and `vfx.kind` keep their meaning; only the drawing changes. Roles learn no second vocabulary.

**6. People: match the light only.** Ambient and key tint, a rim from the scene's light, and a contact shadow. A minimum face brightness keeps expressions readable.

**7. Coverage is data.** Library entries gain `realisticView` naming the script block to use (`fireworks`, `volcano`, `section`, `works`). The catalogue, validation and planning all read it.

**8. Own materials move to the shared one.** A test lists every object kind and fails for any that bypasses the realistic surfaces. Real light sources, screens and printed pictures are listed exceptions.

**9. One camera chooser.** `autoCamera.ts` is extended to model scenes and realistic views, using moves that already keep subjects and labels framed. It keeps the existing limits on variety and impact moves. A camera the script sets is never changed.

**10. The default flips last.** Work is reviewed on fixtures with `look: "realistic"`. Channels switch only after the owner approves the stills, so the pipeline stays usable meanwhile.

## Risks / Trade-offs

- [The shared look falls short of the special views] → The first-look gate compares both side by side before the rest is built. The per-subject step covers main subjects.
- [Drawn people look pasted on] → One first-look still has a person at night and one by day. If the owner dislikes it, stop and revisit decision 6.
- [Slower renders] → Benchmark in both looks with a 2× limit; noise detail drops with distance.
- [Blocky set pieces stay blocky under better surfaces] → Realistic surfaces also round edges and drop ink lines; the scene review sends remaining stand-ins back.
- [Conflicts with unmerged edits on `dev`] → Start only after `realistic-fireworks-view` and those edits are merged.

## Migration Plan

Merge the fireworks change, build behind `look`, get approval, then set the channel defaults. To roll back, set the channel's `look` to `illustrated`; videos already made keep the look they recorded.
