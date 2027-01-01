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

export type WorkerResponse =
  | { type: 'INIT_COMPLETE' }
  | { type: 'TILE_READY'; reqId: number; imageBitmap: ImageBitmap }
  | { type: 'ERROR'; reqId: number; message: string }
  /** Which renderer draws the tiles, and why it isn't the WebAssembly one */
  | { type: 'RENDERER'; renderer: 'wasm' | 'js'; reason?: string }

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
