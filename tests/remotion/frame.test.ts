import { test, expect } from "vitest";
import { readFileSync } from "node:fs";

/** Remotion files that must take the frame size from the plan, not hard-code 1080×1920. */
const FILES = [
  "remotion/Short.tsx",
  "remotion/fx/FxOverlay.tsx",
  "remotion/characters/CharacterCast.tsx",
  "remotion/three/Scene3D.tsx",
  "remotion/three/Character2D3D.tsx",
  "remotion/three/SetPieces.tsx",
  "remotion/Thumbnail.tsx",
  "remotion/captions/Captions.tsx",
  "remotion/FollowBadge.tsx",
  "remotion/Root.tsx",
];

test("no hard-coded 1080/1920 frame sizes in Remotion frame plumbing", () => {
  const offenders: string[] = [];
  for (const file of FILES) {
    readFileSync(file, "utf8").split("\n").forEach((line, i) => {
      if (/\b(1080|1920)\b/.test(line) && !line.includes("// not a frame size")) offenders.push(`${file}:${i + 1}: ${line.trim()}`);
    });
  }
  expect(offenders).toEqual([]);
});
