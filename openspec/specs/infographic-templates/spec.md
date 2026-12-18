# infographic-templates Specification

## Purpose

Defines the 2D infographic scene templates (charts, stats, pictograms, timelines, comparison and flow cards): when they draw, how they animate with cinematic depth and narration-synced reveals, which templates and props exist, and how they take their look from the channel style bible.

## Requirements

### Requirement: Infographic template category
`config/templates.json` SHALL tag every infographic template with an `infographic` category: `data-chart`, `size_comparison`, `stat-pop`, `timeline`, `comparison-split`, `then-vs-now`, `myth_vs_fact`, `did-you-know`, `map-pin`, `ranking-race`, `gauge`, `process-flow` and `pictogram`. Other templates (title, outro, shoutout, cutaway, host, whiteboard) SHALL NOT carry it.

#### Scenario: Category listed for an infographic
- **WHEN** the template catalog is loaded
- **THEN** `data-chart` and `pictogram` carry the `infographic` category and `title-card`, `call-to-action` and `shoutout` do not

### Requirement: Infographic templates always draw
A scene whose template is in the infographic category SHALL draw that template in every video: `captions-only` and `full` overlay modes, `cinematic` and non-cinematic presentation, hook and body scenes. There SHALL be no per-scene switch; an `infographic` key on a scene SHALL be ignored. In `captions-only` videos no other overlay (title card, bullets, `onScreen` items) SHALL be drawn, except the source credit below.

#### Scenario: Chart draws in captions-only
- **WHEN** a `captions-only` video has a scene with `template: "data-chart"`
- **THEN** the chart draws over that scene and its captions still draw on top

#### Scenario: Non-infographic template stays hidden in captions-only
- **WHEN** a `captions-only` video has a scene with `template: "title-card"`
- **THEN** no template is drawn for that scene

#### Scenario: Old flag ignored
- **WHEN** a scene still carries `"infographic": true`
- **THEN** `npm run validate` accepts it and the flag has no effect

