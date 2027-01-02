# Design

## Context

See proposal.md for why. What the code does today:

- `WorldView` already takes `width` and `height` and builds its lens from them. Camera path, events, sounds and captions don't depend on screen shape.
- `worldClear` (`remotion/lib/world/views.ts`) and `worldLens` (`src/script/worldChecks.ts`) always use the vertical canvas, margins and caption height.
- `formatStyle` (`src/config/styleBible.ts`) and `layoutFor` (`src/render/layout.ts`) already give the 16:9 canvas, margins and caption band, including a channel's own values.
- Four rules forbid a wide world: `worldErrors`, `endingErrors`, the outro rule in `src/script/checks.ts`, and `new-video`.
- The lens angle is vertical. At 50° a vertical frame sees about 29° from side to side and a wide one about 79°, so places show much more at their sides.

## Goals / Non-Goals

**Goals:** one script format and one camera for both shapes, with vertical output unchanged to the pixel.

**Non-Goals:** new settings, longer one-takes, turning one script into both shapes, infographics or maps in one-takes.

## Decisions

**1. The clear area comes from the format.** `worldClear` and `worldLens` take the video's format. For 9:16 they keep today's formula exactly. For 16:9 the clear area ends where the caption scrim starts, as worked out by `layoutFor`. Validation, planning, rendering and the thumbnail must use the same lens, or a check would approve a camera that is not the one rendered.
*Instead of:* a second set of world margins in the style bible, which would repeat values it already has.

**2. Same lens angle, with more room at the sides.** Most subjects are fitted by width, so the first wide stills had a camera about three times closer than in 9:16: a boat hid the houses and the surroundings were gone. In a wide frame the width a subject takes is therefore multiplied by the aspect, so it fills a bit over half the width.
*Instead of:* a narrower wide lens. It would flatten depth and move the camera back into trees and hills. If stills look too wide, a 16:9 angle can be added to the style bible's format block.

**3. Places are made to reach the sides by what the camera sees.** Where something is sized for the narrow frame, its reach grows with the lens's aspect, and is 1 for 9:16. Candidates are the ground's edge, shadow reach in `Sky.tsx`, the rain box in `Rain.tsx`, and the corridor kept clear of trees in `outOfSight`. Only those that fail in stills are changed. The corridor guards the line to the subject, so it must not grow to the whole wide view, which would clear away nearly every tree.

While the ground is cut open, a wide camera turned far to the side sees past the end of the cut, where nothing is drawn. `cameraPath` limits how far round it stands, by lens and tilt, and eases into the limit as the cut opens.

**4. "payoff" is allowed in 16:9 only with a world.** `endingErrors` and the outro rule get to know whether the video is a one-take: from `world` in `script.json`, or `Camera:` in `brief.md` before there is a script.

**5. Same length as vertical: about 40 seconds.** 16:9 scripts need a target length, so `new-video` writes 60 s for a wide one-take when none is passed. That target gives the same word and narration limits as a vertical video; narration is measured before its pauses are cut, so a 40 s target would reject scripts that make 40 s of video. Longer ones need stories that travel, a later step.

## Risks / Trade-offs

- [Vertical videos change] → Compare stills of the river and tsunami fixtures before and after; they must be identical.
- [Empty or repeating sides in wide shots] → Look at stills of every stop, and frames halfway through moves, in both places before the full render.
- [Slower render: more plants, water and shadow in view] → Measure seconds of work per second of video against the vertical sample. Above 1.5 times, thin out what is far to the sides.
- [Wide videos feel distant] → Judge in the owner's still review; decision 2 has the way out.
