# Proposal

## Why

`/make-video` never asks how the camera should move, and the one-take camera of the living worlds was planned as an automatic default for how-it-works videos only. The owner wants to choose it for any video, with a recommendation judged from the story they give (decided 2026-12-30).

## What Changes

- `/make-video` asks **"How should the camera move?"** with three options: **One-take**, **One-take with a few cuts**, **Separate scenes**.
- The coordinator judges the story and marks the best option as recommended, saying why in one sentence. No topic type has a fixed answer.
- Options that cannot be made are not shown. When only separate scenes are possible, the question is skipped and the owner is told why in one line.
- The choice is saved as `Camera:` in `brief.md`, and `new-video` accepts it as `--camera`.
- `validate` checks that the script matches the choice. One-take means no cuts at all; with a few cuts means 1 to 5, each at a big moment. **The limit for living worlds goes from 2 to 5.**
- The code keeps a list of places that are ready for real videos. The river's look was approved on 2026-12-31, but it stays off until `/make-video` can write a world, so nobody is offered a video that can't be made.

**Not in this change:** the realistic look of the worlds; new places; how the scriptwriter and scene-director write a world. Until a place is switched on, the owner sees no new question.

**Existing videos do not render differently.** A brief without `Camera:` is treated as it is today.

## Capabilities

### New Capabilities
- `camera-style-choice`: how a video's camera style is offered, recommended, recorded and checked

### Modified Capabilities

None. `living-world` is still an open change (`living-world-blockout`); its line on the cut limit is corrected there.

## Impact

- New: `remotion/lib/world/places.ts`, `src/cli/world-places.ts`
- Changed: `src/cli/{new-video,validate}.ts`, `src/config/channels.ts`, `src/script/worldChecks.ts`, `world.max_cuts` in the style bible types, fallback and both channels, `package.json`
- Workflow: `.agents/skills/make-video/SKILL.md`, `.claude/commands/make-video.md`, `.claude/agents/scene-director.md`, then `npm run sync-agents`
- Docs: `README.md`, `docs/SCRIPT_SYNTAX.md`, the living-world design document
- No new dependencies
