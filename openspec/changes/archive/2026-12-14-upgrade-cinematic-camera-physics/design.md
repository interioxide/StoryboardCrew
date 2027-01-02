# Design

## Context

See `proposal.md` for motivation and scope. Currently:
- `remotion/lib/sceneCamera.ts` evaluates `stageCast` at `sceneFrame` and passes instantaneous `targetPos = [st.x, st.y, st.z]` into `camera3dPose`. Mid-scene swoops call `blendCameraPoses(fromPose, pose, t)`.
- `remotion/lib/camera3d.ts` computes `Camera3dPose` (`pos`, `lookAt`, `fov`, `roll`, `up`), applies 2-sine translational handheld drift only to `pos`, and already implements `cubicBezierEase`, `bezier3`, `objectDivePose`, and `blendCameraPoses`.
- `remotion/three/Scene3D.tsx` passes `focusDistance = Math.hypot(pose.lookAt - pose.pos)` directly to `PostFx`.

Constraints (per `AGENTS.md` and `docs/ARCHITECTURE.md`):
- Everything in `remotion/lib/` must be **100% pure and deterministic from the frame number** (Remotion renders frames out of order across headless Chromium tabs — zero mutable frame-to-frame state).
- `remotion/lib/` must remain free of React and browser APIs so Node tests and `src/` can import it directly.
- Zero extra render passes or CPU overhead.

## Goals / Non-Goals

**Goals:**
- Give every 3D camera move physical mass, smooth inertia, curved arcs, and motivated lens focus while staying stateless and deterministic.
- Add three high-value documentary/film moves (`rack-focus`, `hero-reveal`, `dolly-arc-settle`) that integrate cleanly with existing 180° rule, auto-framing, and `continuesShot` logic.
- Keep all existing tests and scripts 100% compatible.

