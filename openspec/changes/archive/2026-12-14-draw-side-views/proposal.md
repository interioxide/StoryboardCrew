# Proposal

## Why

Characters facing left or right look wrong because the side view is the front drawing squeezed narrower. The ear lands on the cheek, the mouth floats past the face, hair covers the eye, the nose barely shows, belts and capes don't fit the body, and knees bend the wrong way when walking left.

## What Changes

- **A true side view** in the same cartoon style: a head with forehead, nose, lips, chin and back of the skull, and a body with a chest side and a back side.
- **A proper three-quarter view** for standing and talking, with both eyes still visible.
- **Hair, hats, glasses, beards and clothes redrawn to fit** both views: hair stays off the face, capes hang behind, and belts, buttons and collars follow the body.
- **Arms, legs and feet fixed:** shoulders and hips line up, and knees bend backward in both directions.
- **Smoother turns** from front to side.

Existing videos would render differently if rendered again, in shots where a character faces left or right. Front and back views stay the same. Scripts need no changes.

## Capabilities

### New Capabilities
- `character-side-views`: how 2D characters are drawn when facing left or right, including turning, clothing and walking.

### Modified Capabilities

None.

## Impact

- **Code:** `remotion/lib/actor3d.ts`, `remotion/three/Character2D3D.tsx`, `remotion/three/CharacterAppearanceLayers.tsx`, and a new `remotion/lib/profileShapes.ts`.
- **Guidance:** `docs/CHARACTER_BIBLE.md`, the scene-director and scene-reviewer agents, and `README.md`.
- **Builds on** the `connect-story-animation` change, which edits the same files. Commit that one first.
- No new dependencies or script fields.
