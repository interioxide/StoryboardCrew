import type { PlannedCharacter } from "../../src/script/carryOver.js";
import type { Scene3dSpec } from "../../src/script/scriptJson.js";
import { evaluateActor3d, type Actor3dState } from "./actor3d.ts";
import { DRESSING_FOOTPRINT, layoutDressing, WALL_DRESSING } from "./dressing.ts";
import { collectSceneObstacles, resolveCharacterObstacles } from "./obstacles3d.ts";
import { meetPartners, reactToPartners } from "./storyActions.ts";

/** The scene with its dressing laid out physically and seated characters carried with moved furniture (layoutDressing). */
export function withResolvedDressing(scene3d: Scene3dSpec, characters: PlannedCharacter[]): { scene3d: Scene3dSpec; characters: PlannedCharacter[] } {
  if (!scene3d.dressing?.length) return { scene3d, characters };
  return layoutDressing(scene3d, characters, collectSceneObstacles({ ...scene3d, dressing: [] }, 0));
}

/** Everyone as drawn at `frame`: moved clear of furniture, answering each other and brought together. `scenePct` places moving set pieces. */
export function stageCast(
  scene3d: Scene3dSpec,
  characters: readonly PlannedCharacter[],
  frame: number,
  scenePct: number,
  durationFrames: number,
  fps: number,
): Actor3dState[] {
  return meetPartners(reactToPartners(resolveCharacterObstacles(
    characters.map(c => evaluateActor3d(c, frame, durationFrames, fps)),
    collectSceneObstacles(scene3d, scenePct, DRESSING_FOOTPRINT, WALL_DRESSING),
  ), characters));
}
