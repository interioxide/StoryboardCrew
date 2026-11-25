/** Lip sync from loudness: one mouth-open value (0..1) per video frame, from the scene's voice audio. */

export type Pcm = { sampleRate: number; samples: Float32Array };

/** Mono samples from a 16-bit PCM WAV (channels are averaged); null if it isn't one. */
export function readPcm16(buf: Buffer): Pcm | null {
  if (buf.length < 12 || buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") return null;
  let fmt: { channels: number; rate: number; bits: number; format: number } | null = null;
  for (let o = 12; o + 8 <= buf.length; ) {
    const id = buf.toString("ascii", o, o + 4), size = buf.readUInt32LE(o + 4), body = o + 8;
    if (id === "fmt ") fmt = { format: buf.readUInt16LE(body), channels: buf.readUInt16LE(body + 2), rate: buf.readUInt32LE(body + 4), bits: buf.readUInt16LE(body + 14) };
    if (id === "data") {
      if (!fmt || fmt.format !== 1 || fmt.bits !== 16) return null;
      const end = Math.min(buf.length, body + size), n = Math.floor((end - body) / 2 / fmt.channels);
      const samples = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        let s = 0;
        for (let c = 0; c < fmt.channels; c++) s += buf.readInt16LE(body + (i * fmt.channels + c) * 2);
        samples[i] = s / fmt.channels / 32768;
      }
      return { sampleRate: fmt.rate, samples };
    }
    o = body + size + (size % 2);
  }
  return null;
}

const GATE_DB = -40;   // quieter than this: mouth closed
const RELEASE = 0.4;   // per-frame fall-off when the sound drops (opens instantly, closes over ~3 frames)

/** One value per frame: 0 closed … 1 open, scaled to this clip's loud parts. */
export function mouthEnvelope(pcm: Pcm, fps: number): number[] {
  const hop = pcm.sampleRate / fps;
  const frames = Math.ceil(pcm.samples.length / hop);
  const db: number[] = [];
  for (let f = 0; f < frames; f++) {
    const a = Math.floor(f * hop), b = Math.min(pcm.samples.length, Math.floor((f + 1) * hop));
    let sum = 0;
    for (let i = a; i < b; i++) sum += pcm.samples[i]! * pcm.samples[i]!;
    const rms = b > a ? Math.sqrt(sum / (b - a)) : 0;
    db.push(rms > 0 ? 20 * Math.log10(rms) : -120);
  }
  const voiced = db.filter(d => d > GATE_DB).sort((x, y) => x - y);
  if (voiced.length === 0) return db.map(() => 0);
  const ref = Math.max(voiced[Math.floor(0.95 * (voiced.length - 1))]!, GATE_DB + 6);

  // Syllables: how much louder this frame is than its neighbours (±3 frames, voiced only).
  const accent = db.map((d, f) => {
    const near = db.slice(Math.max(0, f - 3), f + 4).filter(x => x > GATE_DB);
    const mean = near.length ? near.reduce((a, x) => a + x, 0) / near.length : d;
    return Math.max(0, Math.min(1, (d - mean + 4) / 8));
  });

  const out: number[] = [];
  let prev = 0;
  for (let f = 0; f < db.length; f++) {
    const d = db[f]!;
    const level = Math.max(0, Math.min(1, (d - GATE_DB) / (ref - GATE_DB)));
    // a little open whenever voiced, more when loud, most on a syllable's peak
    const raw = d <= GATE_DB ? 0 : Math.min(1, 0.2 + 0.4 * level ** 1.5 + 0.4 * accent[f]!);
    let v = raw >= prev ? raw : Math.max(raw, prev * RELEASE);
    if (v < 0.1 && raw === 0) v = 0;
    out.push(Math.round(v * 100) / 100);
    prev = v;
  }
  return out;
}
