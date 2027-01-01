# Visual, Motion & Audio Style Guide

Human-readable companion to [`channels/<id>/style_bible.yaml`](../channels/<id>/style_bible.yaml). **Never hardcode numbers from this guide in code** — always read `channels/<id>/style_bible.yaml`.

Rock colours (`rock_*`) come from the channel style bible, and each rock has its own pattern (sandstone dots, limestone blocks, shale dashes, basalt chevrons, granite crosses) so that none rests on colour alone. P waves use `wave_p`, S waves `wave_s`.

## 1. Canvas & Safe Zones (9:16 Vertical & 16:9 Landscape)
- **9:16 Vertical (default, `"short-9x16"`):**
  - **Canvas:** `1080×1920`, animated and exported at `30 fps`.
  - **UI Safe Zones:** Never place captions, labels, or focal faces inside the **bottom 20%** (`y > 1536`), **right 12%** (`x > 950`), or **top 8%** (`y < 154`).
  - **Full-Bleed Foreground:** Keep focal action between `y = 340..1300`, **but always continue perspective ground, waves, shadows, or silhouettes down to `y = 1920`** — never leave a flat empty lower-third slab.
- **16:9 Landscape (`"landscape-16x9"`):**
  - **Canvas:** `1920×1080` at `30 fps` (defaults in `src/config/styleBible.ts`; overridable per channel under `formats.landscape-16x9`).
  - **Title-Safe Margins:** `top: 5%`, `bottom: 8%`, `left/right: 4%`. Captions sit in the lower band (`position_y_pct: 0.86`) over a soft dark gradient scrim; keep the bottom ~14% and top headline band (`y = 60..220`) visually calm.
  - **Wide Staging:** Compose wide from the start (SVG `viewBox="0 0 1920 1080"`, characters on thirds with looking room; never stretched or pillarboxed 9:16 art).

## 2. Color & Line Discipline
- **Do:** Use 60% low-saturation atmospheric backdrop, 30% cohesive midground, and 10% vivid hero accent.
- **Don't:** Never use pure `#000000` or pure `#FFFFFF` on character/art palettes (use `#1D1D1F` ink and `#F7F4EC` warm off-white).
- **Line Weights:** `7px` outer silhouette, `3.5px` interior details, `none` on distant background silhouettes (`layer-bg`).
- **Light & Shadow:** Top-left key light; soft `multiply` cast shadows at `20%` opacity.

## 3. Motion & Easing
- **Do:** Use `ease_in`, `ease_out`, `ease_in_out`, `back`, `elastic`, or `bounce` (`remotion/lib/easing.ts`). Move heads, hands, and props along gentle arcs (`arcPoint`).
- **Don't:** **Linear motion is banned** unless explicitly flagged `{ mechanical: true }` (e.g., spinning gears or conveyor belts).
- **Timing Rhythm (`timing_frames`, at 30 fps = `canvas.fps`; older bibles with `timing_frames_at_24fps` still load as 24 fps):**
  - Anticipation: `4–8f` · Action: `3–8f` · Overshoot/settle: `5–10f` · Text pop: `9f` (`0 → 110% → 100%`) · Transitions: `≤ 12f`.
- **Alive Layer:** When characters appear, blinks (`2–5s` + 15% double blink), breathing (`1.5% / 3.5s`), eye darts (`1.5–4s`), moving holds (`max_static_s = 1.0s`), and 2–3 frame secondary-chain lag are always on unless `[freeze]`.
- **Clothes and hair (`acting.cloth_sway`):** skirts, robes, capes, aprons, scarves and long hair trail the character's movement, with a light breeze when the scene has no enclosure. `1` = normal, `0` = off.

