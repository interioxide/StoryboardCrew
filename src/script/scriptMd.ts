import { createHash } from "node:crypto";

export class ScriptFormatError extends Error {
  override name = "ScriptFormatError";
}

export type Beat = { id: string; text: string; sources: string[] };
export type ParsedScript = {
  topic: string;
  status: "draft" | "approved";
  hook: string;
  beats: Beat[];
  outro: string | null;
  checks: Record<string, number>;
  narrationHash: string | null;
};

function sections(md: string): Map<string, string> {
  const map = new Map<string, string>();
  const parts = md.split(/^## +/m).slice(1);
  for (const p of parts) {
    const nl = p.indexOf("\n");
    const name = (nl === -1 ? p : p.slice(0, nl)).trim().toLowerCase();
    map.set(name, nl === -1 ? "" : p.slice(nl + 1));
  }
  return map;
}

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

function parseBeats(body: string): Beat[] {
  return body
    .split(/^### +/m)
    .slice(1)
    .map(chunk => {
      const lines = chunk.split("\n");
      const id = lines[0].trim();
      const textLines: string[] = [];
      let sources: string[] = [];
      for (const line of lines.slice(1)) {
        const m = line.match(/^\s*Sources:\s*(.*)$/i);
        if (m) sources = m[1].split(/[,\s]+/).filter(Boolean);
        else textLines.push(line);
      }
      const text = clean(textLines.join(" "));
      if (!id || !text) throw new ScriptFormatError(`beat "${id || "?"}" has no narration text`);
      return { id, text, sources };
    });
}

function parseHash(body: string | undefined): string | null {
  return (body ?? "").match(/^\s*narrationHash:\s*([0-9a-f]+)\s*$/m)?.[1] ?? null;
}

function parseChecks(body: string | undefined): Record<string, number> {
  const out: Record<string, number> = {};
  for (const line of (body ?? "").split("\n")) {
    if (/^\s*narrationHash:/.test(line)) continue;
    const m = line.match(/^\s*([A-Za-z]+):\s*([0-9.]+)\s*$/);
    if (m) out[m[1]] = Number(m[2]);
  }
  return out;
}

export function parseScriptMd(md: string): ParsedScript {
  const topic = md.match(/^# +Script:\s*(.+)$/m)?.[1].trim();
  if (!topic) throw new ScriptFormatError('missing "# Script: <topic>" title line');
  const statusRaw = md.match(/^Status:\s*(\S+)\s*$/m)?.[1].toLowerCase();
  if (statusRaw !== "draft" && statusRaw !== "approved")
    throw new ScriptFormatError(`"Status:" must be draft or approved (got ${statusRaw ?? "nothing"})`);
  const sec = sections(md);
  const hook = clean(sec.get("hook") ?? "");
  if (!hook) throw new ScriptFormatError('missing or empty "## Hook" section');
  if (!sec.has("beats")) throw new ScriptFormatError('missing "## Beats" section');
  const beats = parseBeats(sec.get("beats")!);
  if (beats.length === 0) throw new ScriptFormatError('"## Beats" has no "### b1" beats');
  const outroText = clean(sec.get("outro") ?? "");
  return { topic, status: statusRaw, hook, beats, outro: outroText || null, checks: parseChecks(sec.get("checks")), narrationHash: parseHash(sec.get("checks")) };
}

export function narrationParts(s: ParsedScript): string[] {
  return [s.hook, ...s.beats.map(b => b.text), ...(s.outro ? [s.outro] : [])];
}

export function computeNarrationHash(s: ParsedScript): string {
  return createHash("sha1").update(clean(narrationParts(s).join(" "))).digest("hex").slice(0, 12);
}
