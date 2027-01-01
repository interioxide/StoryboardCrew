/** The prepared human model on disk: where it is, whether it is whole, and handing it to a render. */
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { readPeopleModel } from "../../remotion/lib/people/model.js";

export const PEOPLE_MODEL = "assets/models/people/people.bin";
const RESTORE = "restore it with `git checkout -- assets/models/people` or make it again with `npm run build-people`";

/** What is wrong with the model, or null. */
export function peopleModelError(path = PEOPLE_MODEL): string | null {
  if (!existsSync(path)) return `3D people need ${path}, which is missing: ${RESTORE}`;
  try {
    const b = readFileSync(path);
    readPeopleModel(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
    return null;
  } catch (e) {
    return `3D people need ${path}, which is damaged (${(e as Error).message}): ${RESTORE}`;
  }
}

/** Puts the model where a render can read it. Throws when it is missing or damaged. */
export function stagePeopleModel(plan: { characterStyle?: string | undefined }, publicDir: string, path = PEOPLE_MODEL): void {
  if (plan.characterStyle !== "3d") return;
  const wrong = peopleModelError(path);
  if (wrong) throw new Error(wrong);
  mkdirSync(join(publicDir, "models"), { recursive: true });
  copyFileSync(path, join(publicDir, "models", "people.bin"));
}
