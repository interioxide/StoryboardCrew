import { describe, expect, it } from "vitest";
import { scaleNotes, spanNote, timeNotes } from "../../remotion/lib/engineering/notes.js";
import { EngineeringNotesSchema } from "../../src/config/engineeringNotes.js";

const notes = EngineeringNotesSchema.parse({});

describe("scale notes", () => {
  it("says nothing at life size", () => {
    expect(scaleNotes(1, undefined, notes)).toEqual([]);
  });

  it("states how much faster or slower a process runs", () => {
    expect(timeNotes(3600, 6, notes)).toEqual(["Sped up 600×"]);
    expect(timeNotes(0.5, 6, notes)).toEqual(["Slowed 12×"]);
    expect(timeNotes(6, 6, notes)).toEqual([]);
    expect(spanNote("5,000 years", "1,000,000 years", notes)).toBe("Takes 5,000 years to 1,000,000 years");
  });

  it("states enlargement, reduction and exaggeration", () => {
    expect(scaleNotes(6, undefined, notes)).toEqual(["Shown 6× life size"]);
    expect(scaleNotes(1 / 500, undefined, notes)).toEqual(["Scale 1:500"]);
    expect(scaleNotes(0.002, { of: "height", times: 3 }, notes)).toEqual(["Scale 1:500", "Height exaggerated 3×"]);
  });
});
