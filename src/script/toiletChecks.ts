/** Rules for `scene3d.toilet`. They run in `npm run validate`, so a broken scene blocks the render. */
import { parseTaggedNarration } from "./tags.js";
import type { Scene } from "./scriptJson.js";

export function toiletErrors(scenes: readonly Scene[]): string[] {
  const out: string[] = [];
  let ended: { id: string; stage: string } | undefined;
  for (const s of scenes) {
    const t = s.scene3d?.toilet;
    if (!t) continue;
    const at = `scene ${s.id}: toilet`;
    if (s.characters?.length) out.push(`${at}: the cutaway toilet has no people; remove the characters`);
    if (s.scene3d!.machine || s.scene3d!.model) out.push(`${at}: use \`toilet\`, \`machine\` or \`model\`, not two of them`);
    const words = Math.max(1, parseTaggedNarration(s.narration).words.length);
    const share = (x: { atWord?: number | undefined; atPct?: number | undefined }) => x.atPct ?? (x.atWord ?? 0) / words;
    for (const [name, list] of [["steps", t.steps], ["shots", t.shots]] as const) {
      if (list.some((x, i) => i > 0 && share(x) <= share(list[i - 1]!))) out.push(`${at}: ${name} must follow each other in time; give each a later atWord`);
      const late = list.find(x => (x.atWord ?? 0) >= words);
      if (late) out.push(`${at}: ${name} use word ${late.atWord}, but the line has ${words} words (the first is 0)`);
    }
    if (ended && !t.restart && ended.stage !== t.from) out.push(`${at}: opens in "${t.from}", but scene ${ended.id} ended in "${ended.stage}"; open in that stage, or set restart to begin again`);
    ended = { id: s.id, stage: t.steps.at(-1)?.to ?? t.from };
  }
  return out;
}
