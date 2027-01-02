import { z } from "zod";
import { CharacterAppearanceSchema } from "./scriptJson.js";
import { AT_A_SPOT, FEELINGS, JOBS, JOBS_AT, ON_A_THING, THING_KINDS, WORLD_ACTIONS, WORLD_VIEWS } from "../../remotion/lib/world/actions.js";
import { AROUND, FORM_KINDS, LAYERS, SURFACES, WATERS } from "../../remotion/lib/world/land.js";

const metres = z.number().finite();
const spot = z.tuple([metres, metres, metres]);
const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "use a colour like #D9A02B");
const id = z.string().regex(/^[a-z][a-z0-9-]*$/, "use small letters, digits and dashes");

const WorldThingSchema = z.object({
  id,
  kind: z.enum(THING_KINDS),
  /** Length along the bridge, height and width, in metres. */
  size: z.tuple([z.number().positive(), z.number().positive(), z.number().positive()]),
  /** Middle of its underside once it is in place. */
  at: spot,
  /** There from the first frame, with no event to bring it in. */
  standing: z.boolean().optional(),
  /** Where it lies before someone carries it to `at`. */
  from: spot.optional(),
  /** A person's colours, where they differ from the style bible's. */
  wear: z.object({ clothes: hex, band: hex, trousers: hex, skin: hex, hair: hex, hat: hex, boots: hex }).partial().strict().optional(),
  /** Who a person is, in a video with 3D characters: the same choices as in other videos. What is left out is chosen so that a crew differs. */
  gender: z.enum(["female", "male"]).optional(),
  age: z.enum(["young", "middle", "elder"]).optional(),
  build: z.enum(["slim", "average", "stocky", "child"]).optional(),
  appearance: z.lazy(() => CharacterAppearanceSchema).optional(),
}).strict().superRefine((t, ctx) => {
  if (t.kind !== "person") for (const k of ["wear", "gender", "age", "build", "appearance"] as const) if (t[k] !== undefined) ctx.addIssue({ code: "custom", path: [k], message: `only a person can have \`${k}\`, not a ${t.kind}` });
});

const WorldEventSchema = z.object({
  scene: z.string().min(1),
  atWord: z.number().int().min(0),
  do: z.enum(WORLD_ACTIONS),
  /** How long it takes; the style bible has a usual length for each action. */
  seconds: z.number().min(0.1).max(30).optional(),
  thing: id.optional(),
  /** What a `cross` goes over: one thing, or several laid end to end. */
  over: z.union([id, z.array(id).min(1)]).optional(),
  at: spot.optional(),
  /** Where a `cross` ends, or an `arrow` points. */
  end: spot.optional(),
  radius: z.number().positive().max(30).optional(),
  depth: z.number().positive().max(30).optional(),
  /** Water's height in metres from its usual level. */
  level: z.number().min(-10).max(10).optional(),
  /** Water's speed as a multiple of its usual speed. */
  speed: z.number().min(0).max(10).optional(),
  /** Metres of sag for `bend`; 0 to 1 for `rain`. */
  amount: z.number().min(0).max(10).optional(),
  hour: z.number().min(5).max(20).optional(),
  /** What a person does in a `work`. */
  job: z.enum(JOBS).optional(),
  /** What a `react` is about: a thing, or a spot in `at`. */
  toward: id.optional(),
  /** What the person feels; it sets the face and the movement. */
  expression: z.enum(FEELINGS).optional(),
  /** A thing taken along on a `cross`. */
  carry: id.optional(),
  /** Which body of water a `water` or a `wave` is about; needed where there are several. */
  water: id.optional(),
  /** Metres a `lift` raises the ground (down when negative), or that a `wave` stands above the water at the shore. */
  height: z.number().min(-20).max(20).optional(),
  /** A `lift` along a break: the way the broken line runs, in degrees from z. The ground on its x side moves. */
  broken: z.number().min(-180).max(180).optional(),
  /** What of a `wave` comes first; after a "trough" the sea draws back before it rises. */
  lead: z.enum(["crest", "trough"]).optional(),
  /** The word on which a `wave` reaches the shore. Without it, its speed over the ground decides. */
  ashore: z.object({ scene: z.string().min(1), atWord: z.number().int().min(0) }).strict().optional(),
  shallows: z.object({ scene: z.string().min(1), atWord: z.number().int().min(0) }).strict().optional(),
  text: z.string().trim().min(1).max(24).optional(),
}).strict().superRefine((e, ctx) => {
  const need = (ok: unknown, field: string) => { if (!ok) ctx.addIssue({ code: "custom", path: [field], message: `"${e.do}" needs \`${field}\`` }); };
  if (ON_A_THING.has(e.do)) need(e.thing, "thing");
  if (AT_A_SPOT.has(e.do)) need(e.at, "at");
  if (e.do === "cross" || e.do === "arrow" || e.do === "wave") need(e.end, "end");
  if (e.do === "gauge") need(e.text, "text");
  if (e.do === "work") need(e.job, "job");
  if (e.do === "react") { need(e.expression, "expression"); if (!e.toward === !e.at) ctx.addIssue({ code: "custom", path: ["toward"], message: '"react" needs `toward` (a thing) or `at` (a spot), and not both' }); }
  if (e.job && JOBS_AT.has(e.job) && !e.at) ctx.addIssue({ code: "custom", path: ["at"], message: `the job "${e.job}" needs \`at\`` });
  if (e.job && e.do !== "work") ctx.addIssue({ code: "custom", path: ["job"], message: "`job` goes with `work`" });
  if (e.carry && e.do !== "cross") ctx.addIssue({ code: "custom", path: ["carry"], message: "`carry` goes with `cross`" });
  if (e.do === "water" && e.level === undefined && e.speed === undefined) ctx.addIssue({ code: "custom", path: ["level"], message: '"water" needs `level`, `speed` or both' });
  if (e.do === "daylight") need(e.hour !== undefined, "hour");
  if ((e.do === "rain" || e.do === "shake") && (e.amount ?? 0) > 1) ctx.addIssue({ code: "custom", path: ["amount"], message: `${e.do} goes from 0 to 1` });
  if (e.do === "lift" || e.do === "wave") need(e.height, "height");
  if (e.do === "wave" && (e.height ?? 1) < 0) ctx.addIssue({ code: "custom", path: ["height"], message: 'a wave stands above the water; for a sea that draws back first, use `lead: "trough"`' });
  for (const [field, of] of [["toward", ["react"]], ["expression", ["react"]], ["water", ["water", "wave"]], ["height", ["lift", "wave"]], ["broken", ["lift"]], ["lead", ["wave"]], ["ashore", ["wave"]], ["shallows", ["wave"]]] as const)
    if (e[field] !== undefined && !(of as readonly string[]).includes(e.do)) ctx.addIssue({ code: "custom", path: [field], message: `\`${field}\` goes with ${of.join(" and ")}` });
});

