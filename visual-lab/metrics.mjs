function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function fftPower(samples, start, count, n) {
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < count; i++) re[i] = samples[start + i] * (count < 3 ? 1 : 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (count - 1)));
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [re[i], re[j]] = [re[j], re[i]];
  }
  for (let len = 2; len <= n; len *= 2) {
    const angle = -2 * Math.PI / len, wr = Math.cos(angle), wi = Math.sin(angle);
    for (let base = 0; base < n; base += len) {
      let ar = 1, ai = 0;
      for (let j = 0; j < len / 2; j++) {
        const u = base + j, v = u + len / 2;
        const tr = ar * re[v] - ai * im[v], ti = ar * im[v] + ai * re[v];
        re[v] = re[u] - tr; im[v] = im[u] - ti; re[u] += tr; im[u] += ti;
        const next = ar * wr - ai * wi; ai = ar * wi + ai * wr; ar = next;
      }
    }
  }
  return Float64Array.from({ length: n / 2 + 1 }, (_, i) => (re[i] ** 2 + im[i] ** 2) * (i === 0 || i === n / 2 ? 1 : 2));
}

// Quarter-second, per-channel Hann-window mean-square band estimates.
// One-sided FFT normalization: sum of bins / (FFT length * sum(window^2)).
// Zero-padding changes bin spacing, not physical time resolution.
export function sourceBandProfile(channels, sampleRate) {
  const step = Math.round(sampleRate / 4), length = channels[0].length;
  const upperHz = Math.min(20000, sampleRate / 2), frames = [];
  for (let start = 0; start < length; start += step) {
    const count = Math.min(step, length - start), end = start + count;
    let powers = null;
    // Insufficient support for useful low-frequency resolution.
    if (count >= Math.ceil(sampleRate / 20)) {
      let n = 1; while (n < count) n *= 2;
      let windowEnergy = 0;
      for (let i = 0; i < count; i++) {
        const w = .5 - .5 * Math.cos(2 * Math.PI * i / (count - 1));
        windowEnergy += w*w;
      }
      powers = [0,0,0];
      const denom = n * windowEnergy * channels.length;
      for (const channel of channels) {
        const bins = fftPower(channel, start, count, n);
        for (let k = 1; k < bins.length; k++) {
          const hz = k * sampleRate / n;
          if (hz < 20 || hz > upperHz) continue;
          powers[hz < 150 ? 0 : hz < 2000 ? 1 : 2] += bins[k] / denom;
        }
      }
    }
    frames.push({start:start/sampleRate,end:end/sampleRate,powers});
  }
  return {version:"hann-band-power-v1",upperHz,frames};
}

function dbfs(power) { return power > 0 ? Math.max(-120, 10 * Math.log10(power)) : null; }

