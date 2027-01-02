# Spec Delta

## MODIFIED Requirements

### Requirement: Opt-in photo-head mode in video creation
`/make-video` MUST offer **2D with cutout photo heads** as one of the choices in its Characters question on new documentary videos (never recommended first, not offered in fiction mode, not asked on `--resume`), and `npm run new-video` MUST accept a `--photo-heads` flag that records `PhotoHeads: on` in `brief.md`.

#### Scenario: Documentary video opts into photo heads
- **WHEN** the owner chooses **2D with cutout photo heads** during `/make-video` setup, types `--characters cutout`, or runs `npm run new-video -- --characters 2d --photo-heads "<topic>"`
- **THEN** `brief.md` records 2D characters and `PhotoHeads: on`, and subsequent pipeline stages prepare and attach cropped real-photo heads for real people

#### Scenario: Default or fiction video keeps illustrated heads
- **WHEN** the owner chooses **2D characters** or creates a fiction video (`--fiction`)
- **THEN** `brief.md` omits `PhotoHeads: on`, no head-cropping step runs, and 2D characters render identically to existing illustrated videos

#### Scenario: 3D characters
- **WHEN** the owner chooses 3D characters
- **THEN** nothing is asked about photo heads and `brief.md` omits `PhotoHeads: on`

#### Scenario: Photo heads without a character style
- **WHEN** `npm run new-video` gets `--photo-heads` without a character style, for separate scenes or a one-take
- **THEN** the video records 2D characters, whatever the channel's default

#### Scenario: Photo heads in a one-take
- **WHEN** a person with a photo head stays in view while a one-take continues in the same place or passes into another
- **THEN** they keep the same photo head on both sides of the join
