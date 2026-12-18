# Proposal

## Why

2D characters currently have only 5 hand shapes (`open`, `point`, `fist`, `thumbs_up`, `thumbs_down`) and a limited set of expressive body gestures. Existing `nod` only tilts the head sideways (`headTiltZ`) instead of nodding vertically, `head_shake` only slides `headShakeX` without facial yaw parallax, `shrug` is largely static, popular explainer gestures (`peace_sign`, `ok_sign`, `double_thumbs_up`, `finger_guns`, `stop_hand`, `chef_kiss`, `rock_on`, `air_quotes`, `hand_to_heart`) are missing, and seated or walking characters cannot perform gestures without standing up or breaking their base posture.

## What Changes

- Expand `HandShape` with 5 new illustrated hand shapes (`peace`, `ok`, `rock_on`, `finger_gun`, `pinch`) rendered across front, three-quarter, and side profiles in `remotion/three/Character2D3D.tsx`, with 6-step in-between finger morphing in `remotion/lib/handPose.ts`.
- Add vertical nod (`headDy` + `facePitchY` facial parallax) and horizontal head-shake (`headShakeX` + `faceYawX` facial parallax) physics to `ActorPose` and `Character2D3D.tsx`, upgrading existing `nod`, `head_shake`, and `shrug` animations.
- Add 9 new standalone body-gesture actions (`peace_sign`, `ok_sign`, `double_thumbs_up`, `finger_guns`, `stop_hand`, `chef_kiss`, `rock_on`, `air_quotes`, `hand_to_heart`) and drive all gestures from a single declarative `GESTURE_REGISTRY` in `remotion/lib/gestures.ts` so `src/script/scriptJson.ts` and `remotion/lib/actor3d.ts` derive schema enums, pose/overlay evaluation, hand-shape assignment, and precision-arm handling automatically—making future gestures a single-entry addition (touching `handPose.ts`/`Character2D3D.tsx` only if a new finger silhouette is needed).
- Add an optional composable `gesture` overlay field (`CharacterGestureSchema`) on `CharacterSpecSchema`, `ActorReactionBeatSchema`, and `groupReactions` (with `src/script/carryOver.ts` and `Actor3dState` support) so characters can layer head, shoulder, and arm/hand gestures on top of seated, standing, or walking base actions without breaking posture.
- Update documentation (`docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`), AI role instructions (`.claude/agents/scene-director.md` + `npm run sync-agents`), and unit tests.

## Capabilities

### New Capabilities
- `character-body-gestures`: Expanded 2D character hand shapes with smooth morphing, vertical nod and horizontal head-shake parallax, standalone body-gesture actions, and composable gesture overlays for standing, seated, and walking characters.

### Modified Capabilities
<!-- None; existing capabilities are preserved. -->

## Impact

- **Affected code**: `src/script/scriptJson.ts`, `src/script/carryOver.ts`, `src/render/plan.ts`, `remotion/lib/gestures.ts` (new), `remotion/lib/handPose.ts`, `remotion/lib/actor3d.ts`, `remotion/three/Character2D3D.tsx`, `.claude/agents/scene-director.md` (plus synced agent copies via `npm run sync-agents`), `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, and unit tests under `tests/`.
- **Existing videos**: Fully backwards-compatible with all existing `script.json` files (new `gesture` field is optional). Existing videos that use `nod`, `head_shake`, or `shrug` will render with the upgraded vertical/horizontal head parallax and shoulder/palm animation; all other existing scenes and actions render unchanged.
