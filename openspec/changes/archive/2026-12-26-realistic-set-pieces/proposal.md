# Proposal

## Why

Scripts build everyday objects by stacking boxes, cylinders and spheres by hand, so objects often read as toy blocks, sit floating or sunk, and look less finished than the characters beside them. Every new video repeats that work and its mistakes.

## What Changes

- A library of illustrated objects that a set piece can ask for by name, with correct real-world shape, proportions, parts, textures and shading, in any colour and size.
- Drawing rules applied to every set piece, including hand-built ones: softened edges, surface textures, colour shading, a light ink edge and consistent proportions.
- Gravity for set pieces: objects rest on the floor, furniture, roofs or walls, never hover or sink, and cast contact shadows. Validation reports what was moved and what is unstable.
- Look: illustrated realism that belongs beside the flat characters. Textures are drawn by code.
- **Existing videos render differently** when re-rendered: parts look better, and a floating or sunken object moves to rest. A per-object override keeps one where it was authored.
- First library covers furniture and household, buildings and street, food, goods and containers, and tools and special items.
- A sample sheet of about eight objects is approved by the owner before the rest are built.

Not included: falling, rolling or tipping motion, and characters handling objects.

## Capabilities

### New Capabilities
- `illustrated-object-library`: named, ready-illustrated objects that scripts can place as set pieces.
- `set-piece-drawing-rules`: how any set piece is shaped, textured, shaded and outlined, and the render-time budget for it.
- `set-piece-gravity`: how set pieces come to rest, what is exempt, and what validation reports.

### Modified Capabilities
<!-- None. Existing texture, PBR and world-placement requirements still hold; this change adds to them. -->

## Impact

- `remotion/three/SetPieces.tsx`, `remotion/three/textures.ts`, `remotion/three/materials.tsx`, new pure modules in `remotion/lib/`
- `src/script/scriptJson.ts` (optional fields only; old scripts stay valid), validation warnings
- `.claude/agents/scene-director.md` and `art-director.md`, `docs/SCRIPT_SYNTAX.md`, `README.md`
- No new dependencies, assets or licences. Render time may rise by up to 25%.
