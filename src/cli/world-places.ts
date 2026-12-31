/** Prints the places a one-take video can happen in, for the coordinator of /make-video. */
import { pathToFileURL } from "node:url";
import { PLACES, readyPlaces, type PlaceInfo } from "../../remotion/lib/world/places.js";

export function main(deps: { log: (s: string) => void; places?: Record<string, PlaceInfo> }): number {
  const ready = readyPlaces(deps.places ?? PLACES);
  if (!ready.length) deps.log("No place is ready for one-take videos yet; use separate scenes.");
  for (const [name, p] of ready) deps.log(`${name}: ${p.fits}`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) process.exit(main({ log: console.log }));
