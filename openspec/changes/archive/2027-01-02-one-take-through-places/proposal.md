# Proposal

## Why

A one-take can only happen at a river or on open land, so most stories can't have one. The existing 3D sets already show rooms, streets, crowds and people who act, and scenes in the same place can already play as one shot. Carrying that shot from one place into another is all that is missing.

## What Changes

- A scene may say `passage`: the camera gets to it from a different place without a cut, through a doorway, past something close, through darkness or through cloud.
- A script may say `oneTake`: every scene after the first continues the shot or has a passage. With a few cuts, up to the style bible's `max_cuts` may not.
- Such a one-take works in 9:16 and 16:9, ends on its last picture, and has no cut sounds.
- `validate` checks the script against `Camera:` in the brief for this kind as well.
- `/make-video` offers the one-take options for every story. The coordinator picks a changing place (`world`, made by the world-director) or a shot through places (`oneTake`, made by the art-director and scene-director, who already build such scenes) by what the story needs.

Existing videos do not render differently: both fields are new and optional.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `continuous-shot`: shots can pass into a different place, and a whole script can be one shot.
- `camera-style-choice`: one-takes are offered for every story.

## Impact

- Schema and rules: `src/script/scriptJson.ts`, `carryOver.ts`, `checks.ts`, `src/cli/validate.ts`, `src/cli/new-video.ts`
- Render: `remotion/lib/passage.ts` (new), `remotion/fx/PassageVeil.tsx` (new), `src/render/passages.ts` (new), `remotion/lib/transitions.ts`, `remotion/Short.tsx`, `remotion/three/Scene3D.tsx`, `src/render/plan.ts`
- Instructions: make-video skill and command, scriptwriter, art-director, scene-director, world-director, scene-reviewer
- Docs: `README.md`, `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`; passage timing in the style bibles
- No new dependencies or downloads
