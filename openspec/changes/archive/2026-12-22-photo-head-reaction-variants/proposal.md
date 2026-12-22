# Proposal

## Why

A character with a photo head keeps one frozen face for the whole scene: `expression` changes move the body and add symbols, but the photo never reacts. Swapping between several real photos of the same person gives these characters visible reactions without altering anyone's face.

## What Changes

- `research.md` can list extra photos of a real person as `<id>_<variant>` beside the main `<id>` entry. The variants are `happy`, `serious`, `shocked`, and, as a bonus, `left` and `right`. The main photo is the neutral face.
- `fetch-refs` and `cut-heads` recognise variants, apply the same real-photo checks, and record which person each belongs to. A variant that can't be found, downloaded or cropped is reported and skipped; it never fails the step.
- `appearance.photoHead` gains an optional `variants` map, validated like the main photo.
- The renderer picks the photo from the character's current expression and view, swaps it at the peak of the existing head pop, and falls back to the main photo when nothing matches.
- All of a character's photos load before any frame is captured, so a swap never shows a blank or wrong face.
- Agent instructions cover finding, wiring and checking matching photos.
- Faces are never warped, morphed, retouched or AI-generated. Every face shown is a real photo.

**Existing videos:** they will **not** render differently. Characters without `photoHead.variants` keep today's behaviour.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `character-photo-head-cutouts`: adds reaction variants (sourcing, schema, selection, swap, preloading, agent checks), and changes cropping failures and head rendering to account for them.

## Impact

- **Prep:** `src/cli/fetch-refs.ts`, `src/cli/cut-heads.ts`, and the `refs/` and `heads/` manifests (added fields only).
- **Schema and validation:** `src/script/scriptJson.ts`, `src/script/checks.ts`.
- **Staging:** `src/render/photoHeadAssets.ts`, `src/render/types.ts`.
- **Renderer:** `remotion/lib/photoHead.ts`, `remotion/three/PhotoHead2D.tsx`, `remotion/three/Character2D3D.tsx`, `remotion/three/Scene3D.tsx`.
- **Workflow and docs:** `/make-video`, five agent files and their synced copies, `README.md`, `docs/`.
- **Dependencies:** none added.
