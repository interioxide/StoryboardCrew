/** npm run model-catalogue — rewrites docs/MODEL_CATALOG.md from the registered parts and ready-made models. */
import { writeFileSync } from "node:fs";
import { CATALOGUE_PATH, catalogueMarkdown } from "../script/modelCatalogue.js";

writeFileSync(CATALOGUE_PATH, catalogueMarkdown());
console.log(`wrote ${CATALOGUE_PATH}`);
