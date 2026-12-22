import type { PlannedCharacter } from "../../src/script/carryOver.js";
import type { Scene3dSpec } from "../../src/script/scriptJson.js";
import { bodyHeightScale, bodyProportions, evaluateActor3d, SLOT_X, type Actor3dState } from "./actor3d.ts";
import { DRESSING_FOOTPRINT, layoutDressing, WALL_DRESSING } from "./dressing.ts";
import type { CatalogEntryInfo } from "./modelMatch.ts";
import { CHARACTER_CORE_RADIUS, collectSceneObstacles, isPointColliding, obstaclesForCharacterAction, resolveCharacterObstacles } from "./obstacles3d.ts";
import { meetPartners, nearestPartner, reactToPartners } from "./storyActions.ts";
import { deckHeightAt, propDomain, snapWallDressingPos, worldZonesFor } from "./worldPlacement.ts";
import { resolveFlagCollisions } from "./flagClearance.ts";
import { syncArchers } from "./archery.ts";

/**
 * The scene with its dressing laid out physically, seated characters carried with moved furniture
 * (`layoutDressing`), and deterministic real-world vertical/wall grounding applied (watercraft to
 * waterline, sailors & cargo onto ship decks, indoor wall dressing flush against room walls).
 */
export function withResolvedDressing(
  scene3d: Scene3dSpec,
  characters: PlannedCharacter[],
  modelCatalog?: Readonly<Record<string, CatalogEntryInfo>>,
): { scene3d: Scene3dSpec; characters: PlannedCharacter[] } {
  const base = scene3d.dressing?.length
    ? layoutDressing(scene3d, characters, collectSceneObstacles({ ...scene3d, dressing: [] }, 0, undefined, undefined, modelCatalog))
    : { scene3d, characters };

  const zones = worldZonesFor(base.scene3d);

  // 1. Snap watercraft with default y to the active waterline, and deck cargo onto ship/island decks.
  let propsChanged = false;
  const groundedProps = (base.scene3d.props ?? []).map(p => {
    if (p.y !== undefined) return p;
    const domain = propDomain(p.type);
    if (domain === "water-surface" && zones.waterLayout !== "none") {
      propsChanged = true;
      return { ...p, y: zones.waterY };
    }
    if (domain !== "water-surface" && domain !== "island") {
      const deckY = deckHeightAt(zones, p.x, p.z);
      if (deckY > 0) {
        propsChanged = true;
        return { ...p, y: deckY };
      }
    }
    return p;
  });

  // 1b. Deterministically nudge any flag props that clip into ship sails/masts, tall props/setPieces, or characters.
  const clearProps = resolveFlagCollisions(groundedProps, base.scene3d.setPieces, base.characters, zones, base.scene3d.era);
  if (clearProps !== groundedProps) propsChanged = true;

  // 2. Snap indoor wall-mounted dressing flush to room wall planes so frames never float.
  let dressingChanged = false;
  const groundedDressing = base.scene3d.dressing?.map(d => {
    if (!zones.isRoom || !WALL_DRESSING.has(d.kind)) return d;
    const snapped = snapWallDressingPos(d.pos, true);
    if (snapped[0] !== d.pos[0] || snapped[1] !== d.pos[1] || snapped[2] !== d.pos[2]) {
      dressingChanged = true;
      return { ...d, pos: snapped };
    }
    return d;
  });

  const nextScene3d =
    propsChanged || dressingChanged
      ? {
          ...base.scene3d,
          ...(propsChanged ? { props: clearProps } : {}),
          ...(dressingChanged && groundedDressing ? { dressing: groundedDressing } : {}),
        }
      : base.scene3d;

  // 3. Elevate characters positioned inside a ship/boat/island deck footprint when no explicit y is authored.
  const nextZones = propsChanged ? worldZonesFor(nextScene3d) : zones;
  let charsChanged = false;
  const groundedChars = base.characters.map(c => {
    if (c.y !== undefined) return c;
    const cx = c.x ?? SLOT_X[c.position ?? "center"] ?? 0;
    const cz = c.z ?? 0;
    const deckY = deckHeightAt(nextZones, cx, cz);
    if (deckY > 0) {
      charsChanged = true;
      return { ...c, y: deckY };
    }
    return c;
  });

  return {
    scene3d: nextScene3d,
    characters: charsChanged ? groundedChars : base.characters,
  };
}

/** Everyone as drawn at `frame`: moved clear of furniture, answering each other and brought together. `scenePct` places moving set pieces. */
export function stageCast(
  scene3d: Scene3dSpec,
  characters: readonly PlannedCharacter[],
  frame: number,
  scenePct: number,
  durationFrames: number,
  fps: number,
  modelCatalog?: Readonly<Record<string, CatalogEntryInfo>>,
): Actor3dState[] {
  const obstacles = collectSceneObstacles(scene3d, scenePct, DRESSING_FOOTPRINT, WALL_DRESSING, modelCatalog);
  const partnered = meetPartners(reactToPartners(resolveCharacterObstacles(
    characters.map(c => evaluateActor3d(c, frame, durationFrames, fps)),
    obstacles,
  ), characters));
  const needsPostPass = partnered.some(
    st => st.action !== "carried" && st.y <= 1.2 && isPointColliding(st.x, st.z, obstaclesForCharacterAction(obstacles, st.action, st.y), CHARACTER_CORE_RADIUS),
  );
  const finalCast = needsPostPass ? resolveCharacterObstacles(partnered, obstacles) : partnered;
  return syncArchers(aimHugs(finalCast, characters), scene3d, scenePct, durationFrames, fps);
}

/** Hip height in upper-body units, and how far above the hips the upper back is. */
const HUG_HIP = 0.92;
const HUG_BACK = 0.78;

/** Puts each standing hugger's hands at their partner's upper back, so arms never cross a shorter partner's face. */
function aimHugs(states: Actor3dState[], characters: ReadonlyArray<PlannedCharacter>): Actor3dState[] {
  const size = (i: number) => bodyHeightScale(bodyProportions(characters[i]!.build, characters[i]!.id ?? characters[i]!.role));
  return states.map((st, i) => {
    if (st.action !== "hug" && st.prevAction !== "hug") return st;
    const mate = nearestPartner(i, states);
    if (mate < 0) return st;
    const y = (size(mate) * (HUG_HIP + HUG_BACK)) / size(i) - HUG_HIP;
    return { ...st, hugY: Math.max(0.12, Math.min(0.68, y)) };
  });
}
