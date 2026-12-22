import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { expect, test } from "vitest";
import { main } from "../../src/cli/cut-heads.js";
import type { SegmentMask } from "../../src/assets/photoHeadCrop.js";

async function writeTexturedJpg(path: string, w = 240, h = 240): Promise<void> {
  const buf = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3;
      const noise = ((x * 41 + y * 19) ^ (x * y)) & 0x3f;
      buf[i] = 135 + noise;
      buf[i + 1] = 105 + ((noise * 3) & 0x3f);
      buf[i + 2] = 90 + ((noise * 5) & 0x3f);
    }
  }
  await sharp(buf, { raw: { width: w, height: h, channels: 3 } }).jpeg().toFile(path);
}

function circle(w: number, h: number, cx: number, cy: number, r: number): Uint8Array {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) out[y * w + x] = 255;
    }
  }
  return out;
}

test("cut-heads writes heads/<id>.png and heads/manifest.json for usable photos", async () => {
  const dir = mkdtempSync(join(tmpdir(), "cut-heads-"));
  mkdirSync(join(dir, "refs"), { recursive: true });
  await writeTexturedJpg(join(dir, "refs", "rizal.jpg"));
  writeFileSync(join(dir, "refs", "manifest.json"), JSON.stringify({
    photoMode: true,
    entries: [
      { id: "rizal", status: "ok", file: "refs/rizal.jpg", sourceUrl: "https://commons.wikimedia.org/wiki/File:Rizal.jpg", license: "Public domain" },
      { id: "lapulapu", status: "none", sourceUrl: null },
    ],
  }));

  const out: string[] = [];
  const code = await main([dir], {
    log: s => out.push(s),
    err: s => out.push(s),
    segment: async (): Promise<SegmentMask[]> => [
      { label: "skin", width: 240, height: 240, data: circle(240, 240, 120, 120, 56) },
      { label: "hair", width: 240, height: 240, data: circle(240, 240, 120, 82, 58) },
      { label: "l_eye", width: 240, height: 240, data: circle(240, 240, 100, 110, 7) },
      { label: "nose", width: 240, height: 240, data: circle(240, 240, 120, 126, 7) },
    ],
  });
  expect(code).toBe(0);
  expect(existsSync(join(dir, "heads", "rizal.png"))).toBe(true);
  expect(existsSync(join(dir, "heads", "lapulapu.png"))).toBe(false);
  const manifest = JSON.parse(readFileSync(join(dir, "heads", "manifest.json"), "utf8"));
  expect(manifest.heads).toHaveLength(1);
  expect(manifest.heads[0]).toMatchObject({
    id: "rizal",
    file: "heads/rizal.png",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Rizal.jpg",
    license: "Public domain",
  });
});

test("cut-heads exits 1 and omits PNG when no face is detected", async () => {
  const dir = mkdtempSync(join(tmpdir(), "cut-heads-fail-"));
  mkdirSync(join(dir, "refs"), { recursive: true });
  await writeTexturedJpg(join(dir, "refs", "empty.jpg"));
  writeFileSync(join(dir, "refs", "manifest.json"), JSON.stringify({
    photoMode: true,
    entries: [{ id: "empty", status: "ok", file: "refs/empty.jpg" }],
  }));
  const errs: string[] = [];
  const code = await main([dir], {
    log: () => {},
    err: s => errs.push(s),
    segment: async () => [],
  });
  expect(code).toBe(1);
  expect(existsSync(join(dir, "heads", "empty.png"))).toBe(false);
  expect(errs.join("\n")).toMatch(/no usable human face/i);
});

