// WAV helpers for building the spoken alert sounds: read any PCM or float WAV, mix to mono,
// resample, trim silence, and write 16-bit mono PCM (the format notification sounds need).

/** Returns { rate, samples: Float32Array } mixed down to mono, values in -1..1. */
export function readWav(buf) {
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') throw new Error('Not a WAV file');
  let fmt = null;
  let data = null;
  for (let o = 12; o + 8 <= buf.length; ) {
    const id = buf.toString('ascii', o, o + 4);
    const size = buf.readUInt32LE(o + 4);
    const start = o + 8;
    if (id === 'fmt ') {
      let format = buf.readUInt16LE(start);
      if (format === 0xfffe) format = buf.readUInt16LE(start + 24); // WAVE_FORMAT_EXTENSIBLE sub-format
      fmt = { format, channels: buf.readUInt16LE(start + 2), rate: buf.readUInt32LE(start + 4), bits: buf.readUInt16LE(start + 14) };
    } else if (id === 'data') {
      data = buf.subarray(start, Math.min(buf.length, start + size));
    }
    o = start + size + (size % 2);
  }
  if (!fmt || !data) throw new Error('WAV file has no fmt or data chunk');
  const { format, channels, rate, bits } = fmt;
  const width = bits / 8;
  const frames = Math.floor(data.length / (width * channels));
  const read = (i) => {
    if (format === 3 && bits === 32) return data.readFloatLE(i);
    if (format !== 1) throw new Error(`Unsupported WAV format ${format}/${bits}-bit`);
    if (bits === 16) return data.readInt16LE(i) / 32768;
    if (bits === 24) return data.readIntLE(i, 3) / 8388608;
    if (bits === 32) return data.readInt32LE(i) / 2147483648;
    if (bits === 8) return (data.readUInt8(i) - 128) / 128;
    throw new Error(`Unsupported ${bits}-bit WAV`);
  };
  const samples = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    let sum = 0;
    for (let c = 0; c < channels; c++) sum += read((f * channels + c) * width);
    samples[f] = sum / channels;
  }
  return { rate, samples };
}

/** Linear-interpolation resample; plenty for speech at notification volume. */
export function resample(samples, from, to) {
  if (from === to) return samples;
  const out = new Float32Array(Math.round((samples.length * to) / from));
  const step = from / to;
  for (let i = 0; i < out.length; i++) {
    const x = i * step;
    const j = Math.floor(x);
    const a = samples[j] ?? 0;
    const b = samples[j + 1] ?? a;
    out[i] = a + (b - a) * (x - j);
  }
  return out;
}

/** Cuts quiet lead-in and tail, keeping a few milliseconds so words are not clipped. */
export function trimSilence(samples, rate, threshold = 0.02, padMs = 40) {
  let start = 0;
  let end = samples.length - 1;
  while (start < end && Math.abs(samples[start]) < threshold) start++;
  while (end > start && Math.abs(samples[end]) < threshold) end--;
  const pad = Math.round((rate * padMs) / 1000);
  return samples.subarray(Math.max(0, start - pad), Math.min(samples.length, end + pad));
}

/** Scales so the loudest point sits at the given level (0.89 is about -1 dBFS). */
export function normalise(samples, peak = 0.89) {
  let max = 0;
  for (const s of samples) max = Math.max(max, Math.abs(s));
  if (max === 0) return samples;
  const k = peak / max;
  return samples.map((s) => s * k);
}

export function silence(rate, seconds) {
  return new Float32Array(Math.round(rate * seconds));
}

export function concat(...parts) {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** 16-bit mono PCM WAV. */
export function writeWav(samples, rate) {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    data.writeInt16LE(Math.round(s < 0 ? s * 32768 : s * 32767), i * 2);
  }
  const head = Buffer.alloc(44);
  head.write('RIFF', 0, 'ascii');
  head.writeUInt32LE(36 + data.length, 4);
  head.write('WAVE', 8, 'ascii');
  head.write('fmt ', 12, 'ascii');
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36, 'ascii');
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}
