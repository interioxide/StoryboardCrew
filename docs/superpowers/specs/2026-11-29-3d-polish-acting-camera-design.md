# 3D Polish, Character Acting & Cinematic Camera — Design

**Date:** 2026-11-29 · **Look chosen by owner:** Polished cartoon (keep flat 2D ink-outlined characters; give the 3D world soft light, surface detail, depth, and ink-bordered 3D objects). Free/OSS/CPU-only, no render-time network (CLAUDE.md rule 1).

## Evidence

Fresh stills of `videos/kahit-ano-tl/how-singapore-overcame-corruption-and-whether-the` (rendered from the working tree at 15% and 85% of each scene).

### Mistakes found

| # | Area | Mistake | Where seen |
|---|------|---------|-----------|
| M1 | 3D | `<ThreeCanvas shadows>` requests `PCFSoftShadowMap`, which three 0.187 removed. It logs a warning on every frame and falls back to PCF | render log |
| M2 | 3D | No image-based light (environment map), so MeshStandard surfaces read as flat plastic; scenes are lit only by a hemisphere light and 3 directional lights | all scenes |
| M3 | 3D | Character parts carry `emissiveIntensity 0.26`, so characters ignore the scene's light mood and look pasted on in night, noir and dramatic scenes | s2, s9, s11 |
| M4 | 3D | Ground textures are 256px canvases repeated over a 96×96 plane, so wood planks are ~1 m wide; the pier deck and its front face are untextured grey; the courtroom wall is flat; the stage sits on a yellow disc over a dark void | s1, s2, s4, s8 |
| M5 | 3D | Only boxes get ink edges. Cones, cylinders, spheres, trees, clouds, GLB props and non-box set-piece parts have no outline, so the line style is inconsistent | s3, s12, s4 |
| M6 | 3D | Characters stand inside or behind set-piece parts (s4: two characters cut off at the knees behind the bench) | s4 |
| M7 | Map | `countries-110m` has no Singapore, so `highlightCountries: ["Singapore"]` silently does nothing | s10 |
| M8 | Map | The `host_plus_map` template draws a hand-drawn placeholder landmass card over the real geoMap | s10 |
| M9 | 2D | Every character blinks on the same frames (`isBlinking(frame)` has no per-character offset) | all |
| M10 | 2D | Reactions blend the action but snap the expression instantly, so faces pop | s5, s8 |
| M11 | 2D | Characters always face the camera; `facing` only mirrors. Walking sideways looks like strafing | s7 |
| M12 | 2D | Eyes are fixed dots with no gaze; characters never look at each other, a prop, or the viewer on cue | s6, s8 |
| M13 | 2D | Pose changes are a plain smoothstep with no anticipation, overshoot or settle; hands are circles, so pointing doesn't read | all |
| M14 | 2D | Reactions are timed by `atPct` only, so a gasp can land away from its spoken word | all |
| M15 | 2D | Characters are identical clones (same build, height, face) | s4, s6 |
| M16 | Cam | One move per scene, always the same S-curve; no cuts inside a scene; no punch on stressed words | all |
| M17 | Cam | Framing ignores where the characters are: edge clipping (s1, s2, s7) and small figures over empty foreground floor in 9:16 (s2, s3, s9, s11) | many |
| M18 | Cam | Orbits always circle the world origin `[0,2,-0.5]`, not the subject; there is no full orbit or reveal arc | s4, s14 |
| M19 | Cam | Handheld drift is a function of scene-local time only, so every scene shakes the same way | all |

## Requirements

1. **Fix M1–M19** in the renderer; script authors get new optional fields, and existing `script.json` files keep validating and rendering.
2. **Ink-bordered 3D objects (owner request):** every opaque 3D mesh (environment, props, set pieces, GLB models, clouds, trees) gets a dark `INK` silhouette outline plus crease edges, matching the characters' ink style.
3. **Lighting:** offline PMREM `RoomEnvironment` image-based light per mood; soft PCF shadows; mood-tinted character shading; per-mood tone-mapping exposure.
4. **Textures:** world-scaled repeat (texture density in texels per metre, not per plane), 512px canvases, bump maps from the same canvas, textured pier and stage surround.
5. **Acting:** turn views (front → three-quarter → profile while walking), gaze targets, eased expression changes, anticipation/overshoot on action changes, word-timed reactions (`atWord`), per-character build variety, pointing-hand shape.
6. **Camera:** character-aware framing fit; multi-shot cuts inside one scene (`scene3d.shots`, 180° rule kept); punch-in on emphasis words; new subject-centred orbit moves (`orbit-around`, `orbit-reveal`, `arc-push`, `spiral-crane`); handheld seeded per scene.
7. **Depth of field** is optional (`scene3d.dof`), off by default, and kept only if a 9:16 render stays ≤ 1.5× the current render time.

## Non-goals

Bloom and other post-processing beyond optional DOF; 3D character meshes; Blender (removed in e149f14).

Depth of field (Task 16) was tried and reverted (2026-11-29, go/no-go): `@react-three/postprocessing` 3.2.2 + `postprocessing` 6.39.6 inside Remotion's `ThreeCanvas` rendered every frame solid black in headless renders (both the default half-float and an 8-bit framebuffer), although renders were deterministic and fast. Revisit only with a composer that renders correctly under Remotion's manual `advance()` loop.
