# Design

## Context

- `WorldView.tsx` draws everything from `worldAt(plan, frame)`. Colours are flat; land and river are meshes made from `terrain.ts`.
- The realistic look already has surface patterns (wood, bark, metal, stone, plaster, weave), tree pictures, puffs, streaks and weather. `RealisticSea` is one flat, solid plane, and `RealisticGrass` and `RealisticGround` stay at height 0. A world has banks, floods, holes and a slice, so these three cannot be used as they are; their noise and wave code can.
- `realisticSurface` picks its variation from an object's place in the scene tree. In a world, things appear and break, which would change that place in mid-video.
- Sounds are made by ffmpeg recipes in `src/render/sfx.ts`. `Short.tsx` cuts every one at 0.6 s and there is no way to loop.
- `plan.blockout` is always `true`. QA fails on it.
- The project has no music track.
- The draft bridge measures 66–67 ms a frame, a figure the browser's refresh rate may be holding up.

## Goals / Non-Goals

**Goals:** the bridge video ready to publish; one set of world surfaces that later places reuse.

**Non-Goals:** real water or cloth physics; matching the reference reels' own scenery; a second set of sizes or timings for the finished look.

## Decisions

**1. Draw differently, plan the same.** The finished parts live in `remotion/three/world/real/` and take the same state as the plain ones. `WorldView` picks one set. The plan, camera and checks do not know which. This keeps the approved story and camera safe.

**2. `draft`, not `look`.** `look: illustrated` means drawn characters elsewhere, which a world does not have. A yes/no on the world says exactly what it does. `blockout` in the plan becomes `draft`.

**3. Own land and water, shared noise.** Land keeps the mesh from `terrain.ts` and gets a ground shader that mixes grass, soil, mud and rock by height, slope, distance to water and `pits`. The river keeps its sheet, with colour by depth, moving ripples, reflected sky and foam where depth is near zero. Foam round things comes from a short list of their outlines. *Alternative:* extend `RealisticSea`; it has no notion of depth or a moving edge, and changing it risks ordinary videos.

**4. Fixed seeds by id.** World surfaces take their variation from a thing's `id` and piece number, never from the scene tree.

**5. Plants by distance.** Near the camera: grass blades and leafy bushes on the ground's real height. Middle: tree pictures on crossed cards, as single cards look flat from the 32° reveal. Far: hills and forest in the sky picture. Positions are fixed for the whole video and size fades with distance, so nothing pops.

**6. Holes change the ground, not its colour.** `terrain.ts` gives pits steeper, uneven sides, and a hand-dug hole gains a soil pile. Feet, footings and the camera read the same height, so their tests run again.

**7. The worker keeps the approved shape.** Only surfaces change: cloth, leather, a shiny hat, skin. No new face detail.

**8. Sounds are made, then judged by ear.** Recipes in `worldSfx.ts`, next to `sfx.ts`, follow the project's current way: no download and no licence question. `sounds.ts` maps each action and material to a sound; two or three variants and a small pitch change avoid repeats. The assistant cannot hear, so it checks timing, length and loudness and the owner judges the rest. If a sound seems fake, a CC0 recording is proposed for that one sound, and is downloaded only after the owner agrees.

**9. Loops are planned as spans.** The plan lists `{ name, from, to, volume over time }`. A loop is made without a seam and longer than any gap in it. Levels, including the level under the voice, sit in `world.sound` in the style bible.

**10. First look before everything.** Four stills of the bridge go to the owner before the remaining things are drawn: log and worker at midday, the dry wall box in the slice, the flood, the final reveal. If the style is wrong, little is lost.

## Risks / Trade-offs

- [Too slow on CPU] → Measure after the first look, with real render time as well as the frame timer. Cut far plants, shadow size and blade count, in that order.
- [Good stills, flickering video] → Every gate after the first is a clip. A test compares frames drawn out of order.
- [Clear water in the slice hides or tints the footing] → One of the four first stills is exactly this case.
- [Card trees look flat from above] → The reveal is another of the four. If they do, near trees get a low solid crown.
- [Made sounds seem cheap, above all wood and hammering] → The owner hears a sound sheet before the full mix.
- [Steeper holes break stances or footings] → Existing world tests, plus the worker clip rendered again.
- [Too bright and washed out] → Keep the owner's low bloom and glow settings.

## Open Questions

- Exact levels of the loops and effects under the voice: set with the owner at task 5.4.

## Measurements

- Quick frame timer, frames 60, 560, 900, 1300, 1560: 86–92 ms finished, against 66–67 ms as a draft (1.3–1.4×).
- Whole bridge, 40 s: 114 s to render finished. The draft's whole render was not timed before the change; task 6.1 compares both.
- Frames 120, 560 and 960 were the same alone and in sequence. Frame 1420 was not, because the water sheet was kept in 2 mm steps but built at the exact height; after the fix 470, 780, 1360 and 1420 matched.
- The bridge's girders were made thinner and raised, as they hung in the water.
- Sound of the bridge while someone speaks: voice −16.5 dB, effects −27.2 dB, loops −32.9 dB on average (before mastering). Effects come nearest to the voice at the splash (6.4 s) and the pump (19.8 s).
- With its sound the bridge still renders in 114 s.
- Render time, draft against finished, in turns on a busy computer: 133/274 s and 111/228 s, about 2.1×. The ground was most of the extra; it is now drawn last and works out stones and rock only where they show, with the same picture. The owner accepted the time.
