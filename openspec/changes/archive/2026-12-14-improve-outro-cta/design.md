# Design

## Context

`remotion/templates/CallToAction.tsx` renders the closing outro card (`role: "outro"`) over the final 3D scene (or 2D template background) in both `9:16` (`1080×1920`) and `16:9` (`1920×1080`) formats, supporting `outro.style: "pill"` and `"logo"` from `channels/<id>/channel.json` and colors from `channels/<id>/style_bible.yaml`. Currently, `"pill"` style uses a faint top/bottom `Scrim` (`0.06–0.10` opacity in the center), leaving bright 3D scenes competing with the CTA pill and raw `<img>` logo.

See `proposal.md` for motivation and `specs/outro-cta/spec.md` for behavioral requirements.

## Goals / Non-Goals

**Goals:**
- Unify both `pill` and `logo` outro styles on a smooth, high-contrast dark opacity backdrop (~0.72 base dim + deep edge vignette + warm radial spotlight centered on the CTA and logo).
- Upgrade the CTA graphic design with pure inline SVG illustrations (thumbs-up Like badge, Share arrow badge, ringing Bell badge, crisp `+`/check icon, animated pointer/cursor hand tapping the pill) and a framed glowing logo centerpiece.
- Add lightweight, CPU-friendly kinetic VFX (rotating radial light rays, tap-triggered dual shockwave rings, deterministic twinkling 4-point sparkles, and drifting bokeh/confetti motes).
- Extract all deterministic timing, tap kinematics, backdrop fade, and particle layout math into `remotion/lib/outro.ts` (browser- and Node-pure) so unit tests verify every frame calculation cleanly.

**Non-Goals:**
- Changing `script.json` or `channel.json` schemas (existing `outro.style`, `followLabel`, `showLine`, `hideOutroLogo` remain 100% sufficient and backwards-compatible).
- Adding external image/Lottie/video assets or WebGL shaders (pure SVG + CSS transforms keep CPU renders fast and zero-dependency).
- Changing QA rules or safe-zone layout boxes (`remotion/templates/boxes.ts` already places `9:16` and `16:9` outro regions cleanly).

## Decisions

### 1. Unified Dark Opacity Spotlight Backdrop (`OutroBackdrop`)
- **Decision:** Replace both `Scrim` (in `pill` style) and `Dim` (in `logo` style) with a single `OutroBackdrop` component driven by `outroBackdropOpacity(frame, at)` in `remotion/lib/outro.ts`:
  - Base dark wash ramping smoothly over ~8 frames (`easeOutCubic`) to `0.72` opacity (`rgba(10, 14, 24, 0.72)`).
  - Deep radial edge vignette (`rgba(6, 9, 18, 0.45)` at corners) framing the center.
  - Warm radial spotlight glow behind the centerpiece tinted gently with `c.highlight` / `c.accentBtn` at low alpha (`0.18–0.22`) so the Follow pill and channel logo read with crisp studio contrast against any 3D background.
- **Alternative considered:** Using CSS `backdrop-filter: blur(...)`. Rejected because Chromium software rendering in Remotion is noticeably slower with full-frame `backdrop-filter` blur on CPU-only renders, whereas layered dark opacity + radial gradients render at full speed with zero frame-time penalty.

### 2. Deterministic Pointer-Tap Choreography (`outroTapState`)
- **Decision:** Model the pointer hand glide, tap press, and click-burst in `remotion/lib/outro.ts`:
  - `at + 4`: Follow pill pops in with spring overshoot.
  - `at + 14..26`: Illustrated cursor hand glides smoothly from bottom-right (`+120px, +110px`) onto the pill's right side.
  - `at + 26..34`: Tap press! Pointer dips/scales down (`0.84×`), Follow pill squashes briefly (`0.93×`) and rebounds (`1.04×`), pill badge icon flashes with a warm highlight ring, and a dual shockwave burst (`burstP: 0..1`) expands outward from the pill.
  - After `at + 34`: Pointer settles gently or softly fades out while the pill resumes a subtle breathing pulse + periodic sheen sweep.
- **Rationale:** Gives the outro an unmistakable, modern kinetic call-to-action beat within the first ~1.2 seconds (at 30 fps) — well inside a typical 2.5–4.5 s outro scene.

### 3. Illustrated Micro-Badges & Glowing Logo Framing
- **Decision:**
  - Add a compact horizontal row of 3 crisp illustrated SVG badges above/below the Follow pill: **Like** (thumbs-up), **Share** (curved forward arrow), and **Bell** (notification bell with gentle ring wobble after tap), each in a bold-ink rounded badge styled from `c.offWhite`, `c.highlight`, `c.accentBtn`, and `INK`, staggered in with spring pop-ins (`at + 8`, `at + 12`, `at + 16`).
  - Wrap `ChannelLogo` (in `pill` style) in a luminous soft radial halo (`radial-gradient` glow + subtle drop-shadow + clean translucent badge/ring option) so even dark or intricate channel logos stand out sharply against the `0.72` dark backdrop, and upgrade `LogoOutro`'s framed card with matching glow halo and kinetic rays.
  - Keep all graphics strictly inside safe zones (`9:16` centered vertically above bottom UI; `16:9` respecting `ctaTextRegion` / side-by-side layout).

### 4. Pure Deterministic Kinetic VFX (`outroVfxParticles`)
- **Decision:** Generate 12–16 deterministic motes and 8 four-point sparkle stars in `remotion/lib/outro.ts` using golden-ratio/sine hashing (zero `Math.random()`):
  - **Rotating radial rays:** Lightweight SVG sunburst behind the centerpiece (`opacity ~0.09`, rotating slowly at `0.35 deg/frame`) masked radially so rays fade smoothly before edges.
  - **Sparkles:** 4-point SVG stars around the CTA/logo perimeter whose scale & opacity twinkle smoothly on staggered sine cycles, plus an extra bright twinkle right on the tap burst.
  - **Floating bokeh/confetti motes:** Small warm/accent circles and rounded pills drifting gently upward with subtle horizontal sway.

## Risks / Trade-offs

- **[Visual clutter in tight 9:16 or short outros]** → Keep micro-badges compact (`~58px` circles), keep radial rays subtle (`0.08–0.10` opacity), and limit motes/sparkles to small low-alpha accents around the perimeter so the Follow pill and channel logo remain the dominant focal points.
- **[Short outro scenes (< 2 s)]** → Trigger the backdrop fade immediately at `frame 0..8`, pill entrance at `at + 4`, badges at `at + 8..16`, and pointer tap at `at + 24` (~0.9 s at 30 fps) so even a short 2-second outro completes the full hero animation cleanly.
- **[Hardcoded channel text regression]** → Keep using `followLabel(plan)`, `plan.channelName`, `plan.outro?.tagline`, and `style_bible.yaml` palette exclusively; existing channel-agnostic tests enforce this automatically.
