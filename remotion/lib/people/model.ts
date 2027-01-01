/** Reads the prepared human model (made by `npm run build-people`). Pure. */

export type PeopleMeta = {
  version: 1; source: string; commit: string;
  points: number;
  /** Where each part's points and triangles are. */
  parts: Record<string, { from: number; to: number; tris: [number, number] }>;
  /** `head` and `tail` are points of their own, after the mesh's. */
  bones: { name: string; parent: number; head: number; tail: number }[];
  /** Middle and front of each eyeball: right, then left. */
  eyes: { middle: number; front: number }[];
  /** Points `from`..`from + count` of the moved points; `step` metres for each unit. */
  shapes: Record<string, { from: number; count: number; step: number }>;
  blocks: Record<"rest" | "tris" | "boneIndex" | "boneWeight" | "lips" | "movedPoint" | "movedBy", [offset: number, length: number]>;
};

export type PeopleModel = {
  meta: PeopleMeta;
  rest: Float32Array; tris: Uint16Array; boneIndex: Uint8Array; boneWeight: Float32Array;
  /** 0 to 255: how much a point belongs to the lips. */
  lips: Uint8Array;
  movedPoint: Uint16Array; movedBy: Int16Array;
};

const KINDS = { rest: Float32Array, tris: Uint16Array, boneIndex: Uint8Array, boneWeight: Float32Array, lips: Uint8Array, movedPoint: Uint16Array, movedBy: Int16Array } as const;

/** Throws when the file is not whole. */
export function readPeopleModel(data: ArrayBuffer): PeopleModel {
  const view = new DataView(data);
  if (data.byteLength < 8 || view.getUint32(0, false) !== 0x50504c31) throw new Error("not a people model");
  const size = view.getUint32(4, true);
  if (8 + size > data.byteLength) throw new Error("cut short");
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 8, size))) as PeopleMeta;
  if (meta.version !== 1) throw new Error(`version ${String(meta.version)} is not known`);
  const out: Record<string, unknown> = { meta };
  for (const [name, Kind] of Object.entries(KINDS)) {
    const [offset, length] = meta.blocks[name as keyof typeof KINDS];
    if (8 + size + offset + length * Kind.BYTES_PER_ELEMENT > data.byteLength) throw new Error("cut short");
    out[name] = new Kind(data, 8 + size + offset, length);
  }
  return out as PeopleModel;
}

/** Adds a shape, `amount` strong, to points. */
export function addShape(m: PeopleModel, points: Float32Array, name: string, amount: number): void {
  if (!amount) return;
  const s = m.meta.shapes[name];
  if (!s) throw new Error(`the people model has no shape "${name}"`);
  const k = s.step * amount;
  for (let i = s.from; i < s.from + s.count; i++) {
    const p = m.movedPoint[i]! * 3;
    points[p]! += m.movedBy[i * 3]! * k; points[p + 1]! += m.movedBy[i * 3 + 1]! * k; points[p + 2]! += m.movedBy[i * 3 + 2]! * k;
  }
}
