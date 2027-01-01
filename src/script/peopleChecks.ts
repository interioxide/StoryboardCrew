/** Checks that viewers can tell 3D people apart and know them again: nobody too plain, no two alike, no change of look without a reason. */
import { deltaE2000, toLab } from "../../remotion/lib/engineering/heat.js";
import { actorKey } from "../../remotion/lib/actor3d.js";
import { placeOf } from "../../remotion/lib/people/looks.js";
import type { Heritage } from "../../remotion/lib/people/settings.js";
import { WHOLE } from "../../remotion/lib/people/wardrobe/missing.js";
import { lookOf } from "../../remotion/three/people/lookOf.js";
import { dressCast } from "../people/dressCast.js";
import type { CharacterSpec, ScriptJson } from "./scriptJson.js";

type Look = ReturnType<typeof lookOf>;
type Person = { spec: CharacterSpec; name: string; look: Look };
type Story = { topic: string; scenes: readonly Pick<ScriptJson["scenes"][number], "id" | "narration" | "scene3d" | "characters">[] };

/** Colours closer than this (CIEDE2000) are one colour at phone size. */
const ONE_COLOUR = 12;
const near = (a: string | undefined, b: string | undefined) => a === b || (a !== undefined && b !== undefined && deltaE2000(toLab(a), toLab(b)) < ONE_COLOUR);
const real = (style: string | undefined) => (style === "none" ? undefined : style);

/** What the script leaves out or keeps bare for one person. Clothes left out are drawn, but as the plainest of the period. */
function plain(c: CharacterSpec): string[] {
  const a = c.appearance, costume = Boolean(c.costume && c.costume !== "none"), out: string[] = [], upper = a?.upperClothing?.style;
  const whole = upper !== undefined && WHOLE.has(upper), head = real(a?.headwear?.style);
  if (!a?.hairStyle && !c.hair && !head) out.push("hair or headwear");
  if (!upper && !costume) out.push("upper clothing");
  if (!a?.lowerClothing && !whole && !costume) out.push("lower clothing");
  if (!a?.footwear && !costume) out.push("footwear");
  const detail = head ?? real(a?.outerwear?.style) ?? a?.accessories?.[0] ?? a?.customAccents?.[0] ?? a?.tattoos?.[0] ?? real(a?.facialFeatures?.eyewear ?? c.eyewear) ?? real(a?.facialFeatures?.facialHair ?? c.facialHair) ?? real(a?.weaponOrProp?.style) ?? real(a?.offhand?.style) ?? real(c.prop) ?? c.holding;
  // A costume of one word, such as a judge's or a crown, says who someone is; an everyday one does not.
  if (!detail && !(costume && !["casual", "tunic", "suit"].includes(c.costume!))) out.push("a detail that shows who they are (headwear, outerwear, an accessory, eyewear, facial hair or something held)");
  return out;
}

function alike(a: Person, b: Person): boolean {
  const x = a.look, y = b.look, hat = (l: Look) => real(l.wear.headwear?.style);
  return x.figure.gender === y.figure.gender && x.figure.age === y.figure.age && x.hair.kind === y.hair.kind && near(x.hair.colour, y.hair.colour) && (real(x.beard) ?? "") === (real(y.beard) ?? "")
    && hat(x) === hat(y) && near(x.wear.headwear?.color, y.wear.headwear?.color) && near(x.wear.upperClothing?.color, y.wear.upperClothing?.color) && near(x.wear.lowerClothing?.color, y.wear.lowerClothing?.color);
}

const CLOTHES = { headwear: "headwear", upperClothing: "upper clothing", lowerClothing: "lower clothing", footwear: "footwear", outerwear: "outerwear" } as const;
/** Parts of someone's look that are not the same in two scenes. */
function changes(a: Person, b: Person): string[] {
  const x = a.look, y = b.look, out: string[] = [], put = (what: string, changed: boolean) => { if (changed) out.push(what); };
  const face = (l: Look) => JSON.stringify([l.figure.face, l.figure.heritage, l.figure.features, l.iris, l.brows, l.browShape, l.lashes, l.lips]);
  put("gender", x.figure.gender !== y.figure.gender); put("age", x.figure.age !== y.figure.age); put("build", x.figure.build !== y.figure.build);
  put("face", face(x) !== face(y)); put("skin tone", x.skin !== y.skin);
  put("hair", x.hair.kind !== y.hair.kind || x.hair.colour !== y.hair.colour || x.hair.grey !== y.hair.grey || (x.hair.length ?? 1) !== (y.hair.length ?? 1));
  put("facial hair", (real(x.beard) ?? "") !== (real(y.beard) ?? "")); put("eyewear", (real(x.eyewear) ?? "") !== (real(y.eyewear) ?? ""));
  for (const k of Object.keys(CLOTHES) as (keyof typeof CLOTHES)[]) { const p = x.wear[k], q = y.wear[k]; put(CLOTHES[k], real(p?.style) !== real(q?.style) || (real(p?.style) !== undefined && p?.color !== q?.color)); }
  const worn = (l: Look) => (l.wear.accessories ?? []).map(i => i.style).sort().join();
  put("accessories", worn(x) !== worn(y));
  return out;
}
const list = (all: readonly string[]) => (all.length < 2 ? all.join("") : `${all.slice(0, -1).join(", ")} and ${all.at(-1)}`);

/** Warnings about the main 3D people of a script: those with an `id`. Give it the script with what `continues` carries over. */
export function peopleWarnings(d: Story, channel: Heritage | "varied"): string[] {
  const casts = d.scenes.map(s => s.characters ?? []), heritage = placeOf(casts.flat(), channel), worn = dressCast(casts, d.scenes.map(s => ({ era: s.scene3d?.era, narration: s.narration })), d.topic, heritage), out: string[] = [];
  const told = new Set<string>(), pairs = new Set<string>(), last = new Map<string, { person: Person; scene: string }>();
  d.scenes.forEach((s, i) => {
    const people: Person[] = worn[i]!.flatMap((w, n) => { const spec = casts[i]![n]!; return spec.id && !spec.appearance?.silhouette ? [{ spec, name: spec.id, look: lookOf(w, actorKey(w, n), heritage, { age: s.scene3d?.era }) }] : []; });
    for (const p of people) {
      const bare = plain(p.spec), key = `${p.name}:${bare.join()}`;
      if (bare.length && !told.has(key)) { told.add(key); out.push(`scene ${s.id}: "${p.name}" is too plain to be known at phone size; give them ${list(bare)}`); }
      const before = last.get(p.name);
      if (before && !p.spec.newLook) { const diff = changes(before.person, p); if (diff.length) out.push(`scene ${s.id}: "${p.name}" looks different from scene ${before.scene} (${list(diff)}); repeat the same \`appearance\`, \`age\` and \`build\`, or say why with "newLook"`); }
      last.set(p.name, { person: p, scene: s.id });
    }
    people.forEach((a, k) => people.slice(k + 1).forEach(b => {
      const pair = [a.name, b.name].sort().join("\n");
      if (a.name === b.name || pairs.has(pair) || (a.spec.uniform && a.spec.uniform === b.spec.uniform) || !alike(a, b)) return;
      pairs.add(pair); out.push(`scene ${s.id}: "${a.name}" and "${b.name}" look alike (same gender, age, hair, headwear and main clothing colours); change one of them, or give both the same "uniform" if they are dressed alike on purpose`);
    }));
  });
  return out;
}
