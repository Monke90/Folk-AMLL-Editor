/**
 * How the spectrogram spreads frequencies over its height. Linear gives every Hz the same
 * room, so voices (roughly 80 Hz to 4 kHz) end up squeezed into the bottom fifth; log and
 * mel stretch the low end out, like most audio editors. The renderer draws the scale
 * itself; this holds the same maths for the ruler.
 *
 * Adapted from spicylyrics/ttml-tool (AGPL-3.0), src/modules/spectrogram/utils/frequency-scale.ts
 */
export type FrequencyScale = 'linear' | 'log' | 'mel'
export type TopFrequency = 'full' | 'voice'

/** The renderer's `frequency_scale` codes */
export const FREQUENCY_SCALE_CODES: Record<FrequencyScale, number> = { linear: 0, log: 1, mel: 2 }

/** Bottom of the log scale, which can't start at 0 Hz. Must match the renderer. */
const LOG_MIN_FREQUENCY = 60
/** The renderer never draws above this */
const RENDER_MAX_FREQUENCY = 20000

/** The renderer's `max_freq` for each setting: Voice stops at 8 kHz */
export const TOP_FREQUENCY_LIMITS: Record<TopFrequency, number> = {
  full: RENDER_MAX_FREQUENCY,
  voice: 8000,
}

/** The frequency at the top edge: the renderer keeps whole FFT bins up to the limit */
export function spectrogramTopFrequency(sampleRate: number, fftSize: number, maxFrequency: number) {
  const binWidth = sampleRate / fftSize
  const limit = Math.max(0, Math.min(RENDER_MAX_FREQUENCY, maxFrequency))
  const bins = Math.min(Math.round(limit / binWidth), fftSize / 2)
  return bins * binWidth
}

const hzToMel = (hz: number) => 2595 * Math.log10(1 + hz / 700)
const melToHz = (mel: number) => 700 * (10 ** (mel / 2595) - 1)

/** The frequency at height `ratio` (0 = bottom, 1 = top) */
export function frequencyAtRatio(scale: FrequencyScale, ratio: number, top: number) {
  const r = Math.max(0, Math.min(1, ratio))
  if (scale === 'log') {
    const min = Math.min(LOG_MIN_FREQUENCY, top)
    return min * (top / min) ** r
  }
  if (scale === 'mel') return melToHz(r * hzToMel(top))
  return r * top
}

/** Where `frequency` sits on the height, the inverse of frequencyAtRatio */
export function ratioAtFrequency(scale: FrequencyScale, frequency: number, top: number) {
  const f = Math.max(0, Math.min(top, frequency))
  let ratio: number
  if (scale === 'log') {
    const min = Math.min(LOG_MIN_FREQUENCY, top)
    ratio = f <= min ? 0 : Math.log(f / min) / Math.log(top / min)
  } else if (scale === 'mel') ratio = hzToMel(f) / hzToMel(top)
  else ratio = f / top
  return Math.max(0, Math.min(1, ratio))
}

const LABELS: Record<TopFrequency, Record<FrequencyScale, number[]>> = {
  full: {
    linear: [0, 2000, 5000, 10000, 15000, 20000],
    log: [100, 200, 500, 1000, 2000, 5000, 10000],
    mel: [200, 500, 1000, 2000, 4000, 8000, 16000],
  },
  voice: {
    linear: [0, 1000, 2000, 4000, 6000, 8000],
    log: [100, 200, 500, 1000, 2000, 4000, 8000],
    mel: [200, 500, 1000, 2000, 4000, 8000],
  },
}

/** Ruler labels that stay readable on each scale, top first */
export function frequencyRulerLabels(scale: FrequencyScale, top: number) {
  // The top is a whole number of bins, a hair off 20 or 8 kHz; keep that label
  return LABELS[top <= 10000 ? 'voice' : 'full'][scale]
    .filter((f) => f <= top * 1.01)
    .sort((a, b) => b - a)
}

export const formatHz = (hz: number) =>
  hz >= 1000 ? `${+(hz / 1000).toFixed(1)}k` : `${Math.round(hz)}`
