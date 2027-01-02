# Design

## Context

See `proposal.md` for motivation and scope. Currently:
- `HandShape` (`remotion/lib/actor3d.ts`) only defines `"fist" | "point" | "open" | "thumbs_up" | "thumbs_down"`, and `evaluateHandState` only checks `side === "right"` for `thumbs_up`/`thumbs_down`/`point`.
- `remotion/lib/handPose.ts` interpolates 4 fingers + thumb + palm across `HAND_STEPS = 6` (`HAND_CHANGE_SEC = 0.24`), and `remotion/three/Character2D3D.tsx` (`drawHandCanvas`) renders settled hand textures in `front`, `three-quarter`, `side`, and `back` views.
- `ActorPose` (`remotion/lib/actor3d.ts`) has `headDy`, `headShakeX`, and `headTiltZ`, but `Character2D3D.tsx` only shifts the facial-feature group by `[faceShift, faceShiftY, 0]` (`cameraPitchParallaxY`), so vertical nods and horizontal head-shakes lack inner-face parallax.
- `ActorActionSchema` (`src/script/scriptJson.ts`) mixes full-body postures (standing, seated, walking) with gestures, forcing seated/walking characters to lose their base posture if they switch `action` to `thumbs_up`, `shrug`, etc.

## Goals / Non-Goals

**Goals:**
- Introduce a single shared gesture math module (`remotion/lib/gestures.ts`) used by both standalone `postureForAction` cases and the composable `gesture` overlay path in `evaluateActorPose`.
- Support 5 new hand shapes (`peace`, `ok`, `rock_on`, `finger_gun`, `pinch`) across front/3/4/side views and 6-step morphing.
- Add `facePitchY` and `faceYawX` facial parallax to `ActorPose` for believable vertical nods and horizontal head-shakes.
- Support optional composable `gesture` on `CharacterSpecSchema`, `ActorReactionBeatSchema`, `groupReactions`, and `continues` carry-over.

**Non-Goals:**
- Changing 3D props, footwear, or leg/locomotion physics.
- Adding gesture support to crowd background characters (`Crowd3D`) beyond existing `ActorAction` support.
- Introducing any render-time network calls, GPU-only shaders, or non-deterministic state.

## Decisions

### 1. Declarative `GESTURE_REGISTRY` in `remotion/lib/gestures.ts`
- **Decision:** Create a browser-pure module `remotion/lib/gestures.ts` (zero React/Node imports, adhering to the `src/` ↔ `remotion/lib/` boundary in `docs/ARCHITECTURE.md`) exporting a single declarative `GESTURE_REGISTRY` object where each entry specifies:
  - `layer`: `"head" | "one-arm" | "two-arm"`
  - `precision?`: `boolean` (auto-included in `PRECISION_ARM_ACTIONS`)
  - `handL?` / `handR?`: `HandShape`
  - `handFacingL?` / `handFacingR?`: `HandFacing`
  - `evaluate`: `(ctx) => GesturePoseOutput`
  Derive `GESTURE_KINDS` (`Object.keys(GESTURE_REGISTRY)`) and `evaluateGestureOverlay(gesture, tSec, elapsedSec, reachDir, personality)` from `GESTURE_REGISTRY`.
- **Rationale:** Both `postureForAction` and `evaluateActorPose` overlays in `remotion/lib/actor3d.ts`, `evaluateHandState`, `PRECISION_ARM_ACTIONS`, and `src/script/scriptJson.ts` read directly from `GESTURE_REGISTRY`. Adding a future gesture requires only 1 entry in `remotion/lib/gestures.ts` (plus `handPose.ts`/`Character2D3D.tsx` only if a new finger silhouette is needed), with zero edits to `actor3d.ts` or `scriptJson.ts`.
- **Alternative considered:** Hardcoding gesture names and `switch` cases across `scriptJson.ts` and `actor3d.ts`. Rejected because it duplicates lists and forces multi-file boilerplate for every new gesture.

### 2. Layering rules for composable `gesture` overlays
- **Decision:** Classify every gesture in `GESTURE_KINDS` into one of three layer kinds:
  - `"head"` (`nod`, `head_shake`): adds `headDy`, `headShakeX`, `facePitchY`, `faceYawX`, and `headTilt` on top of the base pose; leaves arms, torso, and legs untouched.
  - `"one-arm"` (`thumbs_up`, `thumbs_down`, `peace_sign`, `ok_sign`, `stop_hand`, `chef_kiss`, `rock_on`, `hand_to_heart`): overrides only the acting arm (`armR`, `elbowR`, `handR`) and adds subtle `headTilt`/`shoulderLiftY`; leaves the off-arm and legs in their base posture (including `SEATED_ACTIONS` and locomotion).
  - `"two-arm"` (`shrug`, `double_thumbs_up`, `finger_guns`, `air_quotes`): overrides both arms (`armL`, `elbowL`, `armR`, `elbowR`, `handL`, `handR`) and `shoulderLiftY`/`headTilt` while preserving base torso lean and seated/walking legs.
