/**
 * Clean-sounding playback at any speed, as in Spicy Lyrics' TTML tool: the song plays through
 * Signalsmith Stretch (MIT, signalsmith-audio.co.uk), a pitch-preserving time-stretcher that
 * runs in an AudioWorklet, instead of the browser's own speed change, which crackles and
 * warbles when slowed down and clicks on seeks.
 *
 * The <audio> element stays the clock everything else follows (the waveform, the spectrogram,
 * shortcuts, play ranges), muted. This player listens to it and does the same: it starts,
 * stops, jumps and changes speed with it, and nudges its own speed by up to 2 % when the two
 * drift apart, which can't be heard with pitch kept.
 */
type StretchNode = AudioNode & {
  inputTime: number
  schedule(change: {
    output?: number
    active?: boolean
    input?: number
    rate?: number
    semitones?: number
  }): void
  addBuffers(channels: Float32Array[]): Promise<number>
  dropBuffers(): Promise<unknown>
  /** A remote call: resolves in a moment */
  latency(): Promise<number>
  setUpdateInterval(seconds: number, callback?: (inputTime: number) => void): void
}

let ctx: AudioContext | null = null
let gain: GainNode | null = null
let node: StretchNode | null = null
/** Which decoded song the node holds; a newer load drops an older one */
let loaded: AudioBuffer | null = null
let el: HTMLAudioElement | null = null
/** The stretcher's own delay, seconds (asked once) */
let latency = 0
let driftTimer: ReturnType<typeof setInterval> | undefined
/** Whether sound comes from here; false keeps the element's own sound */
let active = false

const MAX_DRIFT_FIX = 0.02

async function ensureNode() {
  if (node) return node
  const { default: SignalsmithStretch } = await import('signalsmith-stretch')
  ctx ??= new AudioContext({ latencyHint: 'playback' })
  gain = ctx.createGain()
  gain.connect(ctx.destination)
  node = (await SignalsmithStretch(ctx)) as unknown as StretchNode
  node.connect(gain)
  node.setUpdateInterval(0.05)
  latency = Number(await node.latency()) || 0
  return node
}

/** The element's speed, and its position a little ahead to cover the stretcher's delay */
function target() {
  const rate = el!.playbackRate || 1
  const ahead = latency
  return { rate, input: el!.currentTime + ahead * rate, output: ctx!.currentTime + ahead }
}

function follow() {
  if (!active || !node || !ctx || !el) return
  if (el.paused) {
    node.schedule({ active: false })
    clearInterval(driftTimer)
    driftTimer = undefined
    return
  }
  if (ctx.state === 'suspended') void ctx.resume()
  node.schedule({ active: true, semitones: 0, ...target() })
  clearInterval(driftTimer)
  driftTimer = setInterval(fixDrift, 500)
}

/** Speeds up or slows down a touch while the two clocks disagree, or jumps when far apart */
function fixDrift() {
  if (!active || !node || !ctx || !el || el.paused) return
  const rate = el.playbackRate || 1
  const heard = node.inputTime - latency * rate
  const drift = el.currentTime - heard
  if (Math.abs(drift) > 0.25) return follow()
  const fix = Math.abs(drift) < 0.01 ? 0 : Math.max(-MAX_DRIFT_FIX, Math.min(MAX_DRIFT_FIX, drift))
  node.schedule({ rate: rate * (1 + fix) })
}

function setVolume() {
  if (gain && el) gain.gain.value = el.volume
}

/**
 * Plays `buffer` through the stretcher in step with `audio`. Resolves false (and leaves the
 * element's own sound on) when the browser can't run it.
 */
export async function attachStretch(audio: HTMLAudioElement, buffer: AudioBuffer) {
  el = audio
  loaded = buffer
  try {
    const n = await ensureNode()
    await n.dropBuffers()
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
      buffer.getChannelData(i),
    )
    await n.addBuffers(channels)
    if (loaded !== buffer) return false // another song was loaded meanwhile
  } catch (e) {
    console.warn('Time-stretch playback unavailable, using the browser’s own', e)
    detachStretch()
    return false
  }
  if (!active) {
    for (const ev of ['play', 'pause', 'seeked', 'ratechange', 'ended'])
      audio.addEventListener(ev, follow)
    audio.addEventListener('volumechange', setVolume)
  }
  active = true
  audio.muted = true
  setVolume()
  follow()
  return true
}

/** Back to the element's own sound (a new song is loading, or the stretcher failed) */
export function detachStretch() {
  clearInterval(driftTimer)
  driftTimer = undefined
  node?.schedule({ active: false })
  if (el) {
    for (const ev of ['play', 'pause', 'seeked', 'ratechange', 'ended'])
      el.removeEventListener(ev, follow)
    el.removeEventListener('volumechange', setVolume)
    el.muted = false
  }
  active = false
  loaded = null
}

/** For checks: whether the stretcher is playing the sound, and where it is in the song */
export function stretchState() {
  return {
    active,
    inputTime: node?.inputTime ?? null,
    latency: node ? latency : null,
    contextState: ctx?.state ?? null,
  }
}
