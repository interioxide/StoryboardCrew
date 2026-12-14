# outro-cta Specification

## Purpose

Defines the visual presentation, high-contrast dark opacity spotlight backdrop, illustrated CTA graphics, and deterministic kinetic VFX for the closing outro end card across both `pill` and `logo` styles in `9:16` and `16:9` formats.

## Requirements

### Requirement: Dark opacity backdrop and radial spotlight
The outro CTA SHALL render a smoothly fading dark opacity overlay (~72% peak opacity) with a deep edge vignette and a soft radial spotlight behind the CTA and channel logo so foreground graphics stay high-contrast over any 3D or 2D background.

#### Scenario: Backdrop fades in smoothly over the closing scene
- **WHEN** an outro scene renders from frame 0 through the CTA reveal window
- **THEN** the dark overlay ramps smoothly from transparent to ~0.72 opacity over the opening transition frames and frames the centerpiece with a radial spotlight and vignette

#### Scenario: Applies consistently to pill and logo outro styles
- **WHEN** a channel uses either `outro.style: "pill"` or `outro.style: "logo"` in `9:16` or `16:9`
- **THEN** both styles render over the unified dark opacity spotlight backdrop without obscuring the foreground CTA or logo

### Requirement: Illustrated CTA graphics and glowing channel logo
The outro CTA SHALL render illustrated vector graphics styled from the channel's `style_bible.yaml` and `channel.json`, including a 3D-gloss Follow pill, an animated pointer hand that glides in and taps the pill with press feedback, illustrated Like/Share/Bell micro-badges, and a framed glowing channel logo (when not hidden).

#### Scenario: Animated pointer taps the Follow pill
- **WHEN** the outro progresses past the Follow pill entrance
- **THEN** an illustrated pointer glides onto the pill, triggers a press-down squash impulse on the pill, and emits a click-ripple reaction

#### Scenario: Respects channel flags and style bible colors
- **WHEN** `channel.json` sets `hideOutroLogo: true`, `outro.showLine: false`, or a localized `outro.followLabel`
- **THEN** the outro omits the logo or headline accordingly, displays the channel's `followLabel`, and derives all accent, highlight, stroke, and off-white colors from `style_bible.yaml`

### Requirement: Deterministic festive kinetic VFX
The outro CTA SHALL layer CPU-friendly, frame-deterministic kinetic VFX behind and around the CTA centerpiece—including subtle rotating radial light rays, click-burst shockwave rings, twinkling 4-point sparkles, and drifting bokeh/confetti motes—computed purely from frame number with no `Math.random()`.

#### Scenario: VFX evaluation is frame-order deterministic
- **WHEN** outro VFX particle positions, sparkle twinkles, and tap-burst intensities are computed for the same frame in any order
- **THEN** every value is identical and stays within expected normalized bounds without relying on mutable frame state
