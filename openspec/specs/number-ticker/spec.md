# number-ticker Specification

## Purpose

Provides a deterministic, frame-driven rolling-digit numeric ticker overlay (`numberTickers`) triggered by spoken words in `script.json` for both `full` and `captions-only` overlay modes.

## Requirements

### Requirement: Scene numberTickers schema and validation
Scenes SHALL accept an optional `numberTickers` array (up to 4 entries) specifying `value`, optional `from` (default `0`), `decimals`, `prefix`, `suffix`, `label`, `atWord`, `durationS` (0.3–3.0, default `0.9`), `holdS`, `position` (`upper-center`, `top-left`, or `above-captions`), `color`, and `sfx`.

#### Scenario: Valid numberTicker passes schema validation
- **WHEN** a scene includes `numberTickers` with a finite `value` and valid options
- **THEN** `script.json` validation succeeds without error

#### Scenario: Out-of-bounds atWord produces a validation warning
- **WHEN** a scene's `numberTickers[i].atWord` is greater than or equal to the scene's spoken word count
- **THEN** `validate` emits a scene warning identifying the out-of-range `atWord`

### Requirement: Deterministic rolling-digit evaluation
The ticker math SHALL compute visibility, entrance/exit opacity and scale, eased numeric progress, formatted parts, and per-digit vertical reel offsets purely from the scene frame and frame rate.

#### Scenario: Exact start and end values
- **WHEN** the ticker is evaluated at `startFrame`
- **THEN** its displayed value equals `from` and its digit columns align to `from`
- **WHEN** the ticker is evaluated at `startFrame + durationFrames` or later
- **THEN** its displayed value equals `value` and its digit columns align to `value`

#### Scenario: Large numeric deltas avoid strobing
- **WHEN** `|value - from|` for a digit column exceeds 15 full steps
- **THEN** the column smoothly interpolates a capped spin into the final digit rather than spinning dozens of times per second

### Requirement: Word-triggered plan timing and same-position handoff
The render planner SHALL convert `numberTickers` `atWord` indices into scene-local `startFrame` values, emit an optional `"pop"` SFX cue, and automatically end an earlier ticker when a later ticker in the same scene shares the same `position`.

#### Scenario: Same-position tickers hand off cleanly
- **WHEN** a scene defines two `numberTickers` with the same `position` at different `atWord` times
- **THEN** the earlier ticker's `endFrame` is set to the later ticker's `startFrame` so the two cards never overlap

### Requirement: NumberFlow-style masked odometer rendering
The renderer SHALL display each active ticker as a tabular-numeral card with vertically clipped rolling digit columns and top/bottom edge fade masks, inside safe zones for both `9:16` and `16:9` formats, regardless of `captions-only` mode.

#### Scenario: Renders in captions-only mode
- **WHEN** a video sets `"overlays": "captions-only"` and a scene defines `numberTickers`
- **THEN** the `NumberTickerLayer` still renders above the stage and clear of captions and the channel watermark
