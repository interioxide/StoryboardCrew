# Proposal

## Why

While the 3D camera engine already supports 180° continuity, emphasis lens punches, and Bézier `object-dive` flights, most everyday camera moves still feel mechanically rigid: actor-tracking shots bolt subjects to dead-center with zero operator lag or lead room, mid-scene smooth swoops interpolate linearly in a straight line without arc clearance or lateral banking, handheld drift is a simple 2-sine translation with no angular pan/tilt breathing, depth-of-field focus snaps instantaneously instead of pulling smoothly between subjects, and single-character shots aim dead-center without looking room. Adding physically weighted, deterministic camera dynamics and three signature documentary/film moves will make every shot feel like a real Steadicam, dolly, or crane rig while staying 100% deterministic for out-of-order Remotion frame rendering.

## What Changes

- **Deterministic damped follow inertia & velocity lead room (`remotion/lib/sceneCamera.ts`):** Sample a short trailing window of frames (`[sf - 6, sf - 3, sf]`) for spring-damped operator lag on actor-tracking cameras (`follow-actor`, `chase-actor`, `side-track`, `over-the-shoulder`, `close-up-push`) and sample forward/backward velocity (`pos(sf + 3) - pos(sf - 3)`) to add subtle lead room in the character's direction of movement.
- **Curved Bézier mid-scene swoops & velocity banking (`remotion/lib/camera3d.ts`):** Upgrade `blendCameraPoses` from a straight-line lerp to a curved arc with subtle outward/upward clearance, asymmetrical fast-out/feathered-settle easing, and velocity-coupled lateral roll banking (`±1–2.5°`), plus subtle speed-coupled roll and FoV breathing on lateral orbits and tracks (`orbit-left/right`, `arc-push`, `side-track`, `chase-actor`).
- **3-octave angular + translational handheld operator drift (`remotion/lib/camera3d.ts`):** Replace the 2-sine translational handheld wobble with a deterministic 3-frequency operator model (slow breathing ~0.25 Hz, shoulder balance ~0.8 Hz, micro-step ~2.2 Hz) affecting both `lookAt` angular drift and `pos`/roll, automatically scaled calmer on `CU`/`ECU` and livelier on action tracking moves.
- **Motivated DoF rack-focus pull & 3 new cinema moves (`src/script/scriptJson.ts`, `remotion/lib/camera3d.ts`, `remotion/lib/sceneCamera.ts`, `remotion/three/Scene3D.tsx`):**
  - Smoothly ease `focusDistance` across mid-scene cuts/swoops (`0.35–0.55s` focus pull) so DoF transitions cinematically instead of snapping.
  - Add three new camera moves to `Camera3dSchema`: `rack-focus` (holds a composed two-layer foreground/background frame while smoothly pulling focus from primary to secondary subject), `hero-reveal` (starts low on hands/object and glides up + pushes in to reveal the character's face), and `dolly-arc-settle` (prestige-documentary ~20° arc + steady push-in with feathered settle).
- **Clamped Rule-of-Thirds looking room (`remotion/lib/sceneCamera.ts` & `remotion/lib/camera3d.ts`):** Shift `lookAt` subtly toward the character's `facing` / `gaze` direction on single-character `MS`/`CU` shots (safely clamped for 9:16 portrait frames so heads never clip screen edges).
- **Agent & doc updates:** Document the 3 new camera moves in `.claude/agents/scene-director.md` (synced via `npm run sync-agents`), `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, and `README.md`, and register camera SFX hooks in `src/render/sfx.ts` if appropriate.

### Impact on Existing Videos

**Yes — existing videos will render with smoother, more physically weighted camera motion** (damped actor follow, curved swoops with subtle banking, organic angular handheld breathing, eased DoF focus pulls, and subtle looking-room framing). All existing `script.json` files remain 100% schema-compatible with zero edits required, and `staticMode` / `handheld: 0` stills remain rock-steady.

## Capabilities

### New Capabilities
- `cinematic-camera-physics`: Deterministic spring-damped actor follow with lead room, curved Bézier camera swoops with velocity banking, 3-octave angular handheld breathing, motivated DoF rack-focus pulls, Rule-of-Thirds looking room, and `rack-focus`, `hero-reveal`, and `dolly-arc-settle` camera moves.

### Modified Capabilities
<!-- No existing main spec requirements are changing. -->

## Impact

- **Camera math & composition:** `remotion/lib/camera3d.ts`, `remotion/lib/sceneCamera.ts`, `remotion/three/Scene3D.tsx`.
- **Schema & SFX:** `src/script/scriptJson.ts` (`Camera3dSchema`), `src/render/sfx.ts` (if move-specific whoosh/settle cues apply).
- **Tests:** Expanded unit tests in `tests/remotion/camera3d.test.ts` (and new focused physics assertions) verifying frame determinism, follow lag + lead room, curved swoops, 3-octave handheld, looking-room clamping, rack-focus distance interpolation, and the 3 new moves.
- **Agents & docs:** `.claude/agents/scene-director.md` (synced via `npm run sync-agents`), `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, `README.md`.
- **Constraints:** Follows `AGENTS.md` and `channels/<id>/style_bible.yaml` — 100% deterministic from frame number, browser- & Node-pure in `remotion/lib/`, offline, and zero extra GPU/CPU render passes.
