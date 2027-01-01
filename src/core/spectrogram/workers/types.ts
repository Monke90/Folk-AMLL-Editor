export interface TileGenerationParams {
  tileIndex: number
  startTime: number
  endTime: number
  gain: number
  height: number
  tileWidthPx: number
  paletteId: string
  /** 0 linear, 1 log, 2 mel */
  frequencyScale: number
  /** Top of the image in Hz */
  maxFreq: number
}

export type WorkerRequest =
  | { type: 'INIT'; audioData: Float32Array; sampleRate: number }
  | { type: 'SET_PALETTE'; palette: Uint8Array }
  | { type: 'GET_TILE'; reqId: number; params: TileGenerationParams }
  /** The page started the thread pool's helpers (or couldn't) */
  | { type: 'HELPERS_READY' }
  | { type: 'HELPERS_FAILED'; reason: string }

export type WorkerResponse =
  | { type: 'INIT_COMPLETE' }
  | { type: 'TILE_READY'; reqId: number; imageBitmap: ImageBitmap }
  | { type: 'ERROR'; reqId: number; message: string }
  /** Which renderer draws the tiles, and why it isn't the WebAssembly one */
  | { type: 'RENDERER'; renderer: 'wasm' | 'js'; reason?: string }
  /**
   * Asks the page to start the thread pool's helper workers: the desktop app (WebView2) can't
   * load a worker started inside a worker, so the page starts them and they join the pool
   */
  | { type: 'SPAWN_HELPERS'; count: number; init: HelperInit }

/** What each helper worker is sent to join the pool (see workerHelpers.js) */
export interface HelperInit {
  type: 'wasm_bindgen_worker_init'
  init: { module_or_path: WebAssembly.Module; memory: WebAssembly.Memory }
  receiver: number
}

export interface SpectrogramWorker extends Omit<Worker, 'postMessage'> {
  postMessage(message: WorkerRequest, transfer?: Transferable[]): void
}

export type SpectrogramWorkerScope = Omit<
  DedicatedWorkerGlobalScope,
  'postMessage' | 'onmessage'
> & {
  postMessage(message: WorkerResponse, transfer?: Transferable[]): void
  onmessage: ((this: SpectrogramWorkerScope, ev: MessageEvent<WorkerRequest>) => void) | null
}
