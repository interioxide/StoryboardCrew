/**
 * Compact but line-based JSON for script.json: anything that fits on one line stays on one line, and only
 * bigger objects and arrays are split. Several AI roles read the whole file, and plain two-space indentation
 * makes it more than twice as long; short lines keep it easy to edit one at a time.
 */
export const SCRIPT_LINE_WIDTH = 160;

export function formatScriptJson(value: unknown, width = SCRIPT_LINE_WIDTH): string {
  return `${render(value, 0, 0, width)}\n`;
}

/** `used` is how much of the current line is taken before this value (indent and key). */
function render(value: unknown, depth: number, used: number, width: number): string {
  const flat = JSON.stringify(value);
  // One column is left for the trailing comma.
  if (value === null || typeof value !== "object" || used + flat.length < width) return flat;
  const inner = depth + 1;
  const pad = " ".repeat(inner);
  const items = Array.isArray(value)
    ? value.map(v => pad + render(v, inner, inner, width))
    : Object.entries(value).map(([k, v]) => {
        const key = `${JSON.stringify(k)}:`;
        return pad + key + render(v, inner, inner + key.length, width);
      });
  const [open, close] = Array.isArray(value) ? ["[", "]"] : ["{", "}"];
  if (items.length === 0) return flat;
  return `${open}\n${items.join(",\n")}\n${" ".repeat(depth)}${close}`;
}
