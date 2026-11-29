# 2D Visual, Motion & Audio Style Guide

Human-readable companion to [`channels/<id>/style_bible.yaml`](../channels/<id>/style_bible.yaml). **Never hardcode numbers from this guide in code** — always read `channels/<id>/style_bible.yaml`.

## 1. Canvas & Safe Zones (9:16 Vertical & 16:9 Landscape)
- **9:16 Vertical (default, `"short-9x16"`):**
  - **Canvas:** `1080×1920`, internal animation rhythm `24 fps` exported at `30 fps`.
  - **UI Safe Zones:** Never place captions, labels, or focal faces inside the **bottom 20%** (`y > 1536`), **right 12%** (`x > 950`), or **top 8%** (`y < 154`).
  - **Full-Bleed Foreground:** Keep focal action between `y = 340..1300`, **but always continue perspective ground, waves, shadows, or silhouettes down to `y = 1920`** — never leave a flat empty lower-third slab.
- **16:9 Landscape (`"landscape-16x9"`):**
  - **Canvas:** `1920×1080` at `30 fps` (defaults in `src/config/styleBible.ts`; overridable per channel under `formats.landscape-16x9`).
  - **Title-Safe Margins:** `top: 5%`, `bottom: 8%`, `left/right: 4%`. Captions sit in the lower band (`position_y_pct: 0.86`) over a soft dark gradient scrim; keep the bottom ~14% and top headline band (`y = 60..220`) visually calm.
  - **Wide Staging:** Compose wide from the start (SVG `viewBox="0 0 1920 1080"`, characters on thirds with looking room; never stretched or pillarboxed 9:16 art).

## 2. Color & Line Discipline
- **Do:** Use 60% low-saturation atmospheric backdrop, 30% cohesive midground, and 10% vivid hero accent.
- **Don't:** Never use pure `#000000` or pure `#FFFFFF` on character/art palettes (use `#1D1D1F` ink and `#F7F4EC` warm off-white).
- **Line Weights:** `7px` outer silhouette, `3.5px` interior details, `none` on distant background silhouettes (`layer-bg`).
- **Light & Shadow:** Top-left key light; soft `multiply` cast shadows at `20%` opacity.

## 3. Motion & Easing
- **Do:** Use `ease_in`, `ease_out`, `ease_in_out`, `back`, `elastic`, or `bounce` (`remotion/lib/easing.ts`). Move heads, hands, and props along gentle arcs (`arcPoint`).
- **Don't:** **Linear motion is banned** unless explicitly flagged `{ mechanical: true }` (e.g., spinning gears or conveyor belts).
- **Timing Rhythm (at 24 fps, scaled automatically to 30 fps):**
  - Anticipation: `3–6f` · Action: `2–6f` · Overshoot/settle: `4–8f` · Text pop: `7f` (`0 → 110% → 100%`) · Transitions: `≤ 10f`.
- **Alive Layer:** When the optional host appears, blinks (`2–5s` + 15% double blink), breathing (`1.5% / 3.5s`), eye darts (`1.5–4s`), moving holds (`max_static_s = 1.0s`), and 2–3 frame secondary-chain lag are always on unless `[freeze]`.

## 4. Pacing & Camera
- Visual change every **1.5–3.0 s** (cut, camera move, reveal, or caption beat).
- Motion active on **Frame 1** of the hook (`≤ 2 s`); include a mid-video **re-hook at 40–55%**.
- **Camera Rate Limit:** Maximum **2** `shake` or `whip_pan` moves per 10 seconds (`rateLimitCameraEvents`).
- **Accessibility:** Maximum **3** flashes per second (`maxFlashesInAnySecond`).

## 5. Captions & Audio
- **Captions:** `Montserrat Black` (free Google Font), `≤ 5` words on screen, mid-screen (`y = 62%`), `8px` dark stroke, `*keyword*` + active-word highlight in `#FFE14D`.
- **Audio:** Locked TTS profile + `channels/<id>/pronunciation.yaml`, broadcast voice chain (`80 Hz` HPF, `250 Hz` mud cut, `4 kHz` presence lift, de-ess, `3.5:1` comp, limiter, silence gap trim `> 0.3s`), SFX `1` frame early with `≥ 90 Hz` low-cut & variant pitch rotation, sidechain music ducking (`-25` to `-18 dB`), two-pass `loudnorm` to **`-14 LUFS` / `-1 dBTP` @ `48 kHz`**.
