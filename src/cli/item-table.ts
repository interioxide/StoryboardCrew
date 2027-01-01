/** Writes the table of clothes and held items into `docs/SCRIPT_SYNTAX.md` from the item list. */
import { readFileSync, writeFileSync } from "node:fs";
import { itemTable } from "../script/wardrobeRules.js";

const DOC = "docs/SCRIPT_SYNTAX.md", FROM = "<!-- items:start -->", TO = "<!-- items:end -->", text = readFileSync(DOC, "utf8"), [a, b] = [text.indexOf(FROM), text.indexOf(TO)];
if (a < 0 || b < a) throw new Error(`${DOC} has no ${FROM} … ${TO}`);
writeFileSync(DOC, `${text.slice(0, a + FROM.length)}\n${itemTable()}\n${text.slice(b)}`);
console.log(`Wrote the item table to ${DOC}`);
