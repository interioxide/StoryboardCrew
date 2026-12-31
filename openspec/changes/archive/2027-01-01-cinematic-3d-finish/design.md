# Design

## Context

What exists today, by element:

| Element | Today | Gap |
|---|---|---|
| Instancing | Grass, trees, crowds, city and living-world woods are instanced or merged (`Copies` in `world/real/Plants.tsx`) | No small ground detail in ordinary scenes. `Dressing` draws each copy on its own |
| PBR textures | `realistic/surface.ts` works out colour, relief and shine per pixel for 13 patterns | Metalness and crevice shade do not follow the pattern. `RealisticEverything.tsx` guesses the surface of raw materials from metalness, for example 74 in `VehicleInteriors3D.tsx` |
| Reflections | A sky-coloured mirror in the shaders of `Sea.tsx`, `Waters.tsx`, `River.tsx`; wet asphalt lowers roughness | Nothing standing in the scene is mirrored |
| Bloom | `UnrealBloomPass` on every pixel over a threshold (`PostFx.tsx`) | A very bright white surface can pass the threshold. Living worlds and thumbnails have no post-processing |
| Volumetric light | Flat additive cards (`LightShafts3D.tsx`) and cones (`Practicals.tsx`) | Realistic rooms skip the cards (`!realRoom` in `Environments.tsx`), and the module's `practical-cone` mode is never used |
| Grading | One CSS colour layer over `Scene3D`; a separate `FILM` pass in `EngineeringPost.tsx` | No control of darks, middles and brights. Living worlds have none |

Constraints:

- A style bible belongs to a channel, so a flag there alone would change old videos.
- Frames render in any order and in parallel, so nothing may depend on an earlier frame.
- Rendering must work without a GPU and without network calls.
- The owner asked for low glow on 2026-12-07 and chose "only real lights, soft", "new videos only" and "up to about 1.5x" for this change.

## Goals / Non-Goals

**Goals:** one switch for all six; one shared post-processing chain for scenes and worlds; the standard finish stays identical to the pixel.

**Non-Goals:** realistic people; ray tracing; new script fields for aiming beams or reflections; remaking old videos; the illustrated look; the studio stage.

## Decisions

**1. The finish is stored on the video, like the look.** `new-video` writes `Finish:` from `render_flags.finish`, `script.json` carries `finish`, `buildPlan` copies it to the plan, and `RenderStyleContext` hands it to the drawing code. A missing value means `standard`. *Alternatives:* a style-bible flag only, or changing the realistic look in place. Both would change approved videos.

**2. Settings live in a new `finish_3d` block of the style bible.** It holds glow strength and reach, reflection scale and strength, beam strength, ground-detail density, and one grade per mood, all with schema defaults. The old `bloom_*` and `practical_glow` values are left alone, because standard videos still read them. `bloom: false` turns glow off for both finishes.

**3. One chain, `FinishFx`, for scenes, worlds and thumbnails.** Order: reflection image, scene with depth, crevice shading if on, light layer (glow and beams), depth of field, tone mapping, grade. `PostFx` stays untouched for standard. The scene target is multisampled, because living worlds lose the canvas's own smoothing once a composer draws them. The chain also runs in `staticMode`, where `PostFx` is skipped today.

**4. Glow is drawn from the light sources, not picked by brightness.** Light sources are drawn a second time, alone, into a small target, hidden by the scene's depth, then blurred and added. Materials that emit light are found by their emissive value. Unlit lamps, flames and sparks carry an explicit mark, since `meshBasicMaterial` is also used for eyes and lines. Readable screens and signs light the halo but the halo is not added over their face. *Alternatives:* a higher threshold cannot guarantee that white cloth stays clean; a second colour output would mean patching every shader.

**5. One mirror per frame, drawn at half size.** A mirrored camera draws the scene above the surface with a clip plane, before the main pass. The surface shaders read that image, shift it by their own wave or relief slope, soften it by roughness, and fade it with viewing angle. Shadow maps are reused, and grass, rain and dust are left out. A pure function `mirrorFor` picks the surface that fills most of the picture, or none. *Alternatives:* three's `Reflector` replaces the surface's material; screen-space reflections miss everything outside the picture, which in 9:16 is a lot. Hard ground in rain holds a film of water with puddles, earth only puddles; grass and sand soak the rain up and mirror nothing. Indoor tiles and boards are polished, except in palm and mud-brick houses.

