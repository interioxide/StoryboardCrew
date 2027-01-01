import { readFileSync } from "node:fs";
import { readPeopleModel } from "../../remotion/lib/people/model.js";

const b = readFileSync("assets/models/people/people.bin");
export const model = readPeopleModel(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
