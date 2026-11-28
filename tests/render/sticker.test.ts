import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, expect } from "vitest";
import { loadChannel } from "../../src/config/channel.js";
import { loadTemplates } from "../../src/config/templates.js";
import { addStickerBorderToSvg, compileAnimatedStickerSequence, compileVideoStickers, rasterizeStickerSvg } from "../../src/render/sticker.js";
import { checkScriptJson } from "../../src/script/checks.js";
import { ScriptJsonSchema } from "../../src/script/scriptJson.js";

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <circle cx="100" cy="100" r="60" fill="#E84A3C" stroke="#1D1D1F" stroke-width="8"/>
</svg>`;

test("addStickerBorderToSvg expands viewBox and injects thin die-cut white border filter", () => {
  const out = addStickerBorderToSvg(SAMPLE_SVG);
  expect(out).toContain('id="__sticker_border__"');
  expect(out).toContain('operator="dilate" radius="5"');
  expect(out).toContain('flood-color="#FFFFFF"');
  expect(out).toContain('viewBox="-8 -8 216 216"');
});

test("rasterizeStickerSvg produces a valid transparent PNG buffer", () => {
  const png = rasterizeStickerSvg(SAMPLE_SVG, { borderPx: 12, width: 256 });
  expect(png.length).toBeGreaterThan(200);
  // PNG magic header: 89 50 4E 47 0D 0A 1A 0A
  expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
});

test("compileVideoStickers compiles assets/stickers/*.svg and caches by content hash", () => {
  const dir = mkdtempSync(join(tmpdir(), "sticker-test-"));
  try {
    const src = join(dir, "assets", "stickers");
    const out = join(dir, "render", "stickers");
    mkdirSync(src, { recursive: true });
    writeFileSync(join(src, "prisoner.svg"), SAMPLE_SVG);

    const first = compileVideoStickers(dir, out, { width: 256 });
    expect(first.built).toBe(1);
    expect(first.reused).toBe(0);
    expect(first.map.prisoner).toBe(join(out, "prisoner.png"));

    const second = compileVideoStickers(dir, out, { width: 256 });
    expect(second.built).toBe(0);
    expect(second.reused).toBe(1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("ScriptJsonSchema accepts visualMode 2.5d", () => {
  const parsed = ScriptJsonSchema.parse({
    version: 1,
    slug: "test-25d",
    topic: "Test 2.5D",
    format: "short-9x16",
    visualMode: "2.5d",
    voice: "am_fenrir",
    hook: { text: "Why did it work?", measuredSeconds: 1.5 },
    narrationSeconds: 15,
    scenes: [
      {
        id: "s1",
        role: "hook",
        narration: "Why did it work?",
        template: "title-card",
        pose: "pointing",
        onScreenText: ["TEST"],
        templateProps: { title: "TEST" },
        blender: { file: "scenes/s1.py", engine: "eevee", samples: 16, resolution: "720p" },
      },
    ],
    metadata: {
      title: "Test 2.5D",
      description: "Desc\n\nSources:\n- https://example.com",
      hashtags: ["#shorts", "#test", "#demo"],
      thumbnailText: "TEST",
    },
  });
  expect(parsed.visualMode).toBe("2.5d");
});

test("checkScriptJson allows geoMap scenes alongside blender scenes in 2.5d mode", () => {
  const ch = loadChannel("channels/wizzy-en/channel.json");
  const templates = loadTemplates();
  const md = {
    topic: "Test 2.5D Map",
    status: "approved" as const,
    hook: "Why did it work?",
    beats: [{ id: "b1", text: "It happened in London.", sources: ["https://example.com"] }],
    outro: "Follow for more.",
    checks: { hookSeconds: 1.5, narrationSeconds: 12, words: 12 },
    narrationHash: "abc",
  };
  const researchMd = "# Research\n\n- Fact https://example.com\n";
  const json = ScriptJsonSchema.parse({
    version: 1,
    slug: "test-25d-map",
    topic: "Test 2.5D Map",
    format: "short-9x16",
    visualMode: "2.5d",
    voice: ch.voice.id,
    hook: { text: "Why did it work?", measuredSeconds: 1.5 },
    narrationSeconds: 12,
    scenes: [
      {
        id: "s1",
        role: "hook",
        narration: "Why did it work?",
        template: "title-card",
        pose: ch.mascot.poses[0]!,
        onScreenText: ["TEST"],
        templateProps: { title: "TEST" },
        blender: { file: "scenes/s1.py", engine: "eevee", samples: 16, resolution: "720p" },
      },
      {
        id: "s2",
        role: "body",
        narration: "It happened in London.",
        template: "map-pin",
        pose: ch.mascot.poses[0]!,
        onScreenText: ["London"],
        templateProps: { place: "London" },
        sources: ["https://example.com"],
        geoMap: {
          to: { lat: 51.5, lon: -0.12, zoom: 3.5 },
          highlightCountries: ["United Kingdom"],
          pins: [{ label: "London", lat: 51.5, lon: -0.12 }],
          theme: "editorial-parchment",
        },
      },
      {
        id: "s3",
        role: "outro",
        narration: "Follow for more.",
        template: "call-to-action",
        pose: ch.mascot.poses[0]!,
        onScreenText: ["Follow for more."],
        templateProps: { text: "Follow for more." },
        blender: { file: "scenes/s3.py", engine: "eevee", samples: 16, resolution: "720p" },
      },
    ],
    metadata: {
      title: "Test 2.5D Map",
      description: "Desc\n\nSources:\n- https://example.com",
      hashtags: [...ch.channel.hashtagsAlways, "#test", "#demo"].slice(0, 4),
      thumbnailText: "TEST",
    },
  });
  const errs = checkScriptJson(json, { scriptMd: md, researchMd, channel: ch, templates });
  expect(errs.filter(e => !e.startsWith("script.md:"))).toEqual([]);
});

test("compileAnimatedStickerSequence renders cached 12fps PNG sequences with body/facial acting", () => {
  const dir = mkdtempSync(join(tmpdir(), "sticker-seq-test-"));
  try {
    const rigged = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 260">
      <g id="char-1-body" data-pivot="100 250">
        <g id="char-1-arm-r" data-pivot="135 140"><path d="M135,140 L175,110" stroke="#231812" stroke-width="10"/></g>
        <g id="char-1-torso"><rect x="70" y="130" width="60" height="110" fill="#22324A"/></g>
        <g id="char-1-head" data-pivot="100 120">
          <circle cx="100" cy="75" r="42" fill="#F3C197"/>
          <g id="char-1-mouth" data-pivot="100 95"><ellipse cx="100" cy="95" rx="10" ry="6" fill="#231812"/></g>
        </g>
      </g>
    </svg>`;
    const actor = {
      id: "char-1" as const,
      action: "cheer_pump" as const,
      expression: "excited" as const,
      reactions: [{ atPct: 0.5, action: "shock_recoil" as const, expression: "shocked" as const }],
    };
    const first = compileAnimatedStickerSequence(rigged, dir, {
      stem: "cop_anim",
      actor,
      durationSeconds: 0.5,
      seqFps: 6,
      renderFps: 6,
      width: 128,
    });
    expect(first.built).toBe(1);
    expect(first.frameCount).toBe(3);
    expect(first.firstFrame).toBe(join(dir, "cop_anim_seq", "cop_anim_0001.png"));

    const second = compileAnimatedStickerSequence(rigged, dir, {
      stem: "cop_anim",
      actor,
      durationSeconds: 0.5,
      seqFps: 6,
      renderFps: 6,
      width: 128,
    });
    expect(second.built).toBe(0);
    expect(second.reused).toBe(1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
