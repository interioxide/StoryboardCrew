# Tasks

## 1. Tapered Limbs, Joint Creases & Torso-Socket Isolation

- [x] 1.1 Extend `ribbonOutline` in `remotion/lib/hoseLimb.ts` to support tapered proximal-to-distal widths (`[startW, midW, endW]`) while preserving constant-width backward compatibility, and update `tests/remotion/hoselimb.test.ts` to verify tapered width geometry and round end caps.
- [x] 1.2 Update `HoseLimb` in `remotion/three/Character2D3D.tsx` to render tapered arms and legs, subtle elbow/knee fold creases when joint angle exceeds 45°, and distal sleeve cuffs / trouser hems; verify with `tests/remotion/character2d3d.test.ts`.
- [x] 1.3 Anchor arm roots and neck/head to a unified upper-torso socket offset in `Character2D3D.tsx` and isolate `breathScaleY` to the torso and `shoulderLift` so legs, shoes, and head proportions stay unstretched; verify in `tests/remotion/character2d3d.test.ts`.

## 2. Phonetic Lip-Sync, Emotion-Preserving Mouths & Smooth Blinks

- [x] 2.1 Expand `RHUBARB_MOUTH` and `ActorPose2D3D` in `remotion/lib/actor3d.ts` with `visemeKind` (`closed`, `parted`, `wide`, `round`, `dental`, `tongue`) and `mouthCornerBias` so talking preserves emotional corner curves (`smile`, `frown`, `grit`); add unit tests in `tests/remotion/character2d3d.test.ts`.
- [x] 2.2 Upgrade `CurvedMouth2D` in `remotion/three/Character2D3D.tsx` to render distinct phonetic silhouettes (upper teeth + tongue for `B`/`C`/`D`, rounded `O`/`U` pucker for `E`/`F`, dental `F`/`V` for `G`, raised tongue `L` for `H`) with jaw-drop chin offset on wide shapes and emotional corner curves; verify with `tests/remotion/character2d3d.test.ts`.
- [x] 2.3 Add continuous `actorBlinkAmount(frame, actorId)` (`0..1`, fast close / gentle open) in `remotion/lib/actor3d.ts` (keeping `isActorBlinking` as a wrapper), and update `Character2D3D.tsx` to animate upper-eyelid descent smoothly plus curved 3-point eyebrow silhouettes; verify in `tests/remotion/alive.test.ts` and `tests/remotion/character2d3d.test.ts`.

## 3. Grounded Locomotion, Anticipation & Eye-Lead Timing

- [x] 3.1 Add `shoeLRotZ`, `shoeRRotZ`, swing-phase knee flex, and double-frequency `strideBobY` to `evaluateActorPose` in `remotion/lib/actor3d.ts` for `walk` and `sprint`, and apply shoe pitch in `Character2D3D.tsx`; add unit tests in `tests/remotion/story-actions.test.ts`.
- [x] 3.2 Add selective `anticipateOvershootBlend` for high-energy actions (`jump`, `slam_desk`, `sword_swing`, `shrug`, `point_viewer`, `charge`) and staggered eye-lead → head → torso sequencing in `remotion/lib/actor3d.ts`; verify with `tests/remotion/story-actions.test.ts`.

## 4. Verification & Docs

- [x] 4.1 Check if `docs/CHARACTER_BIBLE.md` or `docs/STYLE_GUIDE.md` need a brief note on the upgraded 2D limb/facial/locomotion behavior (no schema changes), and update if needed.
- [x] 4.2 Run `npm run typecheck` and `npm test` and confirm all checks pass with zero regressions.
