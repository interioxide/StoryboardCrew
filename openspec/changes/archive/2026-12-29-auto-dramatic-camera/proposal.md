# Proposal

## Why

A 3D scene whose script leaves out `scene3d.camera` always gets the same plain push-in, whatever is happening in it. The owner wants such scenes to get a camera that fits the story's mood, action and place without anyone choosing it by hand.

## What Changes

- A scene with no `camera` gets one chosen from what the script already says: the scene's part in the story, its emotional transition, the characters' actions and expressions, lighting, setting, crowds, vehicles and visible impacts.
- `"camera": "auto"` asks for the same choice explicitly.
- Choices are made across the whole video, so neighbouring scenes don't repeat a move and the video stays within the style bible's limit on different moves.
- Impact moves (the style bible's `impact_moves`) are chosen only when a visible impact opens the scene, and at most once per video.
- `npm run validate`, scene previews and the final render all use the same choice. `validate` lists each one with its reason.
- An explicit `camera` is never changed. Machine and model scenes keep their current default.
- The `scene-director` agent still directs key beats, and may leave ordinary ones to the automatic choice.

**Existing videos:** a script that sets every camera renders exactly as before. All 10 3D scenes in the scripts currently under `videos/` set one, so none change. An older script that left it out would get a new opening camera if rendered again; writing `"camera": "dolly-in"` keeps the old look.

## Capabilities

### New Capabilities
- `automatic-camera-choice`: how a 3D scene without a scripted camera gets one that fits the story, and the limits on that choice.

### Modified Capabilities

None. Existing camera, pacing and continuous-shot requirements stay as they are, and the chosen cameras must meet them.

## Impact

- **Script schema:** `scene3d.camera` in `src/script/scriptJson.ts` accepts `"auto"`, which becomes its default. Cameras in `shots[]` are still required.
- **Code:** a new chooser in `src/script/`, called wherever a script is loaded for checking or rendering (`src/script/checks.ts`, `src/cli/video.ts`, `src/cli/check-scenes.ts`, `src/cli/bench-set-pieces.ts`, `src/render/benchFrames.ts`).
- **Agents and docs:** `scene-director.md` and its synced copies, `README.md`, `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`.
- No new dependencies, network calls or style bible settings.
