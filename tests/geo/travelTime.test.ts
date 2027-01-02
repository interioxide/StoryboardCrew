import { describe, expect, it } from "vitest";
import { arrivalLines, hoursAt, travelHours } from "../../src/geo/travelTime.js";

/** Published first arrivals: Hilo from University of Washington's tsunami pages, Japan from USGS Circular 1187. */
const PAST = [
  { event: "1960 Chile to Hilo", from: [-38.2, -73.4], to: [19.73, -155.06], hours: 14.8 },
  { event: "1960 Chile to Japan", from: [-38.2, -73.4], to: [38.4, 141.5], hours: 22 },
  { event: "1946 Aleutians to Hilo", from: [53.3, -163], to: [19.73, -155.06], hours: 4.9 },
];

describe("tsunami travel times", () => {
  it.each(PAST)("$event within 10%", ({ from, to, hours }) => {
    const computed = hoursAt(travelHours(from[0]!, from[1]!), to[0]!, to[1]!);
    expect(Math.abs(computed - hours) / hours).toBeLessThan(0.1);
  });

  it("draws each hour's line farther from the source than the one before", () => {
    const time = travelHours(-38.2, -73.4);
    const farthest = (h: number) => Math.min(...arrivalLines(time, h).flat().map(p => (p[0] < 0 ? p[0] : p[0] - 360)));
    expect(farthest(8)).toBeLessThan(farthest(4));
  });
});
