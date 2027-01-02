import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { THING_KINDS, WORLD_ACTIONS } from "../../remotion/lib/world/actions.js";
import { AROUND, FORM_KINDS, LAYERS, SURFACES, WATERS } from "../../remotion/lib/world/land.js";
import { PLACE_KINDS, PLACES, readyPlaces } from "../../remotion/lib/world/places.js";
import { main as newVideo } from "../../src/cli/new-video.js";
import { cameraConsistencyErrors } from "../../src/cli/validate.js";
import { main as worldPlaces } from "../../src/cli/world-places.js";
import { readBriefCamera } from "../../src/config/channels.js";
import { WorldSchema } from "../../src/script/worldSchema.js";

const READY = { river: { fits: "crossings and bridges", ready: true }, street: { fits: "shops", ready: false } };

describe("places for one-take videos", () => {
  it("lists every place the script accepts, each with the stories it fits", () => {
    expect(WorldSchema.shape.place.options.map(o => o.shape.kind.value).sort()).toEqual([...PLACE_KINDS].sort());
    for (const p of Object.values(PLACES)) expect(p.fits.length).toBeGreaterThan(20);
  });
  it("prints only what is ready, or says there is nothing", () => {
    const say = (places: typeof READY | Record<string, never>) => { const out: string[] = []; expect(worldPlaces({ log: s => out.push(s), places })).toBe(0); return out; };
    const lines = say(READY).join("\n");
    expect(lines).toMatch(/^river: crossings and bridges\n/);
    expect(lines).not.toContain("street");
    // Taken from the lists the script schema uses, so nothing missing or extra is offered.
    const list = (label: string) => lines.match(new RegExp(`^${label}: (.*)$`, "m"))![1]!.split(", ");
    expect(list("things")).toEqual([...THING_KINDS]);
    expect(list("actions")).toEqual([...WORLD_ACTIONS]);
    expect(lines).not.toContain("made of:");
    // A described place also says what it can be put together from, all of it and nothing else.
    const land = say({ land: { fits: "coasts and lakes", ready: true } } as never).join("\n");
    for (const names of [FORM_KINDS, LAYERS, WATERS, SURFACES, AROUND]) expect(land).toContain(`(${names.join(", ")})`);
    expect(say({})).toEqual([expect.stringMatching(/No place is ready/)]);
    expect(readyPlaces(READY)).toHaveLength(1);
  });
});

it("offers the river and any land and water, and says that the inside of a body is not built yet", () => {
  expect(readyPlaces().map(([name]) => name)).toEqual(["river", "land"]);
  const out: string[] = [];
  worldPlaces({ log: s => out.push(s) });
  expect(out.join("\n")).toMatch(/^land: .*coasts and the sea floor.*waves/m);
  expect(out.join("\n")).toMatch(/not yet: .*\ba body$/m);
});

describe("--camera", () => {
  const make = (args: string[]) => {
    const root = mkdtempSync(join(tmpdir(), "camera-")), out: string[] = [], err: string[] = [];
    const code = newVideo(["Bridge", "--channel", "wizzy-en", ...args], { root, today: "2026-12-31", log: s => out.push(s), err: s => err.push(s) });
    const dir = join(root, "videos/wizzy-en/bridge");
    return { code, err: err.join(), made: existsSync(join(root, "videos")), brief: existsSync(dir) ? readFileSync(join(dir, "brief.md"), "utf8") : "" };
  };
  it("is written to the brief, and left out when not given", () => {
    for (const c of ["one-take", "one-take-cuts", "scenes"] as const) expect(readBriefCamera(make(["--camera", c]).brief)).toBe(c);
    expect(readBriefCamera(make(["--camera=scenes"]).brief)).toBe("scenes");
    expect(make([]).brief).not.toContain("Camera:");
  });
  it.each([
    ["an unknown style", ["--camera", "dramatic"], /one-take\|one-take-cuts\|scenes/],
  ])("makes nothing for %s", (_, args, why) => {
    expect(make(args)).toMatchObject({ code: 1, made: false, err: expect.stringMatching(why) });
  });
  it("works for a wide video, with the limits of a vertical one unless another length is given", () => {
    for (const c of ["one-take", "one-take-cuts"]) expect(make(["--camera", c, "--format", "16:9"]).brief).toMatch(new RegExp(`^Format: 16:9$[^]*^Camera: ${c}$[^]*^Duration: 60s$`, "m"));
    expect(make(["--camera", "one-take", "--format", "16:9", "--duration", "30"]).brief).toMatch(/^Duration: 30s$/m);
    expect(make(["--camera", "one-take"]).brief).not.toContain("Duration:");
    expect(make(["--camera", "scenes", "--format", "16:9"]).brief).not.toContain("Duration:");
  });
  it("must be a known style in the brief", () => { expect(() => readBriefCamera("Camera: wild")).toThrow(/not a camera style/); });
});

describe("the script against the brief", () => {
  const world = (cuts: number) => ({ stops: [{ look: "river", scene: "s1" }, ...Array.from({ length: cuts }, () => ({ look: "log", scene: "s2", cut: true }))] });
  it("accepts a script that does what the brief says, and anything when it says nothing", () => {
    for (const w of [undefined, world(0), world(9)]) expect(cameraConsistencyErrors(w, undefined, 5)).toEqual([]);
    expect(cameraConsistencyErrors(world(0), "one-take", 5)).toEqual([]);
    for (const n of [1, 5]) expect(cameraConsistencyErrors(world(n), "one-take-cuts", 5)).toEqual([]);
    expect(cameraConsistencyErrors(undefined, "scenes", 5)).toEqual([]);
  });
  it("says what does not match", () => {
    expect(cameraConsistencyErrors(world(1), "one-take", 5).join()).toMatch(/stop 2 \("log", scene s2\) is a cut.*remove `cut`/);
    for (const n of [0, 6]) expect(cameraConsistencyErrors(world(n), "one-take-cuts", 5).join()).toMatch(/needs 1 to 5/);
    expect(cameraConsistencyErrors(world(0), "scenes", 5).join()).toMatch(/remove the world/);
    for (const c of ["one-take", "one-take-cuts"] as const) expect(cameraConsistencyErrors(undefined, c, 5).join()).toMatch(/no "world"/);
  });
});
