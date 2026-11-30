import { test, expect } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { buildMirrors, codexName, parseFrontmatter } from "../../src/agents/mirrors.js";

const roles = readdirSync(".claude/agents").filter(f => f.endsWith(".md")).map(f => f.slice(0, -3));
const commands = readdirSync(".claude/commands").filter(f => f.endsWith(".md")).map(f => f.slice(0, -3));
const mirrors = buildMirrors(".");

test("every generated Antigravity / Codex copy is up to date (run: npm run sync-agents)", () => {
  for (const f of mirrors) {
    expect(existsSync(f.path), `${f.path} missing`).toBe(true);
    expect(readFileSync(f.path, "utf8"), `${f.path} is stale`).toBe(f.content);
  }
});

test.each(roles)("%s exists for Antigravity and Codex", role => {
  const agy = parseFrontmatter(readFileSync(`.agents/agents/${role}.md`, "utf8"));
  expect(agy.fm.name).toBe(role);
  expect(agy.fm.description.length).toBeGreaterThan(20);
  expect(agy.fm.subagent).toBe("true");
  // Antigravity hangs on unknown tool names, so no `tools:` list is written.
  expect(agy.fm.tools).toBeUndefined();
  expect(agy.body).toContain("## Tool limits");

  const toml = readFileSync(`.codex/agents/${role}.toml`, "utf8");
  expect(toml).toContain(`name = "${codexName(role)}"`);
  expect(toml).toMatch(/^description = ".{20,}"$/m);
  expect(toml).toMatch(/^developer_instructions = '''\n[\s\S]*## Tool limits[\s\S]*'''\n$/m);
});

test("Codex agent names are unique snake_case", () => {
  const names = roles.map(codexName);
  for (const n of names) expect(n).toMatch(/^[a-z][a-z0-9_]*$/);
  expect(new Set(names).size).toBe(names.length);
});

test("tool limits follow the Claude tools: line", () => {
  const limits = (role: string) => readFileSync(`.agents/agents/${role}.md`, "utf8");
  expect(limits("scene-reviewer")).toContain("- Run shell commands: **no**");
  expect(limits("scriptwriter")).toContain("- Run shell commands: yes");
  expect(limits("historical-auditor")).toContain("- Search the web and open pages: yes");
  expect(limits("qa-reviewer")).toContain("- Create or change files: **no** (report only)");
});

test.each(commands)("/%s is a skill that Antigravity and Codex can run", cmd => {
  const p = `.agents/skills/${cmd}/SKILL.md`;
  expect(existsSync(p), p).toBe(true);
  const { fm, body } = parseFrontmatter(readFileSync(p, "utf8"));
  expect(fm.name ?? cmd).toBe(cmd);
  expect(fm.description?.length ?? 0).toBeGreaterThan(20);
  expect(body).not.toContain("$ARGUMENTS");
});

test("Codex web search is on for the roles that open sources", () => {
  expect(readFileSync(".codex/config.toml", "utf8")).toMatch(/^web_search = "live"$/m);
});
