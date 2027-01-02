/**
 * Inline script tag & emphasis parser.
 * Example: "[smug][point_viewer] Obviously, the Romans *loved* this. [sting]"
 */

export const EXPRESSION_TAGS = new Set([
  "neutral", "curious", "shocked", "mind_blown", "thinking", "smug", "laughing",
  "disgusted", "scared", "angry", "sad", "suspicious", "sleepy", "excited", "deadpan", "grin",
]);

export const POSE_TAGS = new Set([
  "present", "point_object", "point_viewer", "point_up", "count_fingers", "shrug",
  "facepalm", "think_chin", "whisper", "gasp", "arms_crossed", "lean",
  "hold_prop", "run_panic", "celebrate", "sneak", "collapse", "peek_from_edge",
]);

export const AUDIO_EVENT_TAGS = new Set(["sting", "riser", "record_scratch", "silence", "reveal", "pause"]);

/** What a coloured caption word stands for in a one-take video; a marked word without one of these is a key word. */
export const MEANING_TAGS = ["danger", "water"] as const;
export type WordMeaning = (typeof MEANING_TAGS)[number];
const isMeaning = (name: string): name is WordMeaning => (MEANING_TAGS as readonly string[]).includes(name);

export type ScriptCue = {
  kind: "expression" | "pose" | "audio" | "ambience" | "control";
  value: string;
  wordIndex: number;
};

export type ParsedTaggedLine = {
  /** Spoken plain text with all [tags] and *asterisks* removed (safe for TTS & captions). */
  spokenText: string;
  /** Words in order (punctuation preserved on each word token). */
  words: string[];
  /** Word indices marked with *emphasis* for keyword highlight + gesture/head accent. */
  emphasisWordIndices: number[];
  /** Marked words with a meaning, by word index: `[danger]*word*`, `[water]*word*`. */
  meanings: Record<number, WordMeaning>;
  /** Meaning tags with no marked word right after them. */
  strayMeanings: WordMeaning[];
  /** Extracted expression, pose, audio, ambience, and control cues anchored to word indices. */
  cues: ScriptCue[];
  /** True if the line contains a deliberate [freeze] beat (exempt from max_static_s). */
  hasFreeze: boolean;
  /** True if the line contains a deliberate [pause] beat (exempt from max_silence_gap_s). */
  hasPause: boolean;
  /** True if the line marks a music [reveal] cut/switch. */
  hasReveal: boolean;
};

const TAG_RE = /\[([a-z0-9_:-]+)\]/gi;

export function parseTaggedNarration(raw: string): ParsedTaggedLine {
  const cues: ScriptCue[] = [];
  const words: string[] = [];
  const emphasisWordIndices: number[] = [];
  const meanings: Record<number, WordMeaning> = {};
  const strayMeanings: WordMeaning[] = [];
  let pending: WordMeaning | undefined;
  const setPending = (m: WordMeaning) => { if (pending) strayMeanings.push(pending); pending = m; };
  let hasFreeze = false;
  let hasPause = false;
  let hasReveal = false;

  // Tokenize preserving [tag] markers and whitespace-separated words
  const tokens = raw.match(/\[[^\]]+\]|[^\s]+/g) ?? [];
  for (const tok of tokens) {
    const tagMatch = tok.match(/^\[([a-z0-9_:-]+)\]$/i);
    if (tagMatch) {
      const name = tagMatch[1]!.toLowerCase();
      const wordIndex = words.length;
      if (isMeaning(name)) setPending(name);
      else if (EXPRESSION_TAGS.has(name)) {
        cues.push({ kind: "expression", value: name, wordIndex });
      } else if (POSE_TAGS.has(name)) {
        cues.push({ kind: "pose", value: name, wordIndex });
      } else if (name.startsWith("ambience:")) {
        cues.push({ kind: "ambience", value: name.slice("ambience:".length), wordIndex });
      } else if (name === "freeze") {
        hasFreeze = true;
        cues.push({ kind: "control", value: "freeze", wordIndex });
      } else if (AUDIO_EVENT_TAGS.has(name)) {
        if (name === "pause") hasPause = true;
        if (name === "reveal") hasReveal = true;
        cues.push({ kind: "audio", value: name, wordIndex });
      } else {
        cues.push({ kind: "control", value: name, wordIndex });
      }
      continue;
    }

    // Handle inline [tag] stuck directly onto a word (e.g., "[smug]Obviously")
    let cleanTok = tok.replace(TAG_RE, (_, inner: string) => {
      const name = inner.toLowerCase();
      const wordIndex = words.length;
      if (isMeaning(name)) setPending(name);
      else if (EXPRESSION_TAGS.has(name)) cues.push({ kind: "expression", value: name, wordIndex });
      else if (POSE_TAGS.has(name)) cues.push({ kind: "pose", value: name, wordIndex });
      else if (name.startsWith("ambience:")) cues.push({ kind: "ambience", value: name.slice("ambience:".length), wordIndex });
      else if (name === "freeze") { hasFreeze = true; cues.push({ kind: "control", value: "freeze", wordIndex }); }
      else if (AUDIO_EVENT_TAGS.has(name)) {
        if (name === "pause") hasPause = true;
        if (name === "reveal") hasReveal = true;
        cues.push({ kind: "audio", value: name, wordIndex });
      }
      return "";
    });

    if (!cleanTok) continue;
    const isEmph = /\*[^*]+\*/.test(cleanTok);
    cleanTok = cleanTok.replace(/\*/g, "");
    if (!cleanTok) continue;
    if (pending) { if (isEmph) meanings[words.length] = pending; else strayMeanings.push(pending); pending = undefined; }
    if (isEmph) emphasisWordIndices.push(words.length);
    words.push(cleanTok);
  }

  if (pending) strayMeanings.push(pending);

  return {
    spokenText: words.join(" "),
    words,
    emphasisWordIndices,
    meanings,
    strayMeanings,
    cues,
    hasFreeze,
    hasPause,
    hasReveal,
  };
}

/** Convenience helper: strips all inline [tags] and *emphasis* markers for TTS synthesis. */
export function stripScriptTags(raw: string): string {
  return parseTaggedNarration(raw).spokenText;
}
