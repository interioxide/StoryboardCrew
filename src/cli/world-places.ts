/** Prints the places that can change during a one-take video (`Shot: world`), for the coordinator of /make-video. */
import { pathToFileURL } from "node:url";
import { JOBS, THING_KINDS, WORLD_ACTIONS } from "../../remotion/lib/world/actions.js";
import { AROUND, FORM_KINDS, LAYERS, SURFACES, WATERS } from "../../remotion/lib/world/land.js";
import { PLACES, readyPlaces, type PlaceInfo } from "../../remotion/lib/world/places.js";

/** What a writer might expect from the lists but the world cannot do. */
const LIMITS = "anything not listed (animals, trains, ships, crowds), the inside of a house, people sitting, speaking or getting hurt, and ground sliding down in one piece (it can only be dug, washed out, lifted or lowered)";
/** What a described place is put together from, and what it still cannot be. */
const LAND = `  made of: landforms (${FORM_KINDS.join(", ")}), layers below (${LAYERS.join(", ")}), water (${WATERS.join(", ")}), surfaces (${SURFACES.join(", ")}), surroundings (${AROUND.join(", ")})
  only here: wave (one wave over a sea or lake and up the land, with the sea drawing back first if wanted), lift (ground that rises, sinks or breaks for good)
  not yet: water running down a slope (each body of water lies level; show the gap getting deeper, the lake dropping and the low ground filling), lava, ash, fire, ice that breaks, caves, waterfalls, rooms, cities close up, the sky, space or a body`;

export function main(deps: { log: (s: string) => void; places?: Record<string, PlaceInfo> }): number {
  const ready = readyPlaces(deps.places ?? PLACES);
  if (!ready.length) deps.log("No place is ready to be changed yet; a one-take can still go through ordinary places (Shot: places).");
  for (const [name, p] of ready) deps.log(`${name}: ${p.fits}${name === "land" ? `\n${LAND}` : ""}`);
  // Every place can hold the same things and actions, so they are listed once.
  if (ready.length) deps.log(`things: ${THING_KINDS.join(", ")}\nactions: ${WORLD_ACTIONS.join(", ")}\njobs for people: ${JOBS.join(", ")}\ncan't be shown: ${LIMITS}`);
  if (ready.length) deps.log("any other story: a one-take through ordinary places, indoors or outdoors (Shot: places)");
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) process.exit(main({ log: console.log }));
