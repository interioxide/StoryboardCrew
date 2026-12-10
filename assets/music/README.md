# Background music

Put music tracks here (`.mp3`, `.wav` or `.m4a`). `npm run video` picks one per video, plays it quietly under the voice and ducks it while the narrator speaks.

- Use only music you're allowed to use in **monetized** videos, for example tracks from the YouTube Audio Library or music you've licensed. Check each track's terms (some require attribution in the description).
- Each video's pick is saved in `videos/<slug>/render/music.txt`, so re-renders sound the same. Delete that file to pick again.
- Audio files in this folder aren't committed to git.
- No tracks here means the video has voice and sound effects only.
- Set `style.musicVolume` in the channel's `channels/<id>/channel.json` (0 turns music off).
