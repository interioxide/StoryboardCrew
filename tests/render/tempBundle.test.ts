import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { tempBundle } from "../../src/render/tempBundle.js";

vi.mock("@remotion/bundler", () => ({
  bundle: async (o: { onDirectoryCreated: (dir: string) => void }) => {
    const dir = mkdtempSync(join(tmpdir(), "fake-bundle-"));
    o.onDirectoryCreated(dir);
    writeFileSync(join(dir, "bundle.js"), "");
    return dir;
  },
}));

it("removes only its own bundle folder, and can be asked twice", async () => {
  const [a, b] = [await tempBundle({ entryPoint: "x" }), await tempBundle({ entryPoint: "x" })];
  a.remove();
  a.remove();
  expect(existsSync(a.serveUrl)).toBe(false);
  expect(existsSync(b.serveUrl)).toBe(true);
  b.remove();
  expect(existsSync(b.serveUrl)).toBe(false);
});

it("is the only way the project makes a bundle, so none is left behind", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter(f => f.endsWith(".ts") && !f.endsWith("tempBundle.ts"));
  expect(files.filter(f => /import\("@remotion\/bundler"\)|from "@remotion\/bundler"/.test(readFileSync(join("src", f), "utf8")))).toEqual([]);
});
