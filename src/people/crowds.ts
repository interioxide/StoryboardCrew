/** Makes the people of a video's 3D crowds ready before a render, so that no browser tab has to. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { detailOf, planCrowds } from "../../remotion/lib/people/crowdSize.js";
import { readPeopleModel } from "../../remotion/lib/people/model.js";
import { pack } from "../../remotion/lib/people/pack.js";
import { placesWorn } from "../../remotion/lib/people/wardrobe/missing.js";
import { peopleOf } from "../../remotion/lib/styleBible.js";
import { bodyName, makeBody, Models } from "../../remotion/three/people/CrowdBody.js";
import type { RenderPlan } from "../render/types.js";
import { PEOPLE_MODEL, stagePeopleModel } from "./model.js";

/** Puts everything that the 3D people of a video are drawn from where a render can read it. */
export function stagePeople(plan: Pick<RenderPlan, "look" | "characterStyle" | "styleBible" | "scenes" | "world">, publicDir: string): void {
  stagePeopleModel(plan, publicDir);
  const settings = peopleOf(plan).people, scenes = plan.scenes.filter(s => s.scene3d?.crowd?.length); if (!settings || !scenes.length) return;
  const b = readFileSync(PEOPLE_MODEL), models = new Models(readPeopleModel(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)), dir = join(publicDir, "models", "crowd"), made = new Set<string>();
  mkdirSync(dir, { recursive: true });
  for (const s of scenes) {
    const crowds = s.scene3d!.crowd!, era = s.scene3d!.era, fine = detailOf(crowds);
    for (const k of planCrowds(crowds, { era, places: s.places ?? placesWorn(s.characters ?? []), heritage: settings.heritage, frames: 1, fps: 30 }).flatMap(c => c.kinds)) {
      const name = bodyName(k, settings, era, fine); if (made.has(name)) continue;
      made.add(name); writeFileSync(join(dir, `${name}.bin`), pack(makeBody(models, k, settings, era, fine)));
    }
    // One scene's people are seldom in another, and each takes much memory.
    models.dispose();
  }
}
