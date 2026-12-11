import type { CharacterSpec, ScriptJson } from "./scriptJson.js";
import { parseTaggedNarration } from "./tags.js";

/** How a character ended the previous scene, for one marked `continues`. */
export type CarriedState = {
  action: CharacterSpec["action"];
  expression: CharacterSpec["expression"];
  fx?: CharacterSpec["fx"];
  /** Seconds the action had already been playing when this scene starts. */
  elapsedSec: number;
};

/** A character as the render plan hands it to the renderer. */
export type PlannedCharacter = CharacterSpec & { carry?: CarriedState };

/** Schema defaults: indistinguishable from "not set", so they never replace a carried state. */
const DEFAULT_ACTION = "standing";
const DEFAULT_EXPRESSION = "neutral";

type Timed = { characters: readonly CharacterSpec[]; durationSec: number };

/** The state a character is in when its scene ends. Reactions must already be timed with `atPct`. */
function endState(c: PlannedCharacter, durationSec: number): CarriedState {
  let { action, expression, fx } = c;
  let startedAt = 0;
  if (c.carry) {
    if (expression === DEFAULT_EXPRESSION) expression = c.carry.expression;
    fx ??= c.carry.fx;
    if (action === DEFAULT_ACTION || action === c.carry.action) {
      action = c.carry.action;
      startedAt = -c.carry.elapsedSec;
    }
  }
  for (const r of [...(c.reactions ?? [])].sort((a, b) => (a.atPct ?? 0) - (b.atPct ?? 0))) {
    if (r.expression) expression = r.expression;
    if (r.fx) fx = r.fx;
    if (r.action && r.action !== action) {
      action = r.action;
      startedAt = (r.atPct ?? 0) * durationSec;
    }
  }
  return { action, expression, ...(fx ? { fx } : {}), elapsedSec: Math.max(0, durationSec - startedAt) };
}

/** Gives every character marked `continues` the state it had at the end of the previous scene. */
export function carryOverCharacters(scenes: readonly Timed[]): PlannedCharacter[][] {
  const out: PlannedCharacter[][] = [];
  for (const [i, scene] of scenes.entries()) {
    out.push(scene.characters.map(c => {
      if (!c.continues || !c.id) return c;
      const before = out[i - 1]?.find(p => p.id === c.id);
      return before ? { ...c, carry: endState(before, scenes[i - 1]!.durationSec) } : c;
    }));
  }
  return out;
}

/**
 * Adds each scene-wide group reaction to every targeted character's own reactions (sorted by word, max 6 each):
 * "extras" skips characters with `speaking: true`; "all" includes them.
 */
export function expandGroupReactions(
  characters: CharacterSpec[],
  groups: { atWord: number; who?: "extras" | "all"; action?: CharacterSpec["action"]; expression?: CharacterSpec["expression"]; fx?: CharacterSpec["fx"]; lookAt?: CharacterSpec["lookAt"] }[] | undefined,
): CharacterSpec[] {
  if (!groups?.length) return characters;
  return characters.map(c => {
    const mine = groups.filter(g => (g.who ?? "extras") === "all" || !c.speaking);
    if (!mine.length) return c;
    const added = mine.map(g => ({
      atWord: g.atWord,
      ...(g.action ? { action: g.action } : {}),
      ...(g.expression ? { expression: g.expression } : {}),
      ...(g.fx ? { fx: g.fx } : {}),
      ...(g.lookAt ? { lookAt: g.lookAt } : {}),
    }));
    const own = c.reactions ?? [];
    // Keep the character's own beats first when over the cap (the renderer orders beats by time).
    return { ...c, reactions: [...own, ...added].slice(0, 6) as CharacterSpec["reactions"] };
  });
}

/**
 * The script with every carried state written in as if the scene had set it, for the script checks.
 * Reaction times come from word positions, since nothing is voiced yet.
 */
export function withCarriedState<T extends Pick<ScriptJson, "scenes">>(script: T): T {
  if (!script.scenes.some(s => s.characters?.some(c => c.continues))) return script;
  const carried = carryOverCharacters(script.scenes.map(s => {
    const words = Math.max(1, parseTaggedNarration(s.narration).words.length);
    const characters = expandGroupReactions(s.characters ?? [], s.groupReactions).map(c => ({
      ...c,
      ...(c.reactions ? { reactions: c.reactions.map(r => ({ ...r, atPct: r.atPct ?? Math.min(1, (r.atWord ?? 0) / words) })) } : {}),
    }));
    return { characters, durationSec: words };
  }));
  return {
    ...script,
    scenes: script.scenes.map((s, i) => !s.characters ? s : {
      ...s,
      characters: s.characters.map((c, k) => {
        const from = carried[i]![k]!.carry;
        if (!from) return c;
        const fx = c.fx ?? from.fx;
        return {
          ...c,
          action: c.action === DEFAULT_ACTION ? from.action : c.action,
          expression: c.expression === DEFAULT_EXPRESSION ? from.expression : c.expression,
          ...(fx ? { fx } : {}),
        };
      }),
    }),
  };
}

/** Problems with how characters are marked `continues`. */
export function continuityErrors(scenes: ScriptJson["scenes"]): string[] {
  const errs: string[] = [];
  for (const [i, s] of scenes.entries()) {
    for (const c of s.characters ?? []) {
      if (!c.continues) continue;
      const who = c.id ?? c.role;
      if (!c.id) errs.push(`scene ${s.id}: "${who}" has continues but no id; give the character the same id in both scenes`);
      else if (i === 0) errs.push(`scene ${s.id}: "${who}" has continues, but this is the first scene`);
      else if (!scenes[i - 1]!.characters?.some(p => p.id === c.id)) errs.push(`scene ${s.id}: "${who}" has continues but is not in the previous scene (${scenes[i - 1]!.id})`);
    }
  }
  return errs;
}
