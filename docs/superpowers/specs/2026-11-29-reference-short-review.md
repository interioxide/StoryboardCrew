# Reference Review: "The Burglar Who Only Moved Furniture" (YouTube Short nzbkkEZFM8g)

**Date:** 2026-11-29 · **Purpose:** the owner wants every video to reach this production level. This file records what the reference does, how far our renderer is from it, and what to add to `plans/2026-11-29-3d-polish-acting-camera.md`.

**How it was reviewed:** 58.4 s, 720×1280. 18 frames sampled at 0.3–57.8 s. Frame-difference analysis every 0.2 s (291 samples, 36×64 luma/RGB mean absolute difference).

> We match the *craft* (pacing, framing, lighting, acting), not the creator's characters or designs. Our cast, sets and look stay our own.

## 1. What the reference does

### Look
- **Fully 2D illustrated**, not 3D. The backgrounds are detailed drawn rooms in true perspective (siding, wallpaper pattern, checker tile, rug, curtains). Depth comes from drawing, light and camera, not geometry.
- **Uniform ink line** on everything: characters, furniture, props and walls share one dark line weight.
- **Dense set dressing that tells the story:** posters, calendar, wall phone, lamp, plant, pumpkin, sticky notes ("DON'T MOVE!", "STAY."), a "FOR SALE 50% OFF" sign. The same props recur across scenes, which makes the world feel continuous.
- **Few, large characters:** simple round white heads, bean bodies, thin bendy limbs. A character fills **50–90 % of frame height** in most shots (18 s, 21 s, 49 s, 54 s).

### Light and colour
- **Mood grading per beat:** night scenes are washed blue-violet; day interiors are warm yellow.
- **Practical lights:** a flashlight cone on the rug (4 s), lamp glow (25 s), warm light under the door (34 s), a headlamp glint (39 s), and a moon.
- **Rim and bounce light on characters:** cool rim at night, warm on the side facing a lamp. Characters sit inside the light, not pasted on top.
- **Emotion colour overlays:** a red face flush plus a sweat drop for panic (15 s).
- **Shallow depth of field** on close-ups: the 54 s key shot has a soft background.

### Camera and editing
- **The frame is never still:** 0 of 291 samples were static, and the median frame-to-frame change is 27/255. Something always moves: a slow push, a pan or a character.
- **A new shot about every 2.5–3 s** (~20 shot changes in 58 s), using **hard cuts and cross-dissolves** (9 s shows a dissolve from living room to kitchen).
- **Varied angles, each motivated by the story:**
  - Eye-level wide (6 s)
  - Top-down bird's-eye (29 s bed, 44 s couch)
  - POV from the bed toward a 3:00 clock (34 s)
  - Foreground close-up with a background character (18–21 s, cop in front, dad behind: depth staging)
  - Extreme close-up on a prop (54 s key)
  - Slight Dutch tilt (4 s)
- **Subject always in the upper 2/3**, with captions in the open lower-middle.

### Acting
- **Line of action and full-body poses:** the burglar crouches and sneaks (0–4 s), leans into a chair (4 s), and lounges smugly on the couch (57 s).
- **Readable faces:** half-lidded eyes, one raised eyebrow, a smug crooked smile, wide worried eyes behind glasses, a sweat drop, a closed-eye happy smile.
- **Gestures on the line:** a head scratch on "inch?" (21 s), and holding the key up on "key." (54 s).
- **Props held naturally:** mug, baseball bat, broom, key, phone.
- A **recurring side character** (the cat) reacts in several scenes.

### Captions
- 1–2 words on screen, white heavy sans with a dark stroke, at ~70 % height. Our style bible (Montserrat Black, stroke 8, y 0.62, ≤3 words in plan.ts) is already close.

## 2. Gap to our renders

