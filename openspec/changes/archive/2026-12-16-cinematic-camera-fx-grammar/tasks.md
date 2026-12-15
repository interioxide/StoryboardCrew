# Tasks

## 1. Accordion & Portal 3D Camera Moves

- [x] 1.1 Add `whip-push-in`, `whip-pull-out`, and `portal-push-through` to `Camera3dSchema` in `src/script/scriptJson.ts` and implement their deterministic poses in `remotion/lib/camera3d.ts` (respecting `backWallZ`, `minDistance`, and portrait/landscape bounds); verify with unit tests in `tests/lib/camera3d.test.ts` covering determinism, overshoot clamping, and monotonic portal progression.
- [x] 1.2 Schedule automatic subtle `swish` SFX cues for `whip-push-in` and `whip-pull-out` in `src/render/sfx.ts` and `src/render/plan.ts`; verify with unit tests in `tests/render/sfx.test.ts` confirming swish cue placement and zero regressions on existing camera moves.

## 2. Animated 3D Hinged Portal Doors

- [x] 2.1 Add `portal-doors` to `SET_PIECE_SHAPES` with optional `openAtPct`, `openDurationPct`, and `openAngleDeg` fields in `src/script/scriptJson.ts`, add pure hinge-angle math in `remotion/lib/setPieceGround.ts` (or a dedicated `remotion/lib/portalDoors.ts`), and render hinged 3D door leaves in `remotion/three/SetPieces.tsx`; verify with unit tests in `tests/lib/portalDoors.test.ts` covering closed, opening, open-hold, and out-of-order frame determinism.

## 3. Scene-Level Radial Lighting Wave & Close-Up Eye-Glance Micro-Acting

- [x] 3.1 Add optional `lightingWave` (`toMood`, `origin`, `atWord`/`atPct`, `durationSec`) to `Scene3dSchema` in `src/script/scriptJson.ts`, resolve exact `startFrame`/`durationFrames` in `src/render/plan.ts` and `src/render/types.ts`, and render mood blending + expanding radial illumination ring in `remotion/lib/lighting.ts`, `remotion/three/Environments.tsx`, and `remotion/three/Vfx3D.tsx`; verify with unit tests in `tests/lib/lighting.test.ts` and `tests/render/plan.test.ts`.
- [x] 3.2 Add optional `eyeGlance` (`direction`, `targetPos`, `atWord`/`atPct`, `durationSec`) to `CharacterSpecSchema` in `src/script/scriptJson.ts`, resolve timing in `src/render/plan.ts`, compute clamped deterministic eye offsets in `remotion/lib/actor3d.ts`, and apply them in `remotion/three/Character2D3D.tsx` without head drift; verify with unit tests in `tests/lib/actor3d.test.ts`.

## 4. Comic Motion FX, Opt-In Retro CRT Overlay & Whiteboard Sketch Template

- [x] 4.1 Add `comic_burst` (12-ray expanding radial burst) and deterministic 24fps-stepped `speed_lines` to `remotion/fx/FxOverlay.tsx` and `src/script/scriptJson.ts`; verify with unit tests in `tests/fx/fxOverlay.test.ts` checking determinism and `maxFlashesInAnySecond <= 3`.
- [x] 4.2 Add `render_flags.crt_finish` (default `false`) to `src/config/styleBibleTypes.ts`, `remotion/lib/styleBible.ts`, and `channels/<id>/style_bible.yaml`, add optional per-scene `crt` flag to `SceneSchema`, and render the lightweight CRT overlay (scanlines, chromatic offset, curved bezel, 2-frame cut sync twitch) below captions in `remotion/Short.tsx`; verify with unit tests confirming default-off behavior and deterministic twitch offsets.
- [x] 4.3 Add a pure-math single-pen stroke scheduler (`remotion/lib/whiteboardSchedule.ts` guaranteeing `peakSimultaneousStrokes <= 1`) and `whiteboard-sketch` 2D template (`remotion/templates/WhiteboardSketch.tsx`, `remotion/templates/index.ts`, `config/templates.json`, `src/render/templateProps.ts`); verify with unit tests in `tests/lib/whiteboardSchedule.test.ts`.

## 5. 6-Beat Cinema Shot Grammar, Static-Dwell Warning & Documentation

- [x] 5.1 Add the >`alive_layer.max_static_s` static-dwell warning to `sceneWarnings` in `src/script/checks.ts` for visually static scenes (`camera: "static"` with no mid-scene `shots`, character travel/motion, `lightingWave`, or animated `portal-doors`); verify with unit tests in `tests/script/checks.test.ts`.
- [x] 5.2 Update `.claude/agents/scene-director.md` with the 6-beat cinema shot grammar and all new schema/camera/FX/template options, then run `npm run sync-agents`; verify `tests/agents/agent-files.test.ts` passes.
- [x] 5.3 Update `README.md`, `docs/ARCHITECTURE.md`, and `docs/SCRIPT_SYNTAX.md` to document the new camera moves, `portal-doors`, `lightingWave`, `eyeGlance`, `comic_burst`, `crt_finish`/`crt`, `whiteboard-sketch`, and static-dwell warning; verify every referenced file path exists.

## 6. Final Verification

- [x] 6.1 Run `npm run typecheck` and `npm test` and confirm all checks and unit tests pass cleanly with zero regressions.
