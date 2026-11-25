/** Exit 2: a tool (Kokoro, ffmpeg/ffprobe, whisper.cpp, Remotion browser) is unavailable. */
export class ToolUnavailableError extends Error { override name = "ToolUnavailableError"; }
/** Exit 3: bad input (validation, config, poses, props, missing file). */
export class RenderInputError extends Error { override name = "RenderInputError"; }
/** Exit 1: the render or an output check failed. */
export class RenderFailedError extends Error { override name = "RenderFailedError"; }
export class NarrationTooLongError extends RenderFailedError { override name = "NarrationTooLongError"; }
