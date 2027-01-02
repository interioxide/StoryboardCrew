# Design

## Context

Set pieces are lists of primitive parts drawn by `remotion/three/SetPieces.tsx`. Already there: beveled and lofted geometry, procedural PBR maps (`textures.ts`), a per-part ink outline, a flat contact shadow, a name-based tabletop lift (`computeTabletopSetPieceLifts`) and a `placement: "free"` override used by validation. Some shapes (shoe) delegate to their own model files. `remotion/` may only `import type` from `src/`; renders are CPU-only and deterministic.

## Goals / Non-Goals

**Goals:** see the specs; one place for object knowledge; pure, unit-testable geometry and gravity.

**Non-Goals:** motion physics, character interaction, image textures, replacing GLB models or ready-made props, changing character drawing.

## Decisions

1. **The "visual brain" is data and rules, not a model.** A registry of recipes (`remotion/lib/objects/<group>.ts`), each returning parts with a shape profile (lathe, loft, extrude, taperedTube), material role and footprint. The scene-director picks names while authoring. Alternative: generate objects with an LLM at render time; rejected (network, not deterministic).
2. **Recipes are pure functions** `(size, colours, variant, seed) → geometry parts`; a thin React component draws them. Alternative: JSX per object; rejected because footprints and gravity need the geometry without a renderer.
3. **Explicit `object` field, no name matching.** Name matching would silently replace authored shapes in old videos.
4. **Drawing rules live in one material and geometry pass** used by both hand-built parts and recipes: world-scaled texture coordinates, albedo patterns tinted by colour, vertex-colour ambient occlusion from height and part overlap, rounded edges. Toon shading mode keeps shapes and ink and skips PBR maps. Alternative: screen-space ambient occlusion; rejected (CPU cost).
5. **Gravity is a pure solver run once per scene**, `remotion/lib/gravity3d.ts`, shared by renderer and validation. It builds a support graph bottom-up using each shape's real surface height at a point (so a gable roof slopes), and moves only pieces with a gap or a sink. It replaces the name-based tabletop lift. Alternative: a physics engine; rejected (dependency, rest poses only are needed).
6. **Performance:** cache geometry and textures by parameters, merge static parts per material, cap triangles per object, and measure with a fixed benchmark script before any drawing work.

## Risks / Trade-offs

- [Gravity moves something an old video relied on] → move only clear gaps and sinks, list every move as a warning, `placement: "free"` restores it; render existing videos' scenes and compare.
- [A character stands on a piece that moves] → pieces under a character's authored height are treated as supports and reported instead of moved.
- [Render time] → benchmark gate in every group; reduce segments before dropping detail.
- [Textures look repetitive] → seed offsets and two-scale noise.
- [The look is not what the owner wants] → sample sheet approval before the rest of the library.

## Migration Plan

Fields are optional, so no script migration. Ship drawing rules, then gravity, then the library. Rollback is reverting the commits.
