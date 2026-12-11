# Design

## Context

See proposal.md for motivation. What shapes the approach:

- **Scenes are independent.** `buildPlan` in `src/render/plan.ts` turns each scene into a `ScenePlan`; `evaluateActor3d` then works out a character from that scene alone.
- **Drawing is pure in the frame number.** Frames render in any order, so no simulation may remember an earlier frame.
- **Action blending exists.** Actor state holds `prevAction`, `bodyBlend`, `actionElapsedSec` and `prevActionElapsedSec`. Two-person placement (`meetPartners`) already runs over all states in `Scene3D.tsx`.
- **Hands are cached canvas textures**, one per shape. **Garments are flat parts** that don't react to movement, though the pose already computes `headLagRot` and `bodyLagY`.
- **Seated legs are a separate drawing** (`seatedLegLayout`), swapped in by action name.

## Goals / Non-Goals

**Goals:** continuity, reactions and secondary motion as pure functions with per-frame limits that tests can check.

**Non-Goals:**
- Individually articulated fingers or simulated cloth (the owner chose the simple version).
- Carrying position, clothing or props between scenes; staging stays per scene.
- Chains of reactions (a reaction never triggers another).
- Sit-down motion for `seated_perch`, `feet_on_desk` and floor poses.

## Decisions

### Continuity is resolved in the plan
A pure `carryOverCharacters` walks scenes in order after word times are resolved. It attaches `carry: { action, expression, fx, elapsedSec }` to a plan-only character type. `evaluateActor3dCore` starts from `carry`, with its clock offset by `elapsedSec`. A state set by the scene becomes a change at frame 0, so it eases in.

Validation calls the same function with times estimated from word position, so era, corpse and seating checks see the real state.

*Alternative:* looking back at the previous scene while drawing. Rejected: each composition would need its neighbours' specs, and checks couldn't see the result.

`action` and `expression` have schema defaults, so a script that writes `standing` looks the same as one that writes nothing. Both count as not set; a reaction is the way to recover, and it eases out.

### Reactions are resolved per frame, from the cast
A pure `reactToPartners` in `remotion/lib/storyActions.ts` runs between obstacle resolving and `meetPartners`. For each free character it finds the nearest one acting on them and copies that actor's blend and elapsed time onto the reaction. Shared time keeps the recoil on the punch even when the punch loops.

*Alternative:* inserting reactions in the plan. Rejected: the plan doesn't know who is standing near whom once people walk.

`take_hit` and `offer_hand` are new entries in `STORY_ACTIONS`. `take_hit` uses the same 1.9 s loop as `punch`, with its recoil at the same moment.

### Hands blend by drawing in-between shapes
Open, point, fist and thumb shapes become lists with the same number of parts. A blended hand mixes two lists at one of 6 steps, drawn once and cached like today. Grip shapes stay as they are.

*Alternative:* cross-fading textures. Rejected: both hands show through as a ghost.

### Cloth is a lagged shear
A pure `clothSway` compares where the character is with where they were a few frames earlier over the last 0.4 s, adds a stride flutter and an outdoor breeze wave offset per character, then limits the total. Garments apply it as a shear fixed at the waist, neck or crown.

*Alternative:* spring simulation. Rejected: it needs frame history.

Strength is a new style-bible setting, `acting.cloth_sway` (1 = normal, 0 = off).

### Sitting reuses the seated drawing
The seated layout takes a `sit` amount from 0 to 1. At 0 the thigh hangs straight down (a standing leg); at 1 it lies flat along the seat. The hips lower by the same amount, so one drawing covers the whole movement. The standing drawing returns once `sit` reaches 0.

## Risks / Trade-offs

- [Carried state looks wrong after a time jump] → opt-in, plus a warning on time-jump transitions.
- [Automatic reactions surprise the owner] → only when `standing` still; `react: false`; scene-reviewer checks them on the contact sheet.
- [Render time grows from extra evaluation and hand textures] → cheap position-only lookups for each character's last 0.4 s, and a capped texture cache. Compare timings on one scene before and after; keep the increase under 5%.
- [Sheared cloth shows gaps at the waist] → fix the top edge and check stills of every garment.
- [Standing and seated legs don't match at the swap] → match widths and hip height at `sit` = 0; covered by the jump test.

## Migration Plan

Every schema change is optional, so old scripts stay valid. Each part ships on its own. To roll back: set `acting.cloth_sway: 0`, or revert that part's commit.
