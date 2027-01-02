# Proposal

## Why

One-take videos can only be vertical, so every 16:9 video has to use separate scenes. The owner wants one-takes for any story, in 9:16 and 16:9, indoors and outdoors. Screen shape is the smallest part of that and everything built later needs it, so it comes first.

## What Changes

- A script with a `world` may be 16:9. It is framed for the wide screen: subjects sit above the wide caption band and inside its own margins.
- A 16:9 one-take ends on its last picture, like a vertical one. Other 16:9 videos still need an outro.
- `npm run new-video` accepts `--camera one-take` and `one-take-cuts` with `--format 16:9`, and gives such a video the same limits as a vertical one when no length is passed.
- `/make-video` offers the usual three camera options for 16:9 videos, and no longer offers to turn the video vertical.
- Land, water, plants, shadows and rain reach the sides of the wide picture.
- The thumbnail and the review sheet of a 16:9 one-take are wide.

Existing videos do not render differently: a vertical one-take keeps its exact camera and picture, and videos with separate scenes are not touched.

Not in this change: indoor places and other new settings. They are the next steps of `docs/superpowers/specs/2026-12-31-universal-one-take-design.md`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `living-world`: a world may be 16:9; its framing, ending and edges follow the screen shape.
- `camera-style-choice`: one-take styles are offered for both screen shapes.

## Impact

- Camera framing: `remotion/lib/world/views.ts`, and its callers in `src/script/worldChecks.ts`, `src/render/plan.ts`, `src/cli/video.ts`, `remotion/Short.tsx` and `remotion/Thumbnail.tsx`
- Rules: `src/script/worldChecks.ts`, `src/script/checks.ts`, `src/cli/validate.ts`, `src/cli/new-video.ts`
- Picture: `remotion/three/world/` where something is sized for a narrow frame
- Instructions: the make-video skill and command, and the scriptwriter, world-director and scene-reviewer roles
- Docs: `README.md`, `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`
- No new dependencies or downloads
