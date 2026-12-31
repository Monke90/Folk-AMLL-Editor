// Sends lyric lines to a provider in batches and lines the answers back up
import type { Provider, TranslateJob } from './providers'
import { TranslateError } from './providers'

export interface TranslateProgress {
  done: number
  total: number
}

/** A line that only holds sounds or punctuation, which isn't worth translating */
const nothingToTranslate = (text: string) => !/\p{L}{2,}|\p{Script=Han}/u.test(text)

export async function translateLines(
  provider: Provider,
  texts: string[],
  job: Omit<TranslateJob, 'lines'>,
  onProgress: (p: TranslateProgress) => void,
): Promise<string[]> {
  const out = texts.map(() => '')
  // Same text, same translation: each distinct line is sent once
  const unique = [...new Set(texts.map((t) => t.trim()).filter((t) => !nothingToTranslate(t)))]
  const result = new Map<string, string>()
  onProgress({ done: 0, total: unique.length })
  for (let i = 0; i < unique.length; i += provider.batch) {
    if (job.signal?.aborted) throw new DOMException('Stopped', 'AbortError')
    const batch = unique.slice(i, i + provider.batch)
    const got = await provider.translate({ ...job, lines: batch })
    if (got.length !== batch.length)
      throw new TranslateError(
        `${provider.name} sent back ${got.length} lines for ${batch.length}; try again or pick another provider`,
      )
    batch.forEach((line, k) => result.set(line, got[k]!.trim()))
    onProgress({ done: Math.min(i + batch.length, unique.length), total: unique.length })
  }
  texts.forEach((t, i) => (out[i] = result.get(t.trim()) ?? ''))
  return out
}
