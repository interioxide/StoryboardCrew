/** Loads the prepared human model once and holds the render until it is there. A model that cannot be read stops the render. */
import { useEffect, useState } from "react";
import { useThree } from "@react-three/fiber";
import { cancelRender, continueRender, delayRender, staticFile } from "remotion";
import { readPeopleModel, type PeopleModel } from "../../lib/people/model";

let loaded: PeopleModel | undefined;
let loading: Promise<PeopleModel> | undefined;
/** The model, loaded once for a tab. */
export const loadPeopleModel = () => (loading ??= fetch(staticFile("models/people.bin"))
  .then(r => { if (!r.ok) throw new Error(`the 3D people model is missing (${r.status}); run npm run build-people`); return r.arrayBuffer(); })
  .then(b => (loaded = readPeopleModel(b))));

export function usePeopleModel(): PeopleModel | undefined {
  const { advance } = useThree();
  const [model, setModel] = useState(loaded);
  const [handle] = useState(() => (loaded ? undefined : delayRender("3D people model")));
  useEffect(() => {
    if (handle === undefined) return;
    loadPeopleModel().then(m => setModel(m), e => cancelRender(e));
  }, [handle]);
  // The frame was drawn without anyone in it, so it is drawn again first.
  useEffect(() => { if (model && handle !== undefined) { advance(performance.now()); continueRender(handle); } }, [model, handle, advance]);
  return model;
}
