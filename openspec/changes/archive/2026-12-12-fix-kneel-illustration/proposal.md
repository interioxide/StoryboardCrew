# Proposal

## Why

The `kneel` action for 2D articulated characters renders broken: the hips are clamped too high (`0.64`), the leg group is squashed vertically (`scaleY = 0.7`), and flat XY-plane `HoseLimb` angles leave the kneeling knee and back foot floating ~0.36 rig units in mid-air rather than resting on the ground (`y = 0`). In addition, the leg angles ignore facing direction (kneeling backwards when facing left), look like a mid-air sideways lunge in front/back views, and allow long skirts or robes to clip into the floor when the hips drop.

## What Changes

- **Grounded one-knee kneel posture (`kneel`):** Lower the kneeling hip anchor below the standing-crouch clamp so the back knee and tucked back toes rest on the floor (`y = 0`) while the front foot plants flat on the floor with a vertical shin and forward thigh.
- **Direction-aware side & three-quarter kneel:** Mirror the kneeling legs by facing direction (`left` vs. `right`) and render un-squashed leg segments and properly oriented shoes (planted flat in front, toes-down/tucked in back).
- **Foreshortened front & back kneel layout:** Add a pure layout helper (mirroring `seatedLegLayout` / `sitAmount`) so front- and back-facing characters render a readable foreshortened kneel toward or away from the camera instead of a flat sideways split.
- **Smooth kneel transitions:** Interpolate hip height, leg geometry, and shoe orientation via `kneelAmount(state)` when transitioning between `standing` (or other upright actions) and `kneel` via reactions, while opening scenes in `kneel` start fully knelt.
- **Lower-garment grounding:** Keep skirts, robes, hakama, sarongs, and clerical/papal/royal robes from clipping below `y = 0` when kneeling.
- **Scope assumption:** This change fixes `kneel` only (leaving `crouch_inspect`, `work_tool`, and seated actions unchanged) and requires no script schema changes.

Existing videos that use the `kneel` action would render differently if rendered again, with characters properly grounded on one knee instead of floating. Videos without `kneel` render identically. Scripts need no changes.

## Capabilities

### New Capabilities
- `character-kneel-pose`: How 2D articulated characters render, ground, orient, and transition into and out of the `kneel` action across front, three-quarter, side, and back views, including footwear and lower-garment clearance.

### Modified Capabilities

None.

## Impact

- **Code:** `remotion/lib/actor3d.ts` (kneel pose, `kneelAmount`, `kneelLegLayout`, direction-aware leg layout), `remotion/three/Character2D3D.tsx` (kneeling hip height, front/back foreshortened kneel legs, side/3/4 grounded kneel legs & back shoe orientation, lower-garment grounding).
- **Tests:** New unit tests in `tests/remotion/kneel.test.ts` covering ground contact (`y = 0`), left/right mirroring, front/back foreshortened geometry, body-height scaling, and smooth transition continuity, plus visual verification via `npm run check-scenes -- <script.json> --sheet`.
- **Docs:** Update `docs/CHARACTER_BIBLE.md` if action posture notes list `kneel` behavior.
- No new dependencies, no script schema changes, and fully CPU-only / offline.
