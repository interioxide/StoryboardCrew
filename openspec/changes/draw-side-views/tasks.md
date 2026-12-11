# Tasks

## 1. Head and face

- [x] 1.1 Save "before" stills for front, back, side and three-quarter views; verify the set covers both directions, standing and walking
- [x] 1.2 Add `remotion/lib/profileShapes.ts` with head outlines and anchor points for the side and three-quarter views; verify with tests that the eye, mouth and ear anchors lie inside the outline and the nose and chin reach its leading edge
- [x] 1.3 Draw the head and face from them in `Character2D3D.tsx`, mirrored for left, including face effects; verify with a sheet of every expression and mouth shape, and update the profile tests in `tests/remotion/character2d3d.test.ts`
- [x] 1.4 Verify front and back stills are pixel-identical to the "before" ones

## 2. Body and limbs

- [x] 2.1 Add side and three-quarter torso outlines for the three body types; verify with stills of every build, showing the neck, waist and hips joined
- [x] 2.2 Line up shoulders, hips, hands and feet, with near limbs in front and far limbs behind; verify with stills of walking, running, carrying, clapping and holding a prop both ways
- [x] 2.3 Bend knees by direction of travel; verify a test that no knee bends forward while walking or running, left or right

## 3. Hair and head items

- [x] 3.1 Draw hair from the cap, fringe and hang parts, including the older `hair` field; verify a sheet of every style in both views, with eyes and mouth uncovered
- [x] 3.2 Fit hats, glasses, beards and face masks to the anchor points; verify a sheet of every style in both views

## 4. Clothes

- [x] 4.1 Fit upper clothing, belts and costumes to the torso outline; verify a sheet of every style with nothing past the body edge
- [x] 4.2 Fit lower clothing, capes, aprons and accessories, keeping the sway; verify a sheet of every style, with capes only behind the back
- [x] 4.3 Keep text and flags on clothes readable when facing left; verify with a still

## 5. Turning

- [x] 5.1 Choose the view from the eased turn value; verify tests that a turn passes through three-quarter and that frame order doesn't matter

## 6. Guidance and final check

- [x] 6.1 Update `docs/CHARACTER_BIBLE.md`, `README.md`, the scene-director and the scene-reviewer, then run `npm run sync-agents`; verify the sync reports no differences
- [x] 6.2 Render a short clip outside `videos/` with walking both ways, talking face to face, a hug and a punch; verify by watching it, and that render time stays within 5% of before
- [x] 6.3 Run `npm run typecheck` and `npm test`; verify both pass
