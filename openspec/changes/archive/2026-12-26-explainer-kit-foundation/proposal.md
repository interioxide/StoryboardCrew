# Proposal

## Why

Engineering scenes support one hand-built machine. Covering mechanical, electrical, civil and geology topics one hand-built model at a time would never finish, so new subjects need to be assembled from reusable parts that the code positions, moves and checks.

## What Changes

- Add a model file beside `script.json` that lists parts and how they connect. Code works out positions and motion, so most new topics need no new code.
- Add `scene3d.model`, which shows a model with the cuts, exploded views, see-through shells, labels, dimensions, arrows, flow and heat colours the engine already has.
- Compute and check whatever has a formula. Other motion is allowed only when marked illustrative, and the scene says so on screen.
- Add ready-made models that a script can reuse and adjust, plus a generated parts catalogue the agents read.
- Extend the fact sheet: values required by the model, electrical and large-scale units, sizes from nanometres to kilometres, and declared exaggeration.
- Fit the stage, grid, shadows and lens to the subject's size.
- Move the four-stroke engine onto the shared scene code. Its script fields stay the same.
- Replace the one-off engine approval with an approval gate per kit.

Existing videos render the same: ordinary scenes keep identical pixels, and engine scenes must match frames recorded before the move.

This is the first of five changes. `mechanical-explainer-kit`, `electrical-explainer-kit`, `civil-explainer-kit` and `geology-explainer-kit` follow in that order and depend on it.

## Capabilities

### New Capabilities
- `explainer-model-assembly`: the model file, its parts, connections and drives, and the views every model supports
- `explainer-model-accuracy`: what is computed, what is illustrative, and how viewers are told
- `explainer-model-library`: ready-made models, the parts catalogue and model previews

### Modified Capabilities
- `machine-fact-sheet`: display scale covers reduction and declared exaggeration; required values, units and typical values for models
- `engineering-stage-and-shading`: the stage fits subjects from chips to mountains; detail limits
- `engineering-explainer-workflow`: agents build models from the catalogue; approval gates apply per kit

## Impact

- Code: `src/script/scriptJson.ts`, `machineSheet.ts`, `engineeringChecks.ts`, `checks.ts`, `src/render/planMachine.ts`, `remotion/lib/engineering/`, `remotion/three/engineering/`, `src/qa/validate.ts`.
- Agents: `researcher`, `scene-director`, `visual-auditor`, `scene-reviewer`, `/make-video`.
- Docs: `SCRIPT_SYNTAX.md`, `ARCHITECTURE.md`, `STYLE_GUIDE.md`, `README.md`.
- No new paid service, GPU step or render-time network call. No new dependency is planned.
