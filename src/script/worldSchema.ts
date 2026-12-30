import { z } from "zod";
import { AT_A_SPOT, ON_A_THING, THING_KINDS, WORLD_ACTIONS, WORLD_VIEWS } from "../../remotion/lib/world/actions.js";

const metres = z.number().finite();
const spot = z.tuple([metres, metres, metres]);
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
}).strict();

const WorldEventSchema = z.object({
  scene: z.string().min(1),
  atWord: z.number().int().min(0),
  do: z.enum(WORLD_ACTIONS),
  /** How long it takes; the style bible has a usual length for each action. */
  seconds: z.number().min(0.1).max(20).optional(),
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
  text: z.string().trim().min(1).max(24).optional(),
}).strict().superRefine((e, ctx) => {
  const need = (ok: unknown, field: string) => { if (!ok) ctx.addIssue({ code: "custom", path: [field], message: `"${e.do}" needs \`${field}\`` }); };
  if (ON_A_THING.has(e.do)) need(e.thing, "thing");
  if (AT_A_SPOT.has(e.do)) need(e.at, "at");
  if (e.do === "cross" || e.do === "arrow") need(e.end, "end");
  if (e.do === "gauge") need(e.text, "text");
  if (e.do === "water" && e.level === undefined && e.speed === undefined) ctx.addIssue({ code: "custom", path: ["level"], message: '"water" needs `level`, `speed` or both' });
  if (e.do === "daylight") need(e.hour !== undefined, "hour");
  if (e.do === "rain" && (e.amount ?? 0) > 1) ctx.addIssue({ code: "custom", path: ["amount"], message: "rain goes from 0 to 1" });
});

const WorldStopSchema = z.object({
  scene: z.string().min(1),
  atWord: z.number().int().min(0),
  /** A thing's id, or `river`, `bed` or `site`. */
  look: z.string().min(1),
  view: z.enum(WORLD_VIEWS),
  at: spot.optional(),
  cut: z.boolean().optional(),
  side: z.enum(["left", "right"]).optional(),
}).strict();

/** One lasting world for the whole video (docs/SCRIPT_SYNTAX.md, Living worlds). */
export const WorldSchema = z.object({
  place: z.object({
    kind: z.literal("river"),
    width: z.number().min(4).max(60),
    depth: z.number().min(0.5).max(15),
    /** Loose ground between the river bed and the rock. */
    soil: z.number().min(1).max(20),
  }).strict(),
  things: z.array(WorldThingSchema).max(40),
  events: z.array(WorldEventSchema).min(1).max(80),
  stops: z.array(WorldStopSchema).max(40).default([]),
}).strict();

export type WorldSpec = z.infer<typeof WorldSchema>;
