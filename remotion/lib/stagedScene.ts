import type { Scene3dSpec } from "../../src/script/scriptJson.js";
import type { PlannedCharacter } from "../../src/script/carryOver.js";
import type { Camera3dPose } from "./camera3d.ts";
import { sceneCamera, type SceneCameraInput } from "./sceneCamera.ts";
import type { CatalogEntryInfo } from "./modelMatch.ts";
import { withResolvedDressing } from "./stageCast.ts";
import { applyBattlefieldStandoff } from "./battlefield.ts";
import { leadProjectileTargets } from "./projectileLead.ts";
import { arrowsFromBows } from "./people/stage.ts";

/** A scene's set and cast as they stand: spacing, volleys, furniture and bows settled. */
export function stagedScene(scene3d: Scene3dSpec, characters: PlannedCharacter[], o: { modelCatalog?: Record<string, CatalogEntryInfo> | undefined; people: boolean; durationFrames: number; fps: number }): { scene3d: Scene3dSpec; characters: PlannedCharacter[] } {
  const staged = applyBattlefieldStandoff(scene3d, characters);
  // Volleys aimed at a fleeing/charging crowd or rider land where that target is at impact time.
  const projectiles = leadProjectileTargets(staged.scene3d.projectiles, staged.scene3d.crowd, staged.characters);
  const led = projectiles ? { ...staged.scene3d, projectiles } : staged.scene3d;
  const dressed = withResolvedDressing(led, staged.characters, o.modelCatalog);
  return o.people ? { ...dressed, scene3d: arrowsFromBows(dressed.scene3d, dressed.characters, o.durationFrames, o.fps, o.modelCatalog) } : dressed;
}

/** The camera of a scene at `frame`, before any passage. */
export function cameraOf(input: SceneCameraInput, frame: number): Camera3dPose {
  return sceneCamera({ ...input, ...stagedScene(input.scene3d, input.characters, { modelCatalog: input.modelCatalog, people: Boolean(input.people3d), durationFrames: input.durationFrames, fps: input.fps }) }, frame).pose;
}