test("cut-heads skips unusable variants and orphans without failing, whatever the listing order", async () => {
  const dir = mkdtempSync(join(tmpdir(), "cut-heads-variants-"));
  mkdirSync(join(dir, "refs"), { recursive: true });
  for (const [id, w] of [["jane", 240], ["jane_happy", 240], ["jane_shocked", 200]] as const) await writeTexturedJpg(join(dir, "refs", `${id}.jpg`), w, w);
  await writeTexturedJpg(join(dir, "refs", "bob_happy.jpg"));
  writeFileSync(join(dir, "refs", "manifest.json"), JSON.stringify({ entries: [
    { id: "jane_happy", person: "jane", variant: "happy", status: "ok", file: "refs/jane_happy.jpg" },
    { id: "jane_shocked", person: "jane", variant: "shocked", status: "ok", file: "refs/jane_shocked.jpg" },
    { id: "bob_happy", person: "bob", variant: "happy", status: "ok", file: "refs/bob_happy.jpg" },
    { id: "bob", status: "failed" },
    { id: "jane", status: "ok", file: "refs/jane.jpg" },
  ] }));
  const logs: string[] = [];
  const segment = async (bytes: Buffer): Promise<SegmentMask[]> => (await sharp(bytes).metadata()).width === 200 ? [] : [
    { label: "skin", width: 240, height: 240, data: circle(240, 240, 120, 120, 56) },
    { label: "hair", width: 240, height: 240, data: circle(240, 240, 120, 82, 58) },
    { label: "l_eye", width: 240, height: 240, data: circle(240, 240, 100, 110, 7) },
    { label: "nose", width: 240, height: 240, data: circle(240, 240, 120, 126, 7) },
  ];
  const run = () => main([dir], { log: s => logs.push(s), err: s => logs.push(s), segment });
  expect(await run()).toBe(0);
  const heads = () => JSON.parse(readFileSync(join(dir, "heads", "manifest.json"), "utf8")).heads;
  expect(heads().map((h: { id: string }) => h.id)).toEqual(["jane", "jane_happy"]);
  expect(heads()[1]).toMatchObject({ person: "jane", variant: "happy", file: "heads/jane_happy.png" });
  expect(existsSync(join(dir, "heads", "jane_shocked.png"))).toBe(false);
  expect(logs.join("\n")).toMatch(/jane_shocked: skipped variant/);
  expect(logs.join("\n")).toMatch(/bob_happy: skipped variant \(bob has no usable main photo\)/);
  // A second run keeps the cached cutouts and their variant links.
  expect(await run()).toBe(0);
  expect(heads()[1]).toMatchObject({ person: "jane", variant: "happy" });
});

test.each([["a head", 0.6, 0], ["clothing scraps", 3, 1]] as const)("cut-heads retries with a square crop when the eyes are lost, then judges %s", async (_what, halfWidth, wantCode) => {
  const dir = mkdtempSync(join(tmpdir(), "cut-heads-square-"));
  mkdirSync(join(dir, "refs"), { recursive: true });
  await writeTexturedJpg(join(dir, "refs", "smile.jpg"), 600, 900);
  writeFileSync(join(dir, "refs", "manifest.json"), JSON.stringify({ entries: [{ id: "smile", status: "ok", file: "refs/smile.jpg" }] }));
  const sizes: string[] = [];
  const code = await main([dir], {
    log: () => {}, err: () => {},
    segment: async (bytes): Promise<SegmentMask[]> => {
      const { width: w = 0, height: h = 0 } = await sharp(bytes).metadata();
      sizes.push(w === h ? "square" : "tall");
      const at = (label: string, dy: number, r: number) => {
        const data = circle(w, h, w / 2, h * 0.45 + dy, r).slice();
        // An oval taller than wide, like a real face, so the padded crop is tall.
        if (label === "skin") for (let i = 0; i < data.length; i++) {
          const dx = Math.abs((i % w) - w / 2), dy2 = Math.abs(Math.floor(i / w) - h * 0.45);
          const wide = w === h && halfWidth > 1; // the retry misreads a wide strip as skin
          data[i] = wide ? (dx < r && dy2 < r / 3 ? 255 : 0) : dx > r * 0.6 ? 0 : data[i]!;
        }
        return { label, width: w, height: h, data };
      };
      return [at("skin", 0, 70), at("nose", 8, 8), ...(w === h ? [at("l_eye", -15, 5)] : [])];
    },
  });
  expect(sizes).toEqual(["tall", "tall", "square"]);
  expect(code).toBe(wantCode);
  expect(existsSync(join(dir, "heads", "smile.png"))).toBe(wantCode === 0);
});