| Reference trait | Ours today (Singapore video) | Gap |
|---|---|---|
| Rich drawn sets with story props | Procedural boxes, ~3–8 parts per scene, big empty floors | **Large** |
| Uniform ink line on everything | Characters and boxes only | Planned (Task 3) |
| Cel / illustrated shading, mood grade | PBR plastic look, no grade | **Large** |
| Practical lights, rim light, emotion overlays | None | **Large** |
| Characters 50–90 % frame height | ~20–35 % | **Large** (Task 13 helps) |
| New shot every 2.5–3 s, never-static frame | 1 move per 3–6 s scene | Planned (Tasks 14, 15) |
| Top-down, POV, foreground depth staging, ECU on prop | Fixed presets, no POV, no foreground layer | Medium |
| Bendy limbs, line of action, squash | Rigid rounded-rect limbs | **Large** |
| Expressive faces + FX (sweat, flush) | Dot eyes, 3 mouths; `fx` field exists but is not drawn in 3D | Medium (Tasks 6–9) |
| Dissolves between scenes | Whoosh transition overlay | Small |
| Recurring props and side characters | Props change per scene | Medium (art-director rules) |

## 3. Additions to the implementation plan

Added as **Phase E** (it runs after Phase A and before Phases B–C, because it changes the materials that Tasks 6–9 draw with):

- **R1 Toon/illustrated shading:** `MeshToonMaterial` with a 3-step gradient map for all environment, prop and set-piece meshes, replacing PBR. The ink outlines (Task 3) and the RoomEnvironment IBL (Task 1) stay; IBL intensity drops to ≤0.25 under toon.
- **R2 Mood colour grade and practical lights:** `scene3d.practicals: [{type: "lamp"|"flashlight"|"window"|"door-crack"|"screen", pos, color, target?}]` (max 4), each rendering a light plus a soft additive glow sprite or cone. The mood grade is a full-frame CSS overlay with a multiply/soft-light tint from `LIGHTING`.
- **R3 Character rim light and emotion overlays:** a back-facing rim ink stroke tinted by mood. Draw the existing `fx` field in 3D (`sweat_drop`, `blush`, `anger_vein`, `shock_lines`, `gloom_lines`, `question_mark`, `exclamation`, `lightbulb`, `sparkles`, `tears`), plus a new `face_flush` overlay.
- **R4 Bendy (rubber-hose) limbs:** limbs drawn as a quadratic curve (shoulder → elbow control point → hand) with ink stroke and round caps instead of two rigid rectangles; legs the same. A `lineOfAction` torso bend (−0.25..0.25) per action. This replaces the rigid parts in `Character2D3D.tsx`, keeping the same `ActorPose2D3D` angles as input.
- **R5 Set-dressing kit:** 30 reusable outlined dressing props (sofa, armchair, lamp, floor lamp, plant, frame/poster, calendar, wall phone, fridge, counter, bed, nightstand, clock, rug, window with curtains, door, desk, chair, bookshelf, TV, mug, pumpkin, sticky note with text, sign with text, fence, bush, car, streetlight, trash can, crate). Exposed as `scene3d.dressing: [{kind, pos, rotY?, color?, text?}]` (max 16). The art-director agent defines 2–4 **recurring props** per video in `style-bible.md`.
- **R6 Shot grammar presets:** camera enum adds `"pov"` (from a character's head toward `followTarget`), `"top-down"` (true 90° overhead), `"foreground-ots"` (near character large in the foreground and blurred when DOF is on, subject behind) and `"prop-ecu"` (ECU on a dressing item by index). Validator rule: **no shot may run longer than 3.0 s** without a cut or a camera move.
- **R7 Pacing and transitions:** `transition: "dissolve"` (12 frames) between scenes. The scene-director agent targets one shot change every 2–3 s using `scene3d.shots` (Task 14). The validator warns when any scene3d scene is longer than 3 s and has no `shots`.
- **R8 Framing target:** the main subject's height must be ≥ 45 % of frame height in MS/CU shots, and the head must sit in the upper third (extends Task 13's test: assert projected head-to-foot height ≥ 0.45 of NDC range for `shot: "MS"`).

Moved from optional to default: **depth of field (Task 16)** on CU, ECU and `foreground-ots` shots only, keeping the same ≤1.5× render-time gate.
