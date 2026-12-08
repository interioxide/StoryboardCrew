import { test, expect } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { expandNumbersForTts, stripEnglishMarks } from "../../src/render/numbers.js";
import { createElevenLabsSynthesizer, splitEnglishPieces } from "../../src/tts/synthesize.js";
import { localizedDateScenes } from "../../src/qa/validate.js";
import type { ScriptJson } from "../../src/script/scriptJson.js";

const LINES = [
  "Pero noong March 2025, inaresto pa rin siya sa Maynila.",
  "Noong Marso 5, 2025, nagsara.",
  "noong 5 March 2025",
  "Noong January 20, may multa.",
  "Mula 2008-11-14 hanggang ngayon.",
  "Noong 1944, walang petsa.",
  "Mula Enero hanggang Marso.",
];

test("marking dates keeps the spoken words identical (unmarked text and cache keys unchanged)", () => {
  for (const l of LINES) expect(stripEnglishMarks(expandNumbersForTts(l, { markEnglishDates: true }))).toBe(expandNumbersForTts(l));
});

test("month dates are wrapped for English; bare years and month names are not", () => {
  const m = (l: string) => expandNumbersForTts(l, { markEnglishDates: true });
  expect(m(LINES[0]!)).toBe("Pero noong ⟦March twenty twenty five⟧, inaresto pa rin siya sa Maynila.");
  expect(m(LINES[1]!)).toBe("Noong ⟦March fifth, twenty twenty five⟧, nagsara.");
  expect(m(LINES[2]!)).toBe("noong ⟦March fifth, twenty twenty five⟧");
  expect(m(LINES[3]!)).toBe("Noong ⟦January twentieth⟧, may multa.");
  expect(m(LINES[4]!)).toBe("Mula ⟦November fourteenth, two thousand eight⟧ hanggang ngayon.");
  expect(m(LINES[5]!)).not.toContain("⟦");
  expect(m(LINES[6]!)).toBe("Mula January hanggang March.");
  expect(expandNumbersForTts(LINES[0]!)).not.toContain("⟦");
});

test("splitEnglishPieces orders pieces and drops joining punctuation", () => {
  expect(splitEnglishPieces("Pero noong ⟦March twenty twenty five⟧, inaresto pa rin siya.")).toEqual([
    { text: "Pero noong", english: false },
    { text: "March twenty twenty five", english: true },
    { text: "inaresto pa rin siya.", english: false },
  ]);
  expect(splitEnglishPieces("⟦May first⟧.")).toEqual([{ text: "May first", english: true }]);
});

function fakeSynth(respond: (body: any) => Response = () => new Response(new Uint8Array([1]), { status: 200 })) {
  const bodies: any[] = [];
  let joined: string[] = [];
  const synth = createElevenLabsSynthesizer(
    { engine: "elevenlabs", id: "v", speed: 1.1, modelId: "eleven_v4" },
    {
      apiKey: "k",
      fetchImpl: (async (_u: unknown, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body));
        bodies.push(body);
        return respond(body);
      }) as typeof fetch,
      toWavFromMp3: async (_mp3, wav) => writeFileSync(wav, "RIFF"),
      concatWavs: async (parts, out) => { joined = parts; writeFileSync(out, "RIFF"); },
    },
  );
  return { synth, bodies, joined: () => joined };
}

test("ElevenLabs voices a marked date as its own English request and joins the pieces in order", async () => {
  const { synth, bodies, joined } = fakeSynth();
  const out = join(mkdtempSync(join(tmpdir(), "en-")), "s2.wav");
  await synth.toWav("Pero noong ⟦March twenty twenty five⟧, inaresto pa rin siya.", out);
  expect(bodies.map(b => [b.text, b.language_code])).toEqual([
    ["Pero noong", undefined],
    ["March twenty twenty five", "en"],
    ["inaresto pa rin siya.", undefined],
  ]);
  expect(joined()).toEqual([0, 1, 2].map(i => `${out}.part${i}.wav`));
});

test("a line without marks is one request with no language_code", async () => {
  const { synth, bodies } = fakeSynth();
  await synth.toWav("Noong 1944, walang petsa.", join(mkdtempSync(join(tmpdir(), "en-")), "a.wav"));
  expect(bodies).toHaveLength(1);
  expect(bodies[0].language_code).toBeUndefined();
});

test("if the model rejects language_code, the English piece is retried without it", async () => {
  const { synth, bodies } = fakeSynth(b =>
    b.language_code ? new Response('{"detail":"language_code is not supported for this model"}', { status: 400 }) : new Response(new Uint8Array([1]), { status: 200 }));
  await synth.toWav("Noong ⟦March twenty twenty five⟧, umalis siya.", join(mkdtempSync(join(tmpdir(), "en-")), "b.wav"));
  expect(bodies.map(b => [b.text, b.language_code])).toEqual([
    ["Noong", undefined],
    ["March twenty twenty five", "en"],
    ["March twenty twenty five", undefined],
    ["umalis siya.", undefined],
  ]);
});

test("QA flags a date the voice said in Tagalog, not one said in English", () => {
  const script = { scenes: [
    { id: "s2", narration: "Pero noong March 2025, inaresto pa rin siya sa Maynila." },
    { id: "s3", narration: "Noong November 1923, mahal ang tinapay." },
    { id: "s4", narration: "Kasi noong 2016, inilunsad niya ito." },
  ] } as unknown as ScriptJson;
  const heard = {
    s2: "Pero ng Mars wadalwang libut dalwang putlima, inaresto parin siya sa mainila.",
    s3: "Noong November 1923, mahal ang tinapay.",
    s4: "Kasi noong dalawang libo, inilunsad niya ito.",
  };
  expect(localizedDateScenes(script, heard)).toEqual(["s2"]);
});
