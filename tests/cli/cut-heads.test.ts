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
