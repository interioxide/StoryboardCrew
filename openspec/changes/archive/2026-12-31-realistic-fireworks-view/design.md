# Design

## Context

See proposal.md for motivation. The volcano view sets the pattern:

- Pure geometry and named places in `remotion/lib/model/volcanoSection.ts`; the end-pose camera solver in `volcanoCamera.ts`.
- Drawing in `remotion/three/engineering/VolcanoView.tsx`, with shaders in `volcanoMaterials.ts`.
- Chosen in `modelSubject.tsx`; it reaches the stage camera through `Subject.camera`.
- Schemas in `src/script/scriptJson.ts` and `src/script/modelFile.ts`, checks in `src/script/modelChecks.ts`, word timing in `src/render/planModel.ts`.

Constraints:

- Sizes run from a shell of some 15 cm to a burst over 100 m wide and hundreds of metres up.
- `dev` has uncommitted edits, including to `scriptJson.ts`, `src/render/sfx.ts`, `Scene3D.tsx` and `Vfx3D.tsx`. They add the `firework-burst` effect.

## Approaches

| Approach | Trade-off |
|---|---|
| **Full view like the volcano (owner's choice)** | Largest job; one consistent look, with its own camera |
| Realistic shell, mortar and burst in the normal 3D world | Smaller, but realistic objects stand in a cartoon city and the current cameras remain |
| Improve one video's script only | Cheapest, but the next fireworks video starts over |

## Goals / Non-Goals

**Decided by the owner:**
- Look: like the realistic volcano view.
- Reach: fireworks only; shared effects stay as they are.
- No cartoon operator in the fireworks scenes that prompted this.

**Goals:**
- One place, in metres, that every shot looks at.
- Aim and flight that can be tested as numbers.
- Frame time within the existing `bench:engineering` limit of 2x.

**Non-Goals:**
- Footage-level photo-realism.
- People or characters in the view.
- Rockets, fountains, firecrackers and ground displays.
- Changing or removing the `firework-burst` effect, which still suits cartoon scenes.

## Decisions

**1. A `fireworks` block on `scene3d.model`, beside `volcano`.**
It holds `show` (events), `bursts`, `shots` and `pattern` (the star layout in the open shell). Events: `open`, `lift`, `fuse`, `burst`, `glow`, `bleach`. `bursts` lists up to 8 extra shells, each with pattern, colours, position, tilt and timing. It cannot be combined with other views, `cut`, `explode`, `heat` or `zoom`. Labels are allowed, unlike the volcano's, because the parts and metals need names.

**2. A ready-made `aerial-shell` model.**
New part kinds cover the tube, casing, lift charge, fuse, burst charge and stars. The model's own `fireworks` block names them, plus the sheet values for burst height and width. The catalogue is generated as usual. Powder is only a texture: there are no fields for amounts or mixtures.

**3. One pure plan file, `remotion/lib/model/fireworksSite.ts`.**
It gives the site, cut outline, star layout, shell flight and named places: `site`, `rack`, `mortar`, `tube`, `lift`, `shell`, `fuse`, `charge`, `stars`, `pattern`, `climb`, `sky`, `display` (every burst over the city). The colour stars lie on a crate beside the rack, so their burning is part of the same place. The flight is a closed formula fitted to reach the burst height with almost no speed left. Screen time is compressed to fit the narration, but the slowing curve is kept.

**4. Bursts in closed form, drawn as instanced ribbons.**
Each star has a seeded direction, speed, burn time and colour. Air drag and gravity give its place at any time, so its trail is the same formula at slightly earlier times, worked out in the vertex shader. Hundreds of trails cost one draw call per burst. Per-segment meshes, as `firework-burst` uses, were rejected: about 300 draw calls for 30 stars. Remembered particles were rejected because frames can render in any order.

**5. Smoke reuses the volcano's lit puffs.**
The painted cloud sprites have no round edge. They take light from up to four active bursts. The puff shader moves to a shared file only if volcano reference frames stay identical; otherwise it is copied.

**6. Flash and sonic boom are light, not shapes.**
The flash is a short soft glow and a light on nearby surfaces. The sonic boom is a thin, faint shell of bent light, smooth at every size. Repeated flashes are kept to three or fewer a second for viewer safety.

**7. The camera reuses the volcano's solver.**
The solving, joining and easing maths moves into a shared file that both views call, proved by unchanged volcano tests. Places supply their own best angle. Moves: `drift`, `push`, `pull-back`, `orbit`, `descend`, `rise`, `follow` (climbs with the shell) and `hero`. Near and far planes follow the camera distance, to cover the range of sizes. Stars, fuse and casing may be drawn slightly thick in close-ups; no such size is printed.

**8. Sounds come from the plan.**
`src/render/plan.ts` turns `lift`, `burst` and `bursts` into launch and explosion sounds from the existing library, at the resolved frame. Volumes stay with the style bible.

**9. Look values come from the style bible.**
Bloom keeps the channel's low limits. Trails read as bright through contrast with the dark sky and thin white-hot cores, not a wide halo.

**10. Build in a separate git worktree.**
This keeps the uncommitted edits on `dev` out of the change. They should be committed before the two are joined.

## Risks / Trade-offs

- [Fine trails shimmer or vanish on phones] → Minimum on-screen width, checked at phone size and after video compression.
- [Extreme range of sizes breaks depth or precision] → Near and far planes follow the shot; close-up detail is drawn only when a shot looks at it.
- [Render time grows with a finale] → Cap stars per frame across all bursts, and bench an 8-burst scene.
- [Shared camera or smoke changes the volcano] → Reference frames before and after; copy instead of share if they differ.
- [Look falls short late] → Owner sees stills of the closed shell, cutaway and burst before the remaining work.
