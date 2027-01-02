# Design

## Context

See proposal.md for why. What exists: `continuesShot` joins scenes of one place by easing from the last camera pose (`joinedPose`). Moving transitions already draw two scenes at once for a few frames (`sequenceSpans`), and `camera_carry` already adds a surge to both cameras (`carryShift`).

## Goals / Non-Goals

**Goals:** any existing set in one shot; nothing changes for scripts without the new fields.

**Non-Goals:** several sets in one 3D scene, digging or flooding these sets, maps and machine views inside a one-take.

## Decisions

**1. Two pictures and a mask, not one big world.** Each place keeps its own canvas, and both are drawn during the passage only. Placing all sets in one 3D scene would mix their light, weather and era, and load everything for the whole video.

**2. A passage is planned on its scene, timed in frames** (`src/render/passages.ts`), and `sequenceSpans` lets both scenes overlap for it, as it does for moving transitions.

**3. One function gives the camera on both sides.** `travel` in `remotion/lib/passage.ts` returns how far the camera has come, and how far it still has to go, at a moment before or after the change. The outgoing camera gathers speed before its scene ends, the incoming one starts at that speed and brakes. Both use one curve, so speed can't jump, and a test holds it to that.

**4. The doorway is a shape in the first place.** Its four corners are projected with the outgoing camera each frame, and the next scene is clipped to them. The outgoing camera flies at the middle of the opening, and the incoming field of view starts as the outgoing one. A dark opening with a frame is added to the first place as a real 3D thing for as long as the shot is there, so people pass in front of it and it never pops in. The next place lights up inside it.

**5. The others are drawn close to the lens, out of focus.** A thing that close is a soft dark shape in a real film as well.

**6. `oneTake` is in the script.** Rules for endings, 16:9 and cuts need to know without reading the brief.

## Risks / Trade-offs

- [Camera flies through people or walls] → the move is short and straight at the opening; stills before, during and after every passage are on the review sheet.
- [Render time] → two places are drawn for under a second per passage; measure the sample.
- [Every passage looks the same] → four kinds, and validation warns when one is used three times in a row.
