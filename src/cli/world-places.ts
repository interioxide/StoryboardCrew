/** Prints the places a one-take video can happen in, for the coordinator of /make-video. */
import { pathToFileURL } from "node:url";
import { JOBS, THING_KINDS, WORLD_ACTIONS } from "../../remotion/lib/world/actions.js";
import { PLACES, readyPlaces, type PlaceInfo } from "../../remotion/lib/world/places.js";

export function main(deps: { log: (s: string) => void; places?: Record<string, PlaceInfo> }): number {
  const ready = readyPlaces(deps.places ?? PLACES);
  if (!ready.length) deps.log("No place is ready for one-take videos yet; use separate scenes.");
  for (const [name, p] of ready) deps.log(`${name}: ${p.fits}`);
  // Every place can hold the same things and actions, so they are listed once.
  if (ready.length) deps.log(`things: ${THING_KINDS.join(", ")}\nactions: ${WORLD_ACTIONS.join(", ")}\njobs for people: ${JOBS.join(", ")}`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) process.exit(main({ log: console.log }));