### Requirement: Source credits on infographic cards follow the video's choice
An infographic scene that shows data SHALL display its source credit (from `sourceCredit` or `sources`) in `captions-only` and `full` videos when source credits are on for the video (`SourceCredit: show` in `brief.md`, else the channel's `sourceCredit.enabled`), and SHALL NOT display it when they are off. `/make-video` SHALL keep asking the owner whether to show or hide on-screen source credits for documentary videos.

#### Scenario: Credit shown when the video shows sources
- **WHEN** a `captions-only` video with `SourceCredit: show` has a `data-chart` scene that lists `sources`
- **THEN** a `Source: <publisher>` line is drawn with the chart

#### Scenario: Credit hidden by default
- **WHEN** the same video has no `SourceCredit: show` and the channel's credit setting is off
- **THEN** the chart draws without a source line

#### Scenario: Missing source warns
- **WHEN** a data scene has neither `sources` nor `sourceCredit`
- **THEN** `npm run validate` reports a warning for that scene

### Requirement: Full-mode gating preserved for other templates
In `full` overlay mode, which non-infographic templates draw for `cinematic` and non-cinematic presentation SHALL stay as it was before this change.

#### Scenario: Gauge in a cinematic full video
- **WHEN** a `full`, `cinematic` video has a scene with `template: "gauge"`
- **THEN** the gauge draws

#### Scenario: Bullets stay gated in cinematic
- **WHEN** a `full`, `cinematic` body scene uses `template: "character-bullets"`
- **THEN** the card does not draw, as before

### Requirement: Word-synced element reveals
Each infographic element (bar, series, slice, event, step, pictogram fill, comparison side, stat value) SHALL accept an optional `atWord`. With `atWord` it SHALL begin its entrance at that word's start; without it, it SHALL follow a stagger from the scene's reveal frame. No element SHALL be visible or animating before its reveal frame.

#### Scenario: Bar lands on its word
- **WHEN** a `data-chart` bar for label index 2 has `atWord: 7`
- **THEN** that bar starts growing on the frame where word 7 starts, and is at zero height before it

#### Scenario: Default reveal follows revealAtWord
- **WHEN** a `size_comparison` scene sets `revealAtWord: 4` and no element `atWord`
- **THEN** its counter and grid start on word 4's frame, not on the scene's first frame

#### Scenario: Out-of-range atWord
- **WHEN** an element `atWord` is greater than or equal to the scene's spoken word count
- **THEN** `npm run validate` emits a warning naming the scene and element

### Requirement: Deterministic infographic motion
Every infographic animation (entrances, counters, draw-ons, morphs, drift, light sweeps, exits) SHALL be a pure function of the scene frame, fps, plan and props, with no randomness or wall-clock time, so the same input renders identical frames.

#### Scenario: Repeat render is identical
- **WHEN** the same infographic scene frame is rendered twice
- **THEN** both renders produce identical pixels

### Requirement: Cinematic depth stage
Infographic templates SHALL render on a depth stage that has at least a background, a mid layer and a foreground card layer with parallax, soft depth shadows, and a continuous slow camera drift at the style bible's `infographics.drift_pct_per_s`, which is never zero. The stage strength SHALL come from the channel style bible.

#### Scenario: Never-still frame
- **WHEN** an infographic scene holds after all elements have revealed
- **THEN** the stage keeps drifting so that consecutive frames still differ

#### Scenario: Depth turned down
- **WHEN** the channel style bible sets infographic depth strength to 0
- **THEN** the template renders flat with no parallax offset

### Requirement: Smooth entrance and exit choreography
Infographic elements SHALL enter with eased, staggered motion (spring or ease curves with no linear starts or stops). Elements with values SHALL count up to them. The template SHALL play an exit before the scene ends, unless the next scene joins it as one shot.

#### Scenario: Exit before the cut
- **WHEN** an infographic scene reaches its final exit window (style-bible timing)
- **THEN** its elements animate out and finish before the last frame

#### Scenario: Counter reaches its exact value
- **WHEN** a stat, gauge or pictogram counter's entrance finishes
- **THEN** the displayed number equals the prop value with its prefix, suffix and decimals

### Requirement: Infographics read colors and timing from the channel style bible
Infographic templates SHALL take their palette, series colors, ink, motion timings, depth strength and drift from the video's own channel `style_bible.yaml` (`infographics` section and existing palette), never from hardcoded values or the built-in default when a channel style bible is loaded. A per-series `color` in props SHALL still override.

#### Scenario: Channel palette applied
- **WHEN** two channels with different `infographics` palettes render the same `data-chart` props
- **THEN** their series colors differ and each matches its own style bible

#### Scenario: Missing section fails channel validation
- **WHEN** a channel's `style_bible.yaml` has no `infographics` section
- **THEN** `npm run validate-channel` reports an error naming the missing section

### Requirement: Infographics stay inside safe zones
Infographic content SHALL stay inside the frame's content region, clear of the caption band and the platform UI safe zones from the style bible, in both 9:16 and 16:9 layouts, including at maximum drift and parallax offset.

#### Scenario: Six-bar chart in 9:16
- **WHEN** a 9:16 `data-chart` with 6 labels and 3 series is rendered at maximum drift
- **THEN** no bar, label or legend overlaps the caption band or a UI safe zone

### Requirement: Data chart types and polish
`data-chart` SHALL support `bar`, `line`, `pie`, `donut`, `area` and `stacked-bar`, with 2–6 labels and 1–3 series. It SHALL draw labeled axes with rounded tick values for axis-based types, draw value labels, draw lines and areas on as smooth curves, and accept an optional `highlight` (label index plus a note) that calls out one point after the reveal.

#### Scenario: Area chart draws on
- **WHEN** a scene uses `chartType: "area"`
- **THEN** each series' curve draws on left to right and its fill rises behind it

#### Scenario: Highlight callout
- **WHEN** `highlight: { index: 3, note: "Peak" }` is set
- **THEN** after all series have revealed, point 3 is emphasized and labeled "Peak"

#### Scenario: Existing props still valid
- **WHEN** a pre-existing `data-chart` scene with `chartType: "bar"` and no new props is validated
- **THEN** it passes and renders

### Requirement: Pictogram icons
`pictogram` and `size_comparison` SHALL fill a grid of named icons from a bundled, license-logged open icon set (default: a person icon). `pictogram` SHALL support grids up to 100 units with a filled `count`, auto-fit columns that keep the grid within the content region, and an optional second highlight group.

#### Scenario: One in a hundred
- **WHEN** a `pictogram` scene sets `total: 100`, `count: 1`, `icon: "person"`
- **THEN** a 100-icon grid fits the content region and exactly one icon fills in the accent color

#### Scenario: Unknown icon name
- **WHEN** `icon` names an icon that is not in the bundled set
- **THEN** `npm run validate` fails naming the bad icon

#### Scenario: Legacy size_comparison props
- **WHEN** a pre-existing `size_comparison` scene with `count`, `total`, `value` and no `icon` is rendered
- **THEN** it renders with the default icon and passes validation

### Requirement: Ranking race template
`ranking-race` SHALL take 3–8 items and 2–6 time steps (step labels with one value per item per step) and animate bars that smoothly grow, shrink and re-rank between steps, with the current step label shown as a rolling ticker.

#### Scenario: Items swap rank
- **WHEN** item B overtakes item A between step 1 and step 2
- **THEN** B's bar slides smoothly above A's while both values count to their step-2 values

### Requirement: Gauge template
`gauge` SHALL show a single value against a maximum as a `ring` or `semicircle` meter that sweeps from zero to the value with a counting number and a label, and optional colored threshold bands.

#### Scenario: Ring sweeps to value
- **WHEN** a `gauge` scene sets `value: 72`, `max: 100`, `style: "ring"`
- **THEN** the ring sweeps to 72% and the number counts to 72

### Requirement: Process-flow template
`process-flow` SHALL show 2–6 labeled steps (each with an optional icon) connected by arrows. The steps reveal in order, and the arrows draw on between them, in a layout that fits the frame orientation.

#### Scenario: Steps reveal in order
- **WHEN** a 4-step `process-flow` scene reveals
- **THEN** step 1 enters, then the arrow to step 2 draws on, then step 2 enters, and so on through step 4

### Requirement: Upgraded stat, timeline and comparison cards
`stat-pop`, `timeline`, `comparison-split`, `then-vs-now`, `myth_vs_fact`, `did-you-know` and `map-pin` SHALL render on the depth stage with the shared choreography and accept their existing props unchanged. Timeline events and comparison sides SHALL each accept an optional `atWord`, and `stat-pop` SHALL count up when its value is numeric.

#### Scenario: Timeline line draws through events
- **WHEN** a `timeline` scene has 4 events
- **THEN** the axis line draws on and each event marker pops in as the line reaches it, or on its `atWord`

#### Scenario: Non-numeric stat value
- **WHEN** `stat-pop` has `value: "Half"`
- **THEN** the text pops in without a counter and nothing errors

### Requirement: Infographic render budget
Infographic templates SHALL stay CPU-only and fetch nothing over the network at render time. Render cost SHALL stay within a budget measured against the pre-change template on the same machine and set in the design.

#### Scenario: Offline render
- **WHEN** an infographic scene renders with networking disabled
- **THEN** it renders completely, with icons and fonts drawn from bundled files
