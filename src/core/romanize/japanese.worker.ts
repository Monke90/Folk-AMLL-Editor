// Runs the Japanese dictionary and analysis off the main thread: building kuromoji's
// dictionary alone blocks for a second or more, which froze the editor.
import { analyzeJapanese, loadJapaneseTokenizer, romanizeJapanese } from './japaneseCore'

export type JapaneseRequest =
  | { id: number; op: 'warm' }
  | { id: number; op: 'romanize'; capsules: string[] }
  | { id: number; op: 'analyze'; text: string }

self.onmessage = async (e: MessageEvent<JapaneseRequest>) => {
  const req = e.data
  try {
    const result =
      req.op === 'warm'
        ? !!(await loadJapaneseTokenizer())
        : req.op === 'romanize'
          ? await romanizeJapanese(req.capsules)
          : await analyzeJapanese(req.text)
    self.postMessage({ id: req.id, result })
  } catch (err) {
    self.postMessage({ id: req.id, error: String(err) })
  }
}
