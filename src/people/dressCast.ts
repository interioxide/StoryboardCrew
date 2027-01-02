/** Gives 3D people the clothes that a script leaves out: what was worn in the scene's period and part of the world. */
import { actorKey } from "../../remotion/lib/actor3d.js";
import { dice, faceFor } from "../../remotion/lib/people/looks.js";
import type { Heritage } from "../../remotion/lib/people/settings.js";
import type { Region } from "../../remotion/lib/people/wardrobe/items.js";
import { dressed, placesWorn } from "../../remotion/lib/people/wardrobe/missing.js";
import { placesIn } from "../../remotion/lib/people/wardrobe/places.js";
import type { CharacterSpec, SceneEra } from "../script/scriptJson.js";

export type Told = { era?: SceneEra | undefined; narration: string };
/** The parts of the world each scene is set in. They come from all scenes of one period, the topic's first, so that someone wears the same in all of them. */
export function storyPlaces(casts: readonly (readonly CharacterSpec[])[], scenes: readonly Told[], topic: string): Region[][] {
  const places = new Map<string, Region[]>(), era = (i: number): SceneEra => scenes[i]?.era ?? "modern";
  scenes.forEach((_, i) => {
    if (places.has(era(i))) return;
    const same = scenes.map((_, k) => k).filter(k => era(k) === era(i)), count = new Map<Region, number>();
    for (const k of same) for (const r of placesIn(scenes[k]!.narration)) count.set(r, (count.get(r) ?? 0) + 1);
    places.set(era(i), [...new Set([...placesIn(topic), ...[...count].sort((a, b) => b[1] - a[1]).map(([r]) => r), ...placesWorn(same.flatMap(k => [...(casts[k] ?? [])]))])]);
  });
  return scenes.map((_, i) => places.get(era(i))!);
}
export function dressCast<T extends CharacterSpec>(casts: readonly (readonly T[])[], scenes: readonly Told[], topic: string, heritage: Heritage | "varied", places = storyPlaces(casts, scenes, topic)): T[][] {
  return casts.map((cast, i) => cast.map((c, n) => { const key = actorKey(c, n); return dressed(c, { age: scenes[i]?.era ?? "modern", places: places[i]!, gender: faceFor(c, key, heritage).figure.gender, pick: dice(key) }) as T; }));
}
