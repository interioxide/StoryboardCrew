/** Deterministic 2-frame horizontal sync micro-twitch on scene cuts (authentic analog CRT switch). */
export function crtSyncTwitchPx(sceneFrame: number): number {
  if (sceneFrame === 0) return 4;
  if (sceneFrame === 1) return -2;
  return 0;
}
