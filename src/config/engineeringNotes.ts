import { z } from "zod";

const text = z.string().trim().min(1);

/** Words on engineering scenes, in the channel's language. `{n}` is a number. */
export const EngineeringNotesSchema = z.object({
  scale: text.default("Shown {n}× life size"),
  slowed: text.default("Slowed {n}×"),
  typical: text.default("Typical timing"),
  square: text.default("1 square = {n}"),
  cooler: text.default("cooler"),
  hotter: text.default("hotter"),
  intake: text.default("Intake"),
  compression: text.default("Compression"),
  power: text.default("Power"),
  exhaust: text.default("Exhaust"),
});

export type EngineeringNotes = z.infer<typeof EngineeringNotesSchema>;
