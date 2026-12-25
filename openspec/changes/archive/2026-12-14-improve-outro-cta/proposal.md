# Proposal

## Why

The current outro CTA (`remotion/templates/CallToAction.tsx`) leaves the center of the frame nearly undimmed (`0.06–0.10` opacity in `pill` style), so the closing 3D scene competes directly with the Follow button and channel logo. In addition, the CTA graphic itself is minimal (a flat pill with a plain `+` glyph and an unframed raw `<img>` logo) with only a single ring pulse, lacking the polish, visual hierarchy, and celebratory kinetic energy expected of modern Shorts/Reels end cards.

## What Changes

- **Smooth dark opacity backdrop & radial spotlight:** Replace the faint center scrim in `pill` style and flat dim in `logo` style with a unified, smoothly fading dark opacity backdrop (`~72%` base dim), deep edge vignette, and warm radial spotlight centered behind the CTA and channel logo so both pop cleanly over any 3D scene or template background.
- **Upgraded graphic illustrations:**
  - **3D-gloss Follow pill:** Richer layered bevel, top specular gloss highlight, crisp illustrated `+` / check-on-tap badge, animated sheen sweep, and tactile press-down squash when clicked.
  - **Animated pointer tap:** Illustrated vector cursor/hand that glides smoothly onto the Follow pill, taps it with a press impulse, and triggers a crisp click-ripple & burst.
  - **Illustrated Like / Share / Bell micro-badges:** Crisp custom SVG social action badges (thumbs-up, share arrow, ringing bell) staggered with spring pop-in and subtle bounce around the CTA.
  - **Framed glowing channel logo:** Soft luminous backdrop halo, subtle dark-contrast drop shadow / badge framing, and smooth spring entrance so channel logos stay bold and legible against every background.
- **Festive kinetic VFX (100% deterministic, CPU-friendly):**
  - Subtle rotating radial light rays behind the CTA centerpiece.
  - Expanding dual click-burst shockwave rings timed to the pointer tap.
  - Deterministic twinkling 4-point sparkles and gently drifting bokeh/confetti motes computed purely from frame number (zero `Math.random()`).
- **Pure animation math & tests:** Extend `remotion/lib/outro.ts` with deterministic outro timing, pointer-tap kinematics, sparkle/mote layout, and backdrop fade helpers, covered by unit tests in `tests/remotion/outro.test.ts`.
- **Both layouts & styles:** Apply across both `pill` and `logo` outro styles and both `9:16` portrait and `16:9` landscape layouts, reading all colors from `channels/<id>/style_bible.yaml` and labels/visibility flags from `channels/<id>/channel.json`.

### Impact on Existing Videos

**Yes — existing videos with an outro scene (`role: "outro"`) will render differently** with a darker, higher-contrast spotlight backdrop, richer illustrated CTA graphics (upgraded pill, animated pointer tap, Like/Share/Bell badges, glowing logo), and festive kinetic VFX. Every existing `script.json` and `channel.json` remains 100% compatible with zero edits required.

## Capabilities

### New Capabilities
- `outro-cta`: High-contrast dark-opacity spotlight backdrop, illustrated CTA graphics (3D-gloss Follow pill, animated pointer tap, Like/Share/Bell micro-badges, glowing framed channel logo), and deterministic kinetic VFX (radial rays, click shockwave, twinkling sparkles, drifting light motes) for `pill` and `logo` outro cards in `9:16` and `16:9`.

### Modified Capabilities
<!-- No existing main spec requirements are changing. -->

## Impact

- **Pure outro math (`remotion/lib/`):** `remotion/lib/outro.ts` (deterministic backdrop opacity, pointer-tap trajectory & click pulse, sparkle/mote particle generator).
- **Outro template (`remotion/templates/`):** `remotion/templates/CallToAction.tsx` (dark spotlight backdrop, SVG illustrations for Like/Share/Bell & pointer hand, upgraded `FollowPill`, framed glowing `ChannelLogo`, upgraded `LogoOutro`, and kinetic VFX layer).
- **Tests & docs:** `tests/remotion/outro.test.ts` (determinism, backdrop fade bounds, tap/click pulse timing, particle bounds), `docs/STYLE_GUIDE.md` / `docs/ARCHITECTURE.md` / `README.md` if user-facing outro behavior descriptions need updating.
- **Constraints:** Follows `AGENTS.md`, `channels/<id>/style_bible.yaml`, and `channels/<id>/channel.json` — free/OSS, zero hardcoded channel names/labels, zero `Math.random()`, zero render-time network calls, and CPU-only friendly SVG/CSS rendering.