**6. Living-world mirrors fade where water stops being flat.** The mirror sits at the still-water level. Its strength drops to the present sky reflection with wave height, speed, foam and mud. It is off when the camera is under water, and on cut faces.

**6a. One-take videos are a first-class case.** `WorldView` runs the same `FinishFx` chain and reads the same settings. Surfaces reach it through `world/finish.tsx`, which already uses `surface.ts`. Beams come from its lit things and from low-sun rays driven by `daylight(state)`. Ground detail is placed once for the whole video, keeps clear of the full camera path and every planned step, and hides where `state` digs, floods or cuts the ground. A test walks every place and thing kind.

**7. Beams are closed volumes with worked-out thickness.** Each window opening is pushed along the light's direction into a box, and each lamp or torch gives a cone. The shader finds how much of the volume the eye looks through, stops at the scene's depth, and adds slow noise for dust. Window beams use the same holes and direction as `LightIn` in `Room.tsx`, so beam and floor patch agree. *Alternative:* marching rays through the shadow map; too slow without a GPU.

**8. Low-sun rays are a screen effect.** Light is spread outward from the sun's place on screen at quarter size, using depth to know what blocks it. It runs only for low-sun and misty light, and fades as the sun leaves the picture.

**9. Surfaces stay calculated, not photographed.** Each pattern in `surface.ts` also sets metalness and crevice shade from the same values. Raw materials get a named surface through a `surface` mark on the object, and the coverage test fails for any that still rely on the guess. *Alternative:* free scanned textures. They repeat visibly on large ground, blur in close-ups, and each needs a licence entry and loading time.

**10. Ground detail is a pure function of the scene.** `groundDetail(kind, backdrop, flora, era, weather, seed, keepClear)` returns spots, and `Copies` draws them. It reuses the clear rules that grass already follows, plus actor paths and the camera's near space. `Copies` moves out of the world folder so both can use it.

**11. Repeats are grouped by drawing key.** Dressing with the same kind, colour and settings, and no moving part or text, is drawn once through instancing. Everything else keeps today's path.

**12. The grade is maths, not a lookup file.** Lift, gamma and gain, contrast, saturation and split tint, blended with `lightingTo`, `lightingWave` and world time. Neutral greys are kept neutral at both ends. It replaces the CSS layer in `Scene3D` and `FILM` in full views. The present edge darkening stays, once. The studio stage keeps `FILM`.

**13. The default flips last.** Work is seen on fixtures that ask for the finish. Channels switch only after the owner approves stills and a video.

## Risks / Trade-offs

- [Glow feels too strong] → Subtle defaults, and before/after stills are approved before anything else is built on them.
- [Mirror pass is over the time limit] → It draws only when a surface is in view. If still over, lower its size first, then leave out distant objects.
- [Sharing depth between passes fails on the software renderer] → Task 2.1 proves it there first. The fallback is a depth comparison inside the light shader.
- [Grade shifts flags, skin or uniforms] → A test with colour patches holds the allowed shift.
- [People are flat cards] → They face the main camera, so their mirror image is checked at low and high camera angles.
- [Ground detail looks like clutter] → A density setting, and none near the framed subject.
- [Standard frames change by accident] → `ref:frames` gains realistic and world fixtures before the first edit.
- [Overlap with the universal one-take plan, step 2] → Both touch `remotion/three/world/`, so do not edit them at the same time. Whichever comes second picks up the other's work: new objects get the finish through the shared surfaces, and the test in decision 6a catches any that do not.

## Migration Plan

Build behind `finish`, get approval, then set the default for both channels and new channels. To roll back, set `render_flags.finish: standard`; videos that recorded a finish keep it. Remove the `Finish:` line and the `finish` field to return one video to the standard drawing.
