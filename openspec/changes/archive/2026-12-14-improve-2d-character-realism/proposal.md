# Proposal

## Why

Now that 3D environments and props have been upgraded to stylized-PBR diorama realism, the 2D articulated characters stand out where their anatomy and motion remain simplified: constant-width rubber-hose limbs bend without taper or joint creases, Rhubarb lip-sync collapses all 9 visemes into a single generic oval while stripping emotional mouth corners mid-speech, blinks snap over 4 binary frames, breathing scales the legs and head along with the torso, and walk cycles lack foot-roll and vertical stride bob. Upgrading 2D character limb proportions, facial expression/lip-sync fidelity, and locomotion/reaction timing will make characters feel grounded, expressive, and lifelike against the upgraded 3D worlds while keeping CPU-only rendering fast and deterministic.

## What Changes

- **Tapered, articulated limbs & hierarchical torso sockets:** Upgrade `hoseLimb.ts` and `Character2D3D.tsx` to render tapered upper/lower limb segments with elbow/knee fold creases and sleeve/trouser cuffs, attach arm roots and neck/head to the sheared torso socket, and isolate breathing scale (`breathScaleY`) to the torso and shoulders so legs and head no longer stretch.
- **Phonetic Rhubarb visemes & emotion-preserving talking mouths:** Upgrade `RHUBARB_MOUTH` in `actor3d.ts` and `CurvedMouth2D` in `Character2D3D.tsx` so distinct visemes (`B`/`C`/`D` teeth & tongue, `E`/`F` rounded `O`/`U` pucker, `G` upper-teeth-on-lower-lip `F/V`, `H` raised tongue `L`) render recognizably and retain the character's emotional mouth corner curve (`smile`, `frown`, `grit`) while talking.
- **Smooth blinks, curved brows & eye-lead reactions:** Replace binary 4-frame eye snaps in `Character2D3D.tsx` with a smooth `0..1` eyelid-close curve (fast close, gentle open), render curved 3-point eyebrows for sharper emotional silhouettes (`worried_up`, `sharp_v`, `scrunched`, `high_arch`), and add subtle pupil/iris focus and jaw-drop during wide open expressions.
- **Grounded walk/run kinematics & action anticipation:** Add heel-strike/toe-off foot tilt (`shoeRotZ`), swing-phase knee bend, and synchronized double-frequency vertical stride bob in `actor3d.ts`, plus brief 2–3 frame anticipation/overshoot on big action transitions (`jump`, `slam_desk`, `sword_swing`, `shrug`, `point_viewer`) and eye → head → torso turn lead.

### Impact on Existing Videos

**Yes — existing videos will re-render with improved 2D character anatomy and animation.** All existing `script.json` files remain 100% schema-compatible and require no script edits; character positions, bounding boxes, and timing durations stay unchanged, while limb silhouettes, facial expressions/lip-sync, blinks, and walk cycles render with the upgraded rig behavior.

## Capabilities

### New Capabilities

- `character-limb-articulation`: Tapered two-segment 2D limbs with joint creases and cuffs, hierarchical torso-socket anchoring, and torso-isolated breathing.
- `character-facial-animation`: Distinct Rhubarb phonetic viseme shapes, emotion-preserving talking mouths, smooth `0..1` eyelid blink easing, curved expressive eyebrows, and jaw/pupil articulation.
- `character-locomotion-and-timing`: Grounded walk/sprint foot-roll, knee bend, and vertical stride bob, plus anticipation/overshoot on action transitions and eye-lead turns.

### Modified Capabilities

<!-- Existing character-face-and-hair requirements (contoured head silhouettes and organic hair) remain unchanged. -->

## Impact

- **Three.js character rig & helpers:** `remotion/lib/hoseLimb.ts`, `remotion/lib/actor3d.ts`, `remotion/lib/alive.ts`, `remotion/three/Character2D3D.tsx`, `remotion/three/CharacterAppearanceLayers.tsx`, `remotion/three/ProfileParts.tsx`.
- **Tests:** `tests/remotion/hoselimb.test.ts`, `tests/remotion/character2d3d.test.ts`, `tests/remotion/alive.test.ts`, `tests/remotion/story-actions.test.ts`, `tests/remotion/side-views.test.ts`.
- **Constraints:** 100% free/OSS, deterministic across parallel CPU render workers, and zero schema breaking changes to `script.json` or `channels/<id>/style_bible.yaml`.