## 3b. Infographics (`infographics`)
Infographic scene templates (`data-chart`, `pictogram`, `gauge`, `ranking-race`, `process-flow`, `stat-pop`, `timeline`, the comparison cards) take their whole look from the channel's `infographics:` section:
- **Color:** `series_palette` (3–6 series colors, in order; a series' own `color` still overrides), `positive` / `negative`, `card` (`fill`, `ink`, `muted`, `radius`) and the stage `backdrop` gradient.
- **Depth stage:** `depth` (0 = flat, 1 = full parallax), `drift_pct_per_s` (slow never-still drift), `mid_layer` (soft noise layer), `sweep` (light sweep across a card on its reveal).
- **Motion timing** (frames at `canvas.fps`): `stagger_frames` between element entrances, `enter_frames` per entrance, `count_up_frames` for numbers, `exit_frames` before the scene ends (0 = no exit), and `spring.enter` / `spring.pop` presets.
- **Legibility:** `min_icon_px` — pictogram icons fitted smaller than this make `npm run validate` warn.
- **Do:** land each bar, event or step on the word that names it (`atWord`). **Don't:** put an infographic template on a beat that has no number, comparison, sequence or place to show; infographic templates always draw, so a plain story beat should use a non-infographic template and let the 3D scene carry it.

## 3c. Engineering Scenes (`scene3d.machine`, `scene3d.model`)
- **Illustrated realism:** real proportions from the fact sheet, material colours per part, ink edges, hatched cut faces, a light studio stage with a grid.
- **Layered:** the voice stays plain; names and figures go on screen as labels.
- **Honest:** every number is sourced or computed; slowed, enlarged and typical values are noted on screen.
- Name a few parts at a time, explode a few parts in 9:16, keep a narrated stroke on screen (about 5 rpm) and use `shownRpm` 20 (a full cycle in 6 s) only to show the whole cycle. The QA never-still gate skips these scenes.
- Colours, label limits and reading speed come from `engineering:` in the style bible.
- **Electrical colours** (`wire_live`, `wire_neutral`, `wire_earth`, `current_marker`, `pole_north`, `pole_south`, `charge_positive`, `charge_negative`) stay the same in every video and stay apart for colour-blind viewers; shape and movement repeat their meaning. Only home wire insulation follows a region.
- **Structure colours:** `force_pull` (blue, arrows apart) and `force_push` (orange, arrows together) stay the same in every video. Building materials are `concrete`, `reinforcing-steel`, `brick`, `timber`, `glass`, `soil` and `water`; keep them apart under colour-deficiency simulation (`tests/remotion/civil-colours.test.ts`).
- **Models** use the same stage, sized to fill the frame with a round grid square. Start from the whole thing, then cut or single out one part; explode only a model with a few parts. Anything that cannot be computed is marked "Illustrative" on screen.

## 4. Pacing & Camera
- Visual change every **1.5–3.0 s** (cut, camera move, reveal, or caption beat).
- Motion active on **Frame 1** of the hook (`≤ 2 s`); include a mid-video **re-hook at 40–55%**.
- **Shots (reference camera style):** shots average **2.5–3.5 s** (`pacing.shot_avg_s`); one moving shot may run up to **13 s** (`shot_max_s`) while characters act in it; a static shot never runs past 3 s. About **6** camera moves per video (`camera.max_move_kinds_per_video`): ground follow, drone glide, slow push-in, slow orbit, pull-back, prop close-up.
- **Push speed:** push-ins grow the subject **8 %/s** steadily; the final reveal push **20 %/s** (`camera.push_speed_pct_per_s`, `"pushSpeed": "payoff"`).
- **Low, wide camera (outdoors only for wide lens & `WIDE`):** eye-level moves sit at chest height (`camera.eye_level_height`, 1.7). Both `shot: "WIDE"` and the `+8°` wider lens (`camera.fov_widen_deg`) apply **only to outdoor environments** (`enclosure.type: "open"` or omitted); indoor rooms (`enclosure.type: "room"`) use `MS`, `CU`, or `ECU` with a normal focal length (`fovWiden = 0`, and the renderer clamps indoor `WIDE` to `MS`). Inside vehicles use only `CU` or `ECU`. Stressed words get a subtle lens punch-in (`camera.emphasis_punch: true`).
- **Cuts:** a **5-frame quick dissolve** by default (`transitions.default: quick_dissolve`); `camera_carry` (camera-carried move under an 8-frame blur dissolve) between places; hard cuts only for shocks; at most **2** showy transitions (`transitions.max_showy`) and **3** emotional ones (`transitions.max_emotional`, such as `memory_fade` or `color_drain`, only where the story's feeling turns) per video.
- **Never-still frame:** every camera creeps **2.5 %/s** of its distance even on a hold (`camera.min_drift_pct_per_s`); QA fails above **5 %** frozen frames (`pacing.max_static_frame_pct`, ffmpeg freezedetect); the outro and engine scenes are not counted.
- **Depth & glow:** depth of field on close-ups (`render_flags.depth_of_field`, `dof_strength` 0.35), a subtle bloom only on real light sources (`bloom`, `bloom_strength` 0.02, `bloom_threshold` 1.25, so white cloth, flags and paper never glow); practical-light halos, beams and light pools at 18 % strength (`practical_glow` 0.18). Keep glow low: the owner found the brighter look too glowy. Set `depth_of_field`/`bloom` to `false` on slow machines.
- **Look (`render_flags.look`):** the look new videos get, `realistic` (every channel's default) or `illustrated`; each video records its own (`Look:` in `brief.md`). Realistic ignores `ink_outlines` on 3D objects, keeps the glow limits above, and draws 2D people in their illustrated design with thinner lines, lit by the scene (3D people are realistic too).
- **Finish (`render_flags.finish`, `finish_3d`):** the finish new realistic videos get, `cinematic` (every channel's default, new channels included) or `standard`; each video records its own (`Finish:` in `brief.md`). `finish_3d` holds how strong and wide the glow is, the mirror picture, light beams, ground detail, and one film grade for each lighting mood. Calm water, hard ground in rain, puddles in earth, and polished floors mirror the scene; grass, sand and the floors of palm and mud-brick houses do not. A standard video never reads it. Keep glow and beams low.
- **Characters (`render_flags.characters`, `people_3d`):** how people in new realistic videos are drawn, `3d` (every channel's default) or `2d`; each video records its own (`Characters:` in `brief.md`). `people_3d` holds the region that faces without settings come from (`heritage`, `varied` by default), how strong their expressions are, and their size and render-time limits.
- **3D diorama shading & lighting (`render_flags`):** `shading_mode` (`pbr` default for stylized physically-based surfaces with synchronized procedural albedo-variation, normal, roughness, and AO maps, clearcoat/sheen physical accents on glazed/reflective/textile kinds, mood- & enclosure-aware offline PMREM reflections, and shot-scaled soft shadows — or `toon` for legacy 3-band cel shading), `ink_outlines` (`subtle` default for light creases on 3D geometry without heavy black hulls, `off` for clean 3D edges, or `toon` for full inverted-hull silhouettes — 2D characters always keep their illustrated line work), `contact_shadows` (`true` default for lightweight round/rect grounding decals under furniture, props, set pieces and characters), `world_uv_scale` (`true` default to scale procedural UVs by physical meters), `camera_relative_rim` (`true` default to keep rim lighting opposite the active camera), `glb_harmonize` (`true` default to clamp imported CC0 `.glb` roughness/metalness into the stylized-PBR range), `architectural_trim` (`true` default for automatic room baseboards, crown molding, and casings), `surface_wear` (`0.65` default for era-driven patina), and opt-in `ambient_occlusion` (`false` default for CPU render speed; when `true`, runs half-resolution crevice GTAO at `ao_intensity`).
- **Living worlds (`world:` in the style bible):** `finish` holds the colours of the realistic daylight look; `colours` is for drafts, marks and tools; `sound` sets how loud each group of sounds is, how it fades with distance, and how far the background drops under the voice.
- **Show the word:** key nouns get an in-world close-up (`prop-ecu` / `macro-prop-orbit`) on their word.
- **Read the document:** when the story turns on something written (a pardon, letter, law, contract, headline, telegram, text message, ID, receipt), zoom in so the viewer can read it (`scene3d.docReveal`). The document is a real 3D object with legible text, filling about 82 % of the frame width above the captions; key lines ink on the words that say them and a stamp slams on its word. A paper the holder is already showing us is fully written from the start; cross a line out or stamp it on its word instead. Sizes and timings come from `document_reveal` in the style bible. At most 2 per video.
- **Dancing:** always the smooth `dance` action, never `shake_panic` or `hop`.
- **Real shapes:** use the sculpted shoe, drum, grain, crocodile, desk and screen instead of boxes and cylinders (`docs/SCRIPT_SYNTAX.md`).
- **Sets & Object-to-Action Staging:** at least **8** set items in every non-ECU 3D scene (`staging.min_set_items`). Every action that uses an object (`sit_type`, `sit_write`, `sit_read`, `work_tool`, `slam_desk`, `sign_law`) must have the actual 3D object (desk, computer/CRT, keyboard/mouse, documents, tools) staged directly in front of the character's hands — never behind their back or mimed in thin air.
- **Camera Rate Limit:** Maximum **1** `shake` or `whip_pan` per 10 seconds, on real impacts only (`camera.max_shakes_or_whips_per_10s`, `rateLimitCameraEvents`); `camera.impact_moves` are warned on.
- **Accessibility:** Maximum **3** flashes per second (`maxFlashesInAnySecond`).

## 5. Captions & Audio
- **Captions:** `Poppins Black` (free Google Font), `≤ 5` words on screen, mid-screen (`y = 62%`), `8px` dark stroke, `*keyword*` + active-word highlight in `#FFE14D`. In one-take videos only marked words are coloured: key words yellow, `[danger]*word*` red, `[water]*word*` blue (`captions.highlight_color`, `danger_color`, `water_color`); one coloured group at a time.
- **Outro CTA:** Smooth ~72% dark-opacity backdrop with edge vignette and warm radial spotlight behind the CTA and channel logo, paired with illustrated Like/Share/Bell micro-badges, a 3D-gloss Follow pill with animated pointer tap and dual click-burst shockwaves, a glowing channel logo halo, and deterministic kinetic VFX (subtle rotating rays, twinkling 4-point sparkles, drifting light motes) styled exclusively from `channels/<id>/style_bible.yaml` and `channels/<id>/channel.json`.
- **Audio:** Locked TTS profile + `channels/<id>/pronunciation.yaml`, broadcast voice chain (`80 Hz` HPF, `250 Hz` mud cut, `4 kHz` presence lift, de-ess, `3.5:1` comp, limiter, silence gap trim `> 0.3s`), SFX `1` frame early with `≥ 90 Hz` low-cut & variant pitch rotation, sidechain music ducking (`-25` to `-18 dB`), two-pass `loudnorm` to **`-14 LUFS` / `-1 dBTP` @ `48 kHz`**.
