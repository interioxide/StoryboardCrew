# Tasks

## 1. Pure Outro Animation & VFX Math (`remotion/lib/outro.ts`)

- [x] 1.1 Extend `remotion/lib/outro.ts` with deterministic helper functions: `outroBackdropOpacity(frame, at)` (smooth fade to ~0.72), `outroTapState(frame, at)` (pointer glide offset, tap press scale, pill squash-and-rebound, click-burst progress `0..1`), and `outroVfxParticles(frame, at, wide)` (deterministic twinkling 4-point sparkles, drifting bokeh/confetti motes, and radial ray angle); verify determinism, bounds, and tap timing with unit tests in `tests/remotion/outro.test.ts`.

## 2. Upgraded Outro Backdrop, Illustrated Graphics & VFX (`remotion/templates/CallToAction.tsx`)

- [x] 2.1 Implement `OutroBackdrop` (smooth ~0.72 dark opacity wash + deep edge vignette + warm radial spotlight) and `OutroVfxLayer` (subtle rotating SVG radial rays, click-burst dual shockwave rings, twinkling 4-point SVG sparkles, and drifting bokeh/confetti motes) in `remotion/templates/CallToAction.tsx`, wired to both `pill` and `logo` styles in `9:16` and `16:9`.
- [x] 2.2 Upgrade `FollowPill` (3D-gloss bevel, specular highlight, tap squash/rebound, animated `+`/check badge, dual sheen/ripple), add illustrated SVG `PointerTap` cursor hand and `SocialActionRow` (Like thumbs-up, Share arrow, ringing Bell micro-badges), and wrap `ChannelLogo` / `LogoOutro` in a luminous glowing halo so both CTA and logo pop cleanly against the dark backdrop; verify with `npm run typecheck` and `tests/remotion/outro.test.ts`.

## 3. Documentation & Full Verification

- [x] 3.1 Update `docs/STYLE_GUIDE.md` and `README.md` (where outro CTA styling is described) to note the dark spotlight backdrop, illustrated CTA graphics, and kinetic outro VFX, and verify docs match the implementation.
- [x] 3.2 Run `npm run typecheck` and `npm test` and confirm all unit tests and type checks pass with zero errors.
