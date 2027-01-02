/**
 * The bodies of a scene's crowds. A render finds them made ready in `models/crowd/` (`src/people/crowds.ts`); where they are
 * missing, as in the Studio, they are made here. Holds the frame until they are there.
 */
import { useEffect, useState } from "react";
import { useThree } from "@react-three/fiber";
import { cancelRender, continueRender, delayRender, staticFile } from "remotion";
import type { SceneEra } from "../../../src/script/scriptJson.js";
import type { Crowd, Kind } from "../../lib/people/crowd";
import { unpack } from "../../lib/people/pack";
import type { People3d } from "../../lib/people/settings";
import { bodyName, makeBody, Models, type CrowdBody } from "./CrowdBody";
import { loadPeopleModel } from "./usePeopleModel";

const ready = new Map<string, CrowdBody>(), loading = new Map<string, Promise<unknown>>();
const TIMEOUT = 120_000;

async function load(name: string, k: Kind, settings: People3d, era: SceneEra | undefined, fine: number) {
  const r = await fetch(staticFile(`models/crowd/${name}.bin`)).catch(() => undefined), body = r?.ok ? (unpack(await r.arrayBuffer()) as CrowdBody | undefined) : undefined;
  if (body) { ready.set(name, body); return; }
  console.warn(`crowd: ${name} was not made ready before the render, so it is made in the page`);
  const models = new Models(await loadPeopleModel()); try { ready.set(name, makeBody(models, k, settings, era, fine)); } finally { models.dispose(); }
}

export function useCrowdBodies(planned: readonly Crowd[], settings: People3d, era: SceneEra | undefined, fine: number): ((k: Kind) => CrowdBody) | undefined {
  const { advance } = useThree(), name = (k: Kind) => bodyName(k, settings, era, fine), kinds = new Map(planned.flatMap(c => c.kinds).map(k => [name(k), k])), key = [...kinds.keys()].join(), there = () => [...kinds.keys()].every(n => ready.has(n));
  const [handle] = useState(() => (there() ? undefined : delayRender("people of a 3D crowd", { timeoutInMilliseconds: TIMEOUT }))), [, again] = useState(0), all = there();
  useEffect(() => {
    if (there()) return;
    let here = true;
    Promise.all([...kinds].map(([n, k]) => { let l = loading.get(n); if (!l) loading.set(n, (l = load(n, k, settings, era, fine))); return l; })).then(() => { if (here) again(n => n + 1); }, e => cancelRender(e));
    return () => { here = false; };
    // The names hold everything that a body depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  // The frame was drawn without the crowd, so it is drawn again first.
  useEffect(() => { if (all && handle !== undefined) { advance(performance.now()); continueRender(handle); } }, [all, handle, advance]);
  return all ? k => ready.get(name(k))! : undefined;
}