const WorldStopSchema = z.object({
  scene: z.string().min(1),
  atWord: z.number().int().min(0),
  /** A thing's id, or `river`, `bed` or `site`; in a described place a landform, a water, `wave` or `site`. */
  look: z.string().min(1),
  view: z.enum(WORLD_VIEWS),
  at: spot.optional(),
  /** Metres to show from side to side, for more or less than the view would. */
  across: z.number().min(2).max(200).optional(),
  cut: z.boolean().optional(),
  side: z.enum(["left", "right"]).optional(),
}).strict();

const xz = z.tuple([metres, metres]);
const area = z.tuple([z.number().positive(), z.number().positive()]);
const RiverSchema = z.object({
  kind: z.literal("river"),
  width: z.number().min(4).max(60),
  depth: z.number().min(0.5).max(15),
  /** Loose ground between the river bed and the rock. */
  soil: z.number().min(1).max(20),
}).strict();
const LandSchema = z.object({
  kind: z.literal("land"),
  /** Metres from side to side and from front to back, with 0, 0 in the middle. Beyond it the land runs on into haze. */
  size: z.tuple([z.number().min(20).max(400), z.number().min(20).max(300)]),
  /** Height of the ground where no landform reaches. */
  base: z.number().min(-60).max(60).default(0),
  forms: z.array(z.object({ id, kind: z.enum(FORM_KINDS), at: xz, size: area, height: z.number().min(-60).max(80), turn: z.number().min(-360).max(360).optional() }).strict()).max(12).default([]),
  /** From the top down; the last goes on for ever. */
  layers: z.array(z.object({ material: z.enum(LAYERS), thick: z.number().min(0.2).max(40) }).strict()).min(1).max(5),
  water: z.array(z.object({
    id, kind: z.enum(WATERS), level: z.number().min(-60).max(60), area: z.object({ at: xz, size: area }).strict().optional(),
    flow: z.object({ toward: xz, speed: z.number().min(0).max(10) }).strict().optional(), rough: z.number().min(0).max(1).optional(),
  }).strict()).max(4).default([]),
  /** The first covers everything; each later one lies on top. */
  surfaces: z.array(z.object({ material: z.enum(SURFACES), at: xz.optional(), size: area.optional(), turn: z.number().min(-360).max(360).optional(), above: metres.optional(), below: metres.optional() }).strict()
    .refine(s => !s.at || s.size, { path: ["size"], message: "a patch with `at` needs `size`" })).min(1).max(8),
  around: z.array(z.object({ kind: z.enum(AROUND), at: xz.optional(), size: area.optional(), density: z.number().min(0).max(1) }).strict()).max(6).default([]),
}).strict();

/** One lasting world for the whole video (docs/SCRIPT_SYNTAX.md, Living worlds). */
export const WorldSchema = z.object({
  place: z.discriminatedUnion("kind", [RiverSchema, LandSchema]),
  things: z.array(WorldThingSchema).max(40),
  events: z.array(WorldEventSchema).min(1).max(80),
  stops: z.array(WorldStopSchema).max(40).default([]),
  /** The year of the story (negative before our era); people dress for it. Without it, a year in the topic counts, else today. */
  year: z.number().int().min(-3000).max(2200).optional(),
  /** Drawn in plain shapes, to check story and camera; never passes QA. */
  draft: z.boolean().optional(),
}).strict();

export type WorldSpec = z.infer<typeof WorldSchema>;
