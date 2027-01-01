# Spec Delta

## MODIFIED Requirements

### Requirement: Opt-in photo-head mode in video creation
`/make-video` MUST offer an interactive **Photo heads** choice on new documentary videos with 2D characters (defaulting to illustrated 2D heads, skipped for 3D characters, in fiction mode and on `--resume`), and `npm run new-video` MUST accept a `--photo-heads` flag that records `PhotoHeads: on` in `brief.md`.

#### Scenario: Documentary video opts into photo heads
- **WHEN** the owner chooses 2D characters and **Real photo heads (cutout style)** during `/make-video` setup (or runs `npm run new-video -- --characters 2d --photo-heads "<topic>"`)
- **THEN** `brief.md` records `PhotoHeads: on` and subsequent pipeline stages prepare and attach cropped real-photo heads for real people

#### Scenario: Default or fiction video keeps illustrated heads
- **WHEN** the owner keeps the default **Illustrated 2D heads** option or creates a fiction video (`--fiction`)
- **THEN** `brief.md` omits `PhotoHeads: on`, no head-cropping step runs, and 2D characters render identically to existing illustrated videos

#### Scenario: 3D characters
- **WHEN** the owner chooses 3D characters
- **THEN** the Photo heads question is not shown and `brief.md` omits `PhotoHeads: on`

#### Scenario: Photo heads without a character style
- **WHEN** `npm run new-video` gets `--photo-heads` without a character style
- **THEN** the video records 2D characters, whatever the channel's default
