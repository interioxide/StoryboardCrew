/** Plain data with typed arrays and points in it, to and from one file. Pure. */
import * as THREE from "three";

const KINDS = { Float32Array, Uint32Array, Int32Array, Uint16Array, Uint8Array } as const, MAGIC = "SCPK";
type Name = keyof typeof KINDS;

export function pack(value: unknown): Uint8Array {
  const parts: Uint8Array[] = []; let at = 0;
  const json = JSON.stringify(walk(value)), head = new TextEncoder().encode(json), start = Math.ceil((12 + head.length) / 4) * 4, out = new Uint8Array(start + at);
  function walk(v: unknown): unknown {
    if (v instanceof THREE.Vector3) return { $v: v.toArray() };
    if (ArrayBuffer.isView(v)) { const a = v as Float32Array, bytes = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), from = at; parts.push(bytes); at += Math.ceil(bytes.length / 4) * 4; return { $a: v.constructor.name, from, n: a.length }; }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, walk(x)]));
    return v;
  }
  out.set(new TextEncoder().encode(MAGIC), 0); new DataView(out.buffer).setUint32(4, head.length, true); out.set(head, 12);
  let p = start; for (const b of parts) { out.set(b, p); p += Math.ceil(b.length / 4) * 4; }
  return out;
}
/** The data again, or undefined when the file is something else. */
export function unpack(file: ArrayBuffer): unknown {
  const all = new Uint8Array(file); if (all.length < 12 || new TextDecoder().decode(all.subarray(0, 4)) !== MAGIC) return undefined;
  const long = new DataView(file).getUint32(4, true), start = Math.ceil((12 + long) / 4) * 4;
  return JSON.parse(new TextDecoder().decode(all.subarray(12, 12 + long)), (_, v) => {
    if (v && typeof v === "object") { if (Array.isArray(v.$v)) return new THREE.Vector3(...(v.$v as [number, number, number])); if (v.$a in KINDS) return new KINDS[v.$a as Name](file, start + v.from, v.n); }
    return v;
  });
}
/** A short name for a text, the same everywhere. */
export function nameOf(text: string): string {
  let a = 0x811c9dc5, b = 0x1b873593; for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x85ebca6b) ^ (b >>> 13); }
  return [a, b].map(n => (n >>> 0).toString(16).padStart(8, "0")).join("");
}