export function analyzePCM(channels, sampleRate, onProgress = () => {}) {
  if (!Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 192000) throw new RangeError("Unsupported decoded sample rate");
  if (!Array.isArray(channels) || channels.length < 1 || channels.length > 8 || channels.some(x => !(x instanceof Float32Array))) throw new RangeError("Expected 1–8 PCM channels");
  const length = channels[0].length;
  if (!length || channels.some(x => x.length !== length) || length * channels.length > 48e6 || length / sampleRate > 1200) throw new RangeError("Empty audio or decoded memory/duration limit exceeded");
  const frames = [], wave = [], n = 4096, duration = length / sampleRate;
  const waveStep = Math.max(1, Math.round(sampleRate / 20));
  let totalPower = 0, totalCount = 0, totalPeak = 0;
  for (let start = 0; start < length; start += sampleRate) {
    const end = Math.min(length, start + sampleRate), count = end - start;
    let power = 0, peak = 0, low = 0, mid = 0, high = 0, weighted = 0;
    for (let i = start; i < end; i += waveStep) {
      const stop = Math.min(end, i + waveStep); let min = Infinity, max = -Infinity;
      for (const channel of channels) {
        for (let k = i; k < stop; k++) {
          const x = channel[k]; if (!Number.isFinite(x)) throw new RangeError("Nonfinite PCM");
          power += x * x; peak = Math.max(peak, Math.abs(x)); min = Math.min(min, x); max = Math.max(max, x);
        }
      }
      wave.push({ start: i / sampleRate, end: stop / sampleRate, min, max });
    }
    const size = Math.min(n, count);
    for (const fraction of [0.25, 0.75]) {
      const offset = clamp(start + Math.floor(count * fraction - size / 2), start, end - size);
      for (const channel of channels) {
        const bins = fftPower(channel, offset, size, n);
        for (let k = 1; k < bins.length; k++) {
          const hz = k * sampleRate / n;
          if (hz < 20) continue;
          const p = bins[k]; weighted += hz * p;
          if (hz < 150) low += p; else if (hz < 2000) mid += p; else high += p;
        }
      }
    }
    const samples = count * channels.length, sum = low + mid + high;
    frames.push({ start: start / sampleRate, end: end / sampleRate, rmsDbfs: dbfs(power / samples), peak, bands: sum > 1e-16 ? [low / sum, mid / sum, high / sum] : null, centroidHz: sum > 1e-16 ? weighted / sum : null });
    totalPower += power; totalCount += samples; totalPeak = Math.max(totalPeak, peak);
    if (frames.length % 5 === 0 || end === length) onProgress(end / length);
  }
  return { analysisVersion: "pcm-overview-v1", duration, sampleRate, channelCount: channels.length, rmsDbfs: dbfs(totalPower / totalCount), peak: totalPeak, frames, wave, bandProfile: sourceBandProfile(channels, sampleRate) };
}

export function makeTimeline(tracks) {
  if (!Array.isArray(tracks) || tracks.length > 50) throw new RangeError("Expected at most 50 tracks");
  let duration = 0; const frames = [], wave = [], spans = [];
  for (const track of tracks) {
    const a = track.analysis;
    if (!a || !Number.isFinite(a.duration) || a.duration <= 0) throw new RangeError("Invalid track duration");
    const offset = duration; duration += a.duration;
    spans.push({ id: track.id, name: track.name, start: offset, end: duration });
    for (const f of a.frames) frames.push({ ...f, start: f.start + offset, end: f.end + offset, trackId: track.id });
    for (const f of a.wave) wave.push({ ...f, start: f.start + offset, end: f.end + offset });
  }
  return { duration, frames, wave, spans };
}

export function frameAt(frames, time) {
  if (!frames.length) return null;
  let lo = 0, hi = frames.length - 1;
  while (lo < hi) { const mid = (lo + hi) >>> 1; if (frames[mid].end <= time) lo = mid + 1; else hi = mid; }
  return frames[lo];
}

export function chartValue(frame, key) {
  if (!frame) return null;
  if (key === "rms") return frame.rmsDbfs === null ? 0 : clamp((frame.rmsDbfs + 90) / 90, 0, 1);
  if (key === "bass") return frame.bands?.[0] ?? null;
  if (key === "brightness") return frame.centroidHz === null ? null : clamp(frame.centroidHz / 6000, 0, 1);
  throw new RangeError("Unknown chart series");
}

export function peakBuckets(wave, duration, count) {
  if (!(duration > 0) || !Number.isInteger(count) || count < 1 || count > 4096) return [];
  const result = Array.from({length: count}, () => ({min: Infinity, max: -Infinity}));
  for (const f of wave) {
    const first = clamp(Math.floor(f.start / duration * count), 0, count - 1);
    const last = clamp(Math.ceil(f.end / duration * count) - 1, first, count - 1);
    for (let i = first; i <= last; i++) { result[i].min = Math.min(result[i].min, f.min); result[i].max = Math.max(result[i].max, f.max); }
  }
  return result.map(f => f.min === Infinity ? null : f);
}
