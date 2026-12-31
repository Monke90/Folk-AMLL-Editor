// Japanese romanization and word analysis, done in a background worker (japanese.worker.ts)
// so loading the dictionary never freezes the editor. Falls back to this thread if a worker
// can't be started.
import type { JapaneseRequest } from './japanese.worker'
import type { JapaneseRomanization, JapaneseWord } from './japaneseCore'

export type { JapaneseRomanization, JapaneseWord } from './japaneseCore'

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void }
let worker: Worker | null | undefined
let nextId = 1
const pending = new Map<number, Pending>()

function getWorker(): Worker | null {
  if (worker !== undefined) return worker
  try {
    worker = new Worker(new URL('./japanese.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<{ id: number; result?: unknown; error?: string }>) => {
      const job = pending.get(e.data.id)
      if (!job) return
      pending.delete(e.data.id)
      if (e.data.error) job.reject(new Error(e.data.error))
      else job.resolve(e.data.result)
    }
    worker.onerror = (e) => {
      console.warn('Japanese worker failed, working on the main thread instead', e)
      for (const job of pending.values()) job.reject(new Error('worker failed'))
      pending.clear()
      worker?.terminate()
      worker = null
    }
  } catch (e) {
    console.warn('Could not start the Japanese worker', e)
    worker = null
  }
  return worker
}

type Req = JapaneseRequest extends infer R
  ? R extends { id: number }
    ? Omit<R, 'id'>
    : never
  : never

async function call<T>(req: Req, fallback: () => Promise<T>): Promise<T> {
  const w = getWorker()
  if (!w) return fallback()
  const id = nextId++
  try {
    return await new Promise<T>((resolve, reject) => {
      pending.set(id, { resolve: resolve as (v: unknown) => void, reject })
      w.postMessage({ ...req, id })
    })
  } catch {
    return fallback()
  }
}

const core = () => import('./japaneseCore')

/** Starts loading the dictionary in the background */
export const warmJapanese = () =>
  call<boolean>({ op: 'warm' }, async () => !!(await (await core()).loadJapaneseTokenizer()))

/** Romanizes a line given as its syllables. Null when the dictionary can't be loaded. */
export const romanizeJapanese = (capsules: string[]) =>
  call<JapaneseRomanization | null>({ op: 'romanize', capsules }, async () =>
    (await core()).romanizeJapanese(capsules),
  )

/** Splits a line into words with their readings */
export const analyzeJapanese = (text: string) =>
  call<JapaneseWord[] | null>({ op: 'analyze', text }, async () =>
    (await core()).analyzeJapanese(text),
  )
