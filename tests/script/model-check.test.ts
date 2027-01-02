import { describe, expect, test } from "vitest";
import { loadChannel } from "../../src/config/channel.js";
import { loadTemplates } from "../../src/config/templates.js";
import { checkScriptJson } from "../../src/script/checks.js";
import { parseScriptMd } from "../../src/script/scriptMd.js";

const SAMPLE_MD = `# Script: Test

Status: approved
Voice: am_fenrir
TitleCard: Test Hook

## Hook
Here is a quick test hook.

## Beats
### b1
- Line: A prop sits on the table.
- OnScreen: Test
- Visual: Show the prop

## Checks
- hookSeconds: 1.5
- narrationSeconds: 3.5
`;

describe("script model prop validation", () => {
  test("reports missing or unlicensed modelId via checkModel callback", () => {
    const channel = loadChannel("channels/wizzy-en/channel.json");
    const templates = loadTemplates();
    const scriptMd = parseScriptMd(SAMPLE_MD);

    const scriptJson = {
      version: 1,
      topic: "Test",
      slug: "test",
      channel: "wizzy-en",
      voice: channel.voice.id,
      format: "short-9x16",
      presentation: "cinematic",
      hook: { text: "Here is a quick test hook.", measuredSeconds: 1.5 },
      narrationSeconds: 3.5,
      scenes: [
        {
          id: "s1",
          role: "hook",
          narration: "Here is a quick test hook.",
          template: "title-card",
          pose: "talking",
          onScreenText: ["Test Hook"],
          templateProps: { title: "Test Hook" },
          characters: [],
          scene3d: {
            lighting: "day",
            camera: "dolly-in",
            props: [{ type: "model", model: "missing-fridge", x: 0, z: 0, scale: 1 }],
          },
        },
        {
          id: "s2",
          role: "body",
          narration: "A prop sits on the table.",
          template: "fact-card",
          pose: "talking",
          onScreenText: ["Test"],
          templateProps: { label: "Test" },
          characters: [],
          scene3d: { lighting: "day", camera: "dolly-in" },
        },
      ],
      metadata: {
        title: "Test Video",
        description: "Test description",
        hashtags: ["#test", "#shorts"],
        thumbnailText: "TEST HOOK",
      },
    };

    const errs = checkScriptJson(scriptJson, {
      channel,
      templates,
      scriptMd,
      checkModel: (id) => (id === "missing-fridge" ? `missing 3D model file assets/models/${id}.glb` : null),
    });
    expect(errs.some(e => e.includes("missing-fridge"))).toBe(true);
  });
});