- **Transitioning:** Track `gesture`, `prevGesture`, `gestureT` (0..1 over `0.24s`), and `gestureElapsedSec` on `Actor3dState`, mirroring `action`/`prevAction`/`actionT`. Blend smoothly between `prevGesture` and `gesture` using `smoothstep(gestureT)`.
- **Alternative considered:** Making `gesture` replace `action` entirely. Rejected because seated (`sit_talk`, `sit_idle`) and walking characters need to gesture without standing up or snapping legs.

### 3. Hand shapes, both-hand support, and morphing
- **Decision:** Extend `HandShape` (`remotion/lib/actor3d.ts`) and `HandTexShape` (`Character2D3D.tsx`) with `"peace" | "ok" | "rock_on" | "finger_gun" | "pinch"`. Update `evaluateHandState` to accept resolved `leftShape` and `rightShape` (not just `side === "right"`), so two-handed gestures (`double_thumbs_up`, `finger_guns`, `air_quotes`) set both hands cleanly. Held props (`hasRightGrip` / offhand) continue to take precedence over gesture hand shapes.
- **Morphing (`remotion/lib/handPose.ts`):** Add `HANDS` entries for all 5 new shapes using the exact 4-finger + thumb + palm structure so `mixHands` interpolates smoothly across 6 steps. Refine `curled` determination in `mixHands` so partial-curl shapes (`peace`, `ok`, `rock_on`, `finger_gun`, `pinch`) draw palm-over-curled-fingers cleanly without ink artifacts.
- **Rendering (`Character2D3D.tsx`):** Add dedicated `front`, `three-quarter`, and `side` canvas drawing branches in `drawHandCanvas` for each new shape, matching `HAND_INK` stroke weight and `drawWristBridge`.

### 4. Facial parallax (`facePitchY` and `faceYawX`)
- **Decision:** Add `facePitchY: number` and `faceYawX: number` to `ActorPose` in `remotion/lib/actor3d.ts`. In `Character2D3D.tsx` (face group at `[faceShift, faceShiftY, 0]`), apply `[faceShift + pose.faceYawX * yawParallaxScale, faceShiftY + pose.facePitchY, 0]`, where `yawParallaxScale` is `1` in front, `0.6` in three-quarter, and `0` in side/back profiles, and `facePitchY` / `faceYawX` are clamped within safe head bounds (`|facePitchY| <= 0.045`, `|faceYawX| <= 0.055`).
- **Rationale:** Pure 2D translation (`headDy`/`headShakeX`) looks flat like a cardboard cutout; adding subtle inner-face parallax sells 3D head pitch and yaw while clamping prevents eyes/mouth from drifting outside the head silhouette.

### 5. Schema, timing, and carry-over
- **Decision:**
  - `src/script/scriptJson.ts`: Import `GESTURE_KINDS` from `remotion/lib/gestures.ts` to derive `CharacterGestureSchema` (`z.enum(["none", ...GESTURE_KINDS])`) and spread any new gesture keys into `ActorActionSchema` automatically; add `gesture: CharacterGestureSchema.optional()` to `CharacterSpecSchema`, `ActorReactionBeatSchema`, and `GroupReactionSchema`.
  - `src/script/carryOver.ts` & `src/render/plan.ts`: Propagate `gesture` through `expandGroupReactions` and `carryOverCharacters` (resolving `atWord` via `resolveReactionTimes` as reactions already do).

## Risks / Trade-offs

- **Existing videos using `nod`, `head_shake`, or `shrug` will look slightly more dynamic** → This is intentional and improves visual quality; keep `headDy`/`facePitchY`/`headShakeX`/`faceYawX` magnitudes bounded so heads never collide with collars, hats, or eyewear.
- **Hand texture cache key collisions in `Character2D3D.tsx`** → Ensure `HandTexShape` and `drawHandCanvas` cache keys include the new shape names and facing (`front`/`three-quarter`/`side`/`back`) so textures never alias.
- **Precision arm actions receiving unwanted emphasis jitter** → Add the 9 new gesture actions to `PRECISION_ARM_ACTIONS` in `remotion/lib/actor3d.ts` so hand poses (`chef_kiss`, `ok_sign`, `hand_to_heart`, etc.) stay crisp and on-target.
