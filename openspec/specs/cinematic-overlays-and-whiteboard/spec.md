# cinematic-overlays-and-whiteboard Specification

## Purpose
Provides deterministic, CPU-friendly 2D comic motion accents, an opt-in retro CRT broadcast overlay gated behind channel render flags, and a single-pen stroke-by-stroke whiteboard reveal template.

## Requirements

### Requirement: Deterministic 2D comic impact burst and stepped speed lines
`FxOverlay` and `script.json` SHALL support `comic_burst` (a 12-ray expanding radial starburst on punchlines or collisions) and 24fps-stepped dynamic `speed_lines`, computed purely from the frame number and respecting the accessibility `max_flashes_per_second` limit.

#### Scenario: Comic impact burst on action beat
- **WHEN** a scene triggers `fx: "comic_burst"` at a beat
- **THEN** `FxOverlay` renders a deterministic 12-ray expanding burst that fades out smoothly over its frame window without using `Math.random()`

#### Scenario: 24fps-stepped speed lines during fast movement
- **WHEN** a scene triggers `fx: "speed_lines"`
- **THEN** radial speed lines step deterministically on a crisp cadence without flickering above flash-safety limits

### Requirement: Opt-in retro CRT broadcast overlay
`channels/<id>/style_bible.yaml` (`render_flags.crt_finish`, default `false`) and optional per-scene `crt: boolean` SHALL enable a lightweight retro CRT overlay (subtle horizontal scanlines, mild RGB chromatic offset, vignette, curved bezel, and a 2-frame horizontal sync micro-twitch at scene cuts), composited beneath clean captions so caption readability is never degraded.

#### Scenario: CRT overlay disabled by default
- **WHEN** `render_flags.crt_finish` is `false` (default) and a scene does not set `crt: true`
- **THEN** no CRT overlay or cut sync twitch is rendered and render cost is unchanged

#### Scenario: CRT overlay enabled for a broadcast beat
- **WHEN** a scene sets `crt: true` (or channel `render_flags.crt_finish` is `true`)
- **THEN** the scene displays subtle scanlines, chromatic edge separation, curved bezel framing, and a 2-frame horizontal sync micro-twitch on entry while captions render crisp above the CRT pass

### Requirement: Single-pen stroke-by-stroke whiteboard reveal template
The 2D template registry (`config/templates.json` and `remotion/templates/`) SHALL provide a `whiteboard-sketch` template that draws diagrams, arrows, callouts, and labels sequentially using a single-pen deterministic SVG `stroke-dashoffset` queue (at most one active stroke drawing at any frame).

#### Scenario: Sequential single-pen whiteboard diagram reveal
- **WHEN** a scene uses template `"whiteboard-sketch"` with ordered stroke/callout items
- **THEN** each item draws stroke-by-stroke sequentially with zero simultaneous multi-pen overlap, and completes cleanly within the scene's frame duration
