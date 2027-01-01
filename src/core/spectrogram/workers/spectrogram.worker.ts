import init, {
  SpectrogramConfig,
  generate_spectrogram_image,
  initThreadPool,
} from '@vendors/spectrogram'

import { renderSpectrogram } from './jsSpectrogram'
import type { HelperInit, SpectrogramWorkerScope } from './types'

const ctx: SpectrogramWorkerScope = self as SpectrogramWorkerScope

let fullAudioData: Float32Array | null = null
let audioSampleRate: number = 0
let currentPalette: Uint8Array | null = null

/** More threads than this barely speed up a tile and risk the pool failing to start */
const MAX_THREADS = 8
/** The pool waits for every helper worker; one that never loads would hang it for good */
const POOL_TIMEOUT_MS = 8000

type Renderer = 'wasm' | 'js'
let renderer: Promise<Renderer> | null = null

// The thread pool's helpers are started by the page: the desktop app (WebView2) can't load a
// worker started inside a worker, and from the page they load everywhere
let helpersAnswer: { resolve: () => void; reject: (e: Error) => void } | null = null
;(self as unknown as { __folkSpawnHelpers: unknown }).__folkSpawnHelpers = (
  init: HelperInit,
  count: number,
) =>
  new Promise<void>((resolve, reject) => {
    helpersAnswer = { resolve, reject }
    ctx.postMessage({ type: 'SPAWN_HELPERS', count, init })
  })

/**
 * Starts the WebAssembly renderer, or settles on the JavaScript one when it can't start:
 * no cross-origin isolation (no SharedArrayBuffer for its threads), an error, or a pool that
 * doesn't come up in time. Either way the page is told which one draws.
 */
function chooseRenderer(): Promise<Renderer> {
  renderer ??= (async (): Promise<Renderer> => {
    try {
      if (!self.crossOriginIsolated) throw new Error('not cross-origin isolated')
      await init()
      const threads = Math.max(1, Math.min(navigator.hardwareConcurrency || 4, MAX_THREADS))
      await Promise.race([
        initThreadPool(threads),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('thread pool did not start')), POOL_TIMEOUT_MS),
        ),
      ])
      ctx.postMessage({ type: 'RENDERER', renderer: 'wasm' })
      return 'wasm'
    } catch (e) {
      const reason = (e as Error)?.message ?? String(e)
      ctx.postMessage({ type: 'RENDERER', renderer: 'js', reason })
      return 'js'
    }
  })()
  return renderer
}

function fallBackToJs(reason: string) {
  renderer = Promise.resolve('js')
  ctx.postMessage({ type: 'RENDERER', renderer: 'js', reason })
}

ctx.onmessage = async (event) => {
  const msg = event.data
  // Answers to SPAWN_HELPERS come while the renderer is still starting, so they can't wait for it
  if (msg.type === 'HELPERS_READY' || msg.type === 'HELPERS_FAILED') {
    const answer = helpersAnswer
    helpersAnswer = null
    if (msg.type === 'HELPERS_READY') answer?.resolve()
    else answer?.reject(new Error(msg.reason))
    return
  }

  const using = await chooseRenderer()

  switch (msg.type) {
    case 'INIT':
      fullAudioData = msg.audioData
      audioSampleRate = msg.sampleRate
      currentPalette = null
      ctx.postMessage({ type: 'INIT_COMPLETE' })
      break
    case 'SET_PALETTE':
      currentPalette = msg.palette
      break
    case 'GET_TILE': {
      const { reqId, params } = msg

      if (!fullAudioData || !audioSampleRate || !currentPalette) {
        ctx.postMessage({
          type: 'ERROR',
          reqId,
          message: 'Worker not ready',
        })
        return
      }

      const { startTime, endTime, gain, tileWidthPx, height, frequencyScale, maxFreq } = params

      const startSample = Math.floor(startTime * audioSampleRate)
      const endSample = Math.ceil(endTime * audioSampleRate)

      if (startSample >= fullAudioData.length) {
        ctx.postMessage({
          type: 'ERROR',
          reqId,
          message: 'Out of bounds',
        })
        return
      }
      const audioSlice = fullAudioData.subarray(
        startSample,
        Math.min(endSample, fullAudioData.length),
      )

      const FFT_SIZE = 1024
      const HOP_LENGTH = 64

      try {
        const params = {
          sampleRate: audioSampleRate,
          fftSize: FFT_SIZE,
          hopLength: HOP_LENGTH,
          width: tileWidthPx,
          height,
          gain,
          frequencyScale,
          maxFreq,
        }
        let pixelData: Uint8Array | Uint8ClampedArray | undefined
        if (using === 'wasm') {
          try {
            const config = new SpectrogramConfig(
              audioSampleRate,
              FFT_SIZE,
              HOP_LENGTH,
              tileWidthPx,
              height,
              gain,
              frequencyScale,
              maxFreq,
            )
            pixelData = generate_spectrogram_image(audioSlice, currentPalette, config)
            config.free()
          } catch (e) {
            // Keep drawing: this tile and the rest come from the JavaScript renderer
            fallBackToJs(`tile failed: ${(e as Error)?.message ?? e}`)
          }
        }
        pixelData ??= renderSpectrogram(audioSlice, currentPalette, params)

        const canvas = new OffscreenCanvas(tileWidthPx, height)
        const context = canvas.getContext('2d')
        if (!context) throw new Error('OffscreenCanvas has no 2D context')

        const imageData = new ImageData(new Uint8ClampedArray(pixelData), tileWidthPx, height)
        context.putImageData(imageData, 0, 0)

        const imageBitmap = canvas.transferToImageBitmap()
        ctx.postMessage(
          {
            type: 'TILE_READY',
            reqId,
            imageBitmap,
          },
          [imageBitmap],
        )
      } catch (e) {
        ctx.postMessage({
          type: 'ERROR',
          reqId,
          message: (e as Error).message,
        })
      }
      break
    }
  }
}
