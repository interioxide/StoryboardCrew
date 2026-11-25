import React from "react";
import { continueRender, delayRender } from "remotion";
import { fontsReady } from "./theme";

/** Renders children only after the font has loaded, so text measurement uses the real font. */
export const FontGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [handle] = React.useState(() => delayRender("Loading Nunito"));
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    fontsReady.then(() => { setReady(true); continueRender(handle); });
  }, [handle]);
  return ready ? <>{children}</> : null;
};
