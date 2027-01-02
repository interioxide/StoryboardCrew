import { createHash } from "node:crypto";

export class ScriptFormatError extends Error {
  override name = "ScriptFormatError";
}

import { TURNS, type Turn } from "./markup.js";
import { ON_SCREEN_KINDS, type OnScreenKind } from "./markup.js";
export { CTA_KINDS, ON_SCREEN_KINDS, type CtaKind, type OnScreenKind } from "./markup.js";

/** A scripted on-screen text item (`OnScreen: <kind>: <text>`); kind is "" when the line is malformed (reported by checks). */
export type OnScreenItem = { kind: OnScreenKind | ""; text: string };

/**
 * chapter: long-form only — this beat opens a new chapter (a re-hook) with this title.
 * direction: optional non-spoken cinematic note (mood, visual/audio intent) for scene-director & audio-engineer.
 * onScreen: scripted on-screen text for this beat. cta: this beat is a call to action (raw value; checks validate it).
 * turns: one-take videos — what this beat brings to the chain, in order; an unknown word is kept in badTurns.
 */
export type Beat = { id: string; text: string; sources: string[]; chapter?: string; direction?: string; onScreen?: OnScreenItem[]; cta?: string; turns?: Turn[]; badTurns?: string[] };
export type ParsedScript = {
  topic: string;
  status: "draft" | "approved";
  hook: string;
  /** Not spoken: 3–8 big words shown over the hook (`TitleCard:` line in ## Hook). */
  titleCard?: string;
  beats: Beat[];
  shoutout?: string | null;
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
      let chapter: string | undefined;
      let direction: string | undefined;
      let cta: string | undefined;
      const turns: Turn[] = [], badTurns: string[] = [];
      const onScreen: OnScreenItem[] = [];
      for (const line of lines.slice(1)) {
        const m = line.match(/^\s*Sources:\s*(.*)$/i);
        const ch = line.match(/^\s*Chapter:\s*(.*)$/i);
        const dir = line.match(/^\s*Direction:\s*(.*)$/i);
        const os = line.match(/^\s*OnScreen:\s*(.*)$/i);
        const ct = line.match(/^\s*Cta:\s*(.*)$/i);
        const tn = line.match(/^\s*Turn:\s*(.*)$/i);
        if (tn) for (const t of tn[1]!.toLowerCase().split(/[,\s]+/).filter(Boolean)) (TURNS as readonly string[]).includes(t) ? turns.push(t as Turn) : badTurns.push(t);
        else if (m) sources = m[1].split(/[,\s]+/).filter(Boolean);
        else if (ch) chapter = clean(ch[1]) || undefined;
        else if (dir) direction = clean(dir[1]) || undefined;
        else if (os) onScreen.push(parseOnScreen(os[1]));
        else if (ct) cta = clean(ct[1]).toLowerCase() || undefined;
        else textLines.push(line);
      }
      const text = clean(textLines.join(" "));
      if (!id || !text) throw new ScriptFormatError(`beat "${id || "?"}" has no narration text`);
      return {
        id, text, sources,
        ...(chapter ? { chapter } : {}),
        ...(direction ? { direction } : {}),
        ...(onScreen.length ? { onScreen } : {}),
        ...(cta ? { cta } : {}),
        ...(turns.length ? { turns } : {}),
        ...(badTurns.length ? { badTurns } : {}),
      };
    });
}

/** "pop: ₱4.2 billion" → { kind: "pop", text: "₱4.2 billion" }; an unknown or missing kind keeps kind "". */
function parseOnScreen(raw: string): OnScreenItem {
  const m = raw.match(/^\s*([A-Za-z-]+)\s*:\s*(.*)$/);
  const kind = m?.[1]?.toLowerCase() ?? "";
  if (m && (ON_SCREEN_KINDS as readonly string[]).includes(kind)) return { kind: kind as OnScreenKind, text: clean(m[2]!) };
  return { kind: "", text: clean(raw) };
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
  const hookLines = (sec.get("hook") ?? "").split("\n");
  const titleCard = hookLines.map(l => l.match(/^\s*TitleCard:\s*(.*)$/i)?.[1]).find(t => t !== undefined);
  const hook = clean(hookLines.filter(l => !/^\s*TitleCard:/i.test(l)).join(" "));
  if (!hook) throw new ScriptFormatError('missing or empty "## Hook" section');
  if (!sec.has("beats")) throw new ScriptFormatError('missing "## Beats" section');
  const beats = parseBeats(sec.get("beats")!);
  if (beats.length === 0) throw new ScriptFormatError('"## Beats" has no "### b1" beats');
  const shoutoutText = clean(sec.get("shoutout") ?? "");
  const outroText = clean(sec.get("outro") ?? "");
  const tc = titleCard !== undefined ? clean(titleCard) : "";
  return { topic, status: statusRaw, hook, ...(tc ? { titleCard: tc } : {}), beats, shoutout: shoutoutText || null, outro: outroText || null, checks: parseChecks(sec.get("checks")), narrationHash: parseHash(sec.get("checks")) };
}

export function narrationParts(s: ParsedScript): string[] {
  return [s.hook, ...s.beats.map(b => b.text), ...(s.shoutout ? [s.shoutout] : []), ...(s.outro ? [s.outro] : [])];
}

export function computeNarrationHash(s: ParsedScript): string {
  return createHash("sha1").update(clean(narrationParts(s).join(" "))).digest("hex").slice(0, 12);
}