**Non-Goals:**
- Stateful physics integrators (cannot run in Remotion's out-of-order frame renderer).
- Rewriting `objectDivePose` or `joinedPose` (they already use Bézier arcs and exponential braking).
- Adding new `style_bible.yaml` fields unless needed (existing `camera` settings and `handheld` already control strength).

## Decisions

### 1. Stateless Damped Follow Inertia & Lead Room (`remotion/lib/sceneCamera.ts`)
- **Decision:** Add a pure helper `dampedTargetPos(sampleAt, sf, fps)` for actor-tracking cameras (`follow-actor`, `chase-actor`, `side-track`, `over-the-shoulder`, `close-up-push`):
  - Samples character position at 4 trailing offsets `[0, -2, -5, -9]` frames (clamped to `>= 0`) with exponential weights `[0.42, 0.30, 0.18, 0.10]` to create smooth, stateful-feeling spring lag with zero mutable state.
  - Estimates instantaneous horizontal velocity from `sampleAt(sf + 3) - sampleAt(sf - 3)` and adds a clamped lead offset (`max ±0.45` world units in portrait, `±0.75` in landscape) so walking/sprinting characters always have open space ahead of them.
- **Why over alternatives:** A stateful spring would break whenever Remotion renders frame 45 before frame 44. A 4-tap finite impulse response (FIR) kernel is mathematically equivalent to a critically damped low-pass filter, costs microseconds, and is 100% frame-order independent.

### 2. Curved Bézier Swoops & Velocity Banking (`remotion/lib/camera3d.ts`)
- **Decision:** Upgrade `blendCameraPoses(from, to, t)` to:
  - Use an asymmetrical cinema ease (`cubicBezierEase(0.22, 0.85, 0.25, 1)` — fast energetic launch, long silky settle).
  - Compute a quadratic Bézier midpoint control point for `pos` that lifts slightly (`+0.12 * span`, capped at `0.85`) and bows gently away from the midpoint `lookAt` when the straight line passes close to the subject, preventing camera paths from cutting through characters or furniture.
  - Add subtle velocity-coupled lateral roll banking (`roll += bankSign * 0.032 * speed`, peaking around ~1.8° mid-swoop and smoothly zeroing at `t = 0` and `t = 1`).
  - Also apply subtle speed-coupled roll (`±0.018` rad) and FoV breathing (`+1.2°` at peak speed) to `orbit-left`, `orbit-right`, `arc-push`, `side-track`, and `chase-actor`.

### 3. Three-Octave Angular + Translational Handheld (`remotion/lib/camera3d.ts`)
- **Decision:** Replace the 2-sine `pos`-only handheld block with a pure helper `handheldOffset(tH, amt, shot, camera)`:
  - Combines 3 incommensurate frequency octaves: slow breathing (`0.26 Hz`), shoulder balance (`0.79 Hz`), and subtle step/micro-tremor (`2.15 Hz`).
  - Applies angular pan/tilt offset to `lookAt` (scaled by camera distance so angular wobble stays natural at any zoom) plus gentle `pos` sway and `roll`.
  - Automatically scales amplitude by shot & move context (`0.55×` on `ECU`, `0.72×` on `CU`, `1.0×` on `MS`/`WIDE`, `1.25×` on `chase-actor`/`follow-actor`), and stays strictly `0` when `handheld === 0` or `staticMode === true`.

### 4. Motivated DoF Focus Pull & 3 New Cinema Moves
- **Decision:**
  - Extend `Camera3dPose` with an optional `focusDistance?: number` field (defaulting to `Math.hypot(lookAt - pos)` when unset).
  - In `sceneCamera`, smoothly ease `focusDistance` across mid-scene swoop windows (interpolating from `fromPose`'s focus distance to `toPose`'s focus distance over `0.45s` with `smootherstep`) so DoF pulls cinematically across cuts.
  - Add 3 moves to `Camera3dSchema` (`src/script/scriptJson.ts`), `camera3dPose` (`remotion/lib/camera3d.ts`), and `ACTOR_AWARE_CAMERAS` (`remotion/lib/sceneCamera.ts`):
    - **`rack-focus`**: holds a steady low-drift two-layer composition framing primary (foreground) and secondary (background) subjects, while easing `pose.focusDistance` from primary distance (`t = 0.2`) to secondary distance (`t = 0.75`) and gently widening DoF aperture in `remotion/lib/postfx.ts` so the focus pull reads unmistakably.
    - **`hero-reveal`**: starts low (`y ≈ 0.85`) and slightly closer/angled down on hands/object, then glides smoothly upward along an S-curve to eye-level `headY` while pushing in `15%` to reveal the hero's face.
    - **`dolly-arc-settle`**: orbits ~20° around the subject while simultaneously pushing in with `cinemaGlide` and feathering to a poised settle (the signature prestige-documentary move).

### 5. Clamped Rule-of-Thirds Looking Room
- **Decision:** On single-character `MS` and `CU` shots (not `EXACT_CAMERAS`, not `two-shot`/`over-the-shoulder`), pass `facingSign` (`-1 | 0 | 1`) into `camera3dPose` and offset `lookAt.x` by `facingSign * offset` (`0.18` in `9:16` portrait, `0.38` in `16:9` landscape), shifting the character subtly onto the opposite vertical third so they look into open frame space without ever clipping portrait edges.

## Risks / Trade-offs

- **Existing camera unit tests asserting exact coordinates on `blendCameraPoses` or `handheld`** → Mitigation: Check `tests/remotion/camera3d.test.ts` and `tests/remotion/reference-camera.test.ts` during implementation; keep `handheld: 0` exact and ensure `blendCameraPoses(a, b, 0) === a` and `blendCameraPoses(a, b, 1) === b` at endpoints.
- **Extra `stageCast` evaluations for trailing-window follow lag** → Mitigation: Only sample trailing frames on the 5 actor-tracking cameras when the tracked character actually has `choreography` or locomotion (`walk`/`sprint`/`run`), otherwise skip trailing samples completely (zero extra work for stationary scenes).
- **`rack-focus` when `depth_of_field` is disabled in `style_bible.yaml`** → Mitigation: `rack-focus` still composes a strong foreground/background framing with a subtle slow drift, and when `depth_of_field: true` (the default on both channels), the focus pull renders automatically via `PostFx`.
