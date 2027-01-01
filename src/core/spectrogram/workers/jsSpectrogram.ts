/**
 * A plain JavaScript spectrogram renderer, used when the WebAssembly one can't start: without
 * cross-origin isolation (Safari, and the macOS and Linux apps) its thread pool has no
 * SharedArrayBuffer, and on some machines the pool fails to start for other reasons.
 *
 * It draws the same picture as the WebAssembly renderer closely enough to swap in: a Hann
 * window, brightness of about 4.7 palette steps per dB over a 54 dB range, the gain as a
 * volume multiplier, and each pixel showing the loudest frame and bin it covers. Those
 * numbers were measured from the WebAssembly renderer's output.
 */
import { type FrequencyScale, frequencyAtRatio } from '../frequencyScale'

export interface JsSpectrogramParams {
  sampleRate: number
  fftSize: number
  hopLength: number
  width: number
  height: number
  gain: number
  /** 0 linear, 1 log, 2 mel */
  frequencyScale: number
  /** Top of the image in Hz */
  maxFreq: number
}

/** Palette index per dB, and the index of a full-scale sine */
const STEPS_PER_DB = 4.725
const FULL_SCALE_INDEX = 238.4
/** Frames looked at per column at most; more cost time and barely change the picture */
const MAX_FRAMES_PER_COLUMN = 4
const SCALES: FrequencyScale[] = ['linear', 'log', 'mel']
const RENDER_MAX_FREQUENCY = 20000

class Fft {
  private readonly rev: Uint32Array
  private readonly cos: Float64Array
  private readonly sin: Float64Array
  readonly window: Float64Array
  /** Turns |X| into the amplitude of a sine in that bin */
  readonly norm: number

  constructor(readonly n: number) {
    const bits = Math.log2(n)
    this.rev = new Uint32Array(n)
    for (let i = 0; i < n; i++) {
      let r = 0
      for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b)
      this.rev[i] = r
    }
    this.cos = new Float64Array(n / 2)
    this.sin = new Float64Array(n / 2)
    for (let i = 0; i < n / 2; i++) {
      this.cos[i] = Math.cos((-2 * Math.PI * i) / n)
      this.sin[i] = Math.sin((-2 * Math.PI * i) / n)
    }
    this.window = new Float64Array(n)
    let sum = 0
    for (let i = 0; i < n; i++) {
      this.window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)
      sum += this.window[i]!
    }
    this.norm = 2 / sum
  }

  /** Magnitudes of the windowed frame starting at `start`, written into `out` (n/2 + 1) */
  magnitudes(
    samples: Float32Array,
    start: number,
    re: Float64Array,
    im: Float64Array,
    out: Float64Array,
  ) {
    const { n, rev, window } = this
    for (let i = 0; i < n; i++) {
      const s = start + i
      const v = s >= 0 && s < samples.length ? samples[s]! : 0
      re[rev[i]!] = v * window[i]!
      im[rev[i]!] = 0
    }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1
      const step = n / size
      for (let i = 0; i < n; i += size) {
        for (let j = 0; j < half; j++) {
          const c = this.cos[j * step]!
          const s = this.sin[j * step]!
          const a = i + j
          const b = a + half
          const tr = re[b]! * c - im[b]! * s
          const ti = re[b]! * s + im[b]! * c
          re[b] = re[a]! - tr
          im[b] = im[a]! - ti
          re[a] = re[a]! + tr
          im[a] = im[a]! + ti
        }
      }
    }
    for (let k = 0; k <= n / 2; k++) out[k] = Math.hypot(re[k]!, im[k]!) * this.norm
  }
}

const ffts = new Map<number, Fft>()

/**
 * Draws `samples` (the tile's stretch of audio) as `width` × `height` RGBA pixels, high
 * frequencies at the top, coloured through `palette` (256 RGBA entries).
 */
export function renderSpectrogram(
  samples: Float32Array,
  palette: Uint8Array,
  p: JsSpectrogramParams,
): Uint8ClampedArray {
  const { width, height, fftSize, hopLength, sampleRate } = p
  let fft = ffts.get(fftSize)
  if (!fft) ffts.set(fftSize, (fft = new Fft(fftSize)))
  const bins = fftSize / 2
  const binWidth = sampleRate / fftSize
  const topBins = Math.min(
    bins,
    Math.round(Math.max(0, Math.min(RENDER_MAX_FREQUENCY, p.maxFreq)) / binWidth),
  )
  const top = topBins * binWidth
  const scale = SCALES[p.frequencyScale] ?? 'linear'

  // Which bins each row covers, from the top row down
  const rowLo = new Float64Array(height)
  const rowHi = new Float64Array(height)
  for (let y = 0; y < height; y++) {
    const hiRatio = 1 - y / height
    const loRatio = 1 - (y + 1) / height
    rowHi[y] = frequencyAtRatio(scale, hiRatio, top) / binWidth
    rowLo[y] = frequencyAtRatio(scale, loRatio, top) / binWidth
  }

  const gainDb = 20 * Math.log10(Math.max(1e-6, p.gain))
  const out = new Uint8ClampedArray(width * height * 4)
  const re = new Float64Array(fftSize)
  const im = new Float64Array(fftSize)
  const frame = new Float64Array(bins + 1)
  const column = new Float64Array(bins + 1)
  const samplesPerColumn = samples.length / width
  const frames = Math.max(
    1,
    Math.min(MAX_FRAMES_PER_COLUMN, Math.ceil(samplesPerColumn / hopLength)),
  )

  for (let x = 0; x < width; x++) {
    column.fill(0)
    for (let f = 0; f < frames; f++) {
      const centre = Math.floor((x + (f + 0.5) / frames) * samplesPerColumn)
      fft.magnitudes(samples, centre - fftSize / 2, re, im, frame)
      for (let k = 0; k <= bins; k++) if (frame[k]! > column[k]!) column[k] = frame[k]!
    }
    for (let y = 0; y < height; y++) {
      const lo = rowLo[y]!
      const hi = rowHi[y]!
      let m: number
      if (hi - lo < 1) {
        // Narrower than a bin: read between the two nearest bins
        const c = (lo + hi) / 2
        const k = Math.min(bins - 1, Math.floor(c))
        const t = c - k
        m = column[k]! * (1 - t) + column[k + 1]! * t
      } else {
        m = 0
        const end = Math.min(bins, Math.ceil(hi))
        for (let k = Math.max(0, Math.floor(lo)); k <= end; k++) if (column[k]! > m) m = column[k]!
      }
      const db = 20 * Math.log10(m + 1e-12) + gainDb
      const index = Math.max(0, Math.min(255, Math.round(FULL_SCALE_INDEX + STEPS_PER_DB * db)))
      const o = (y * width + x) * 4
      const c = index * 4
      out[o] = palette[c]!
      out[o + 1] = palette[c + 1]!
      out[o + 2] = palette[c + 2]!
      out[o + 3] = 255
    }
  }
  return out
}
