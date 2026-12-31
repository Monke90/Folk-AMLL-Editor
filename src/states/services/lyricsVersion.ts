// One shared "the lyrics changed" counter.
//
// Several services (undo history, auto-saved copies, lint, previews, the Genius panel) each
// used a deep watcher on every lyric line. A deep watcher walks the whole song again after
// every change, so on a long song one keystroke walked ~10,000 syllables five times.
//
// Here the song is walked once, by an effect that is never re-run on ordinary edits: Vue keeps
// the effect subscribed to every property it read, so any later change to any of them reaches
// it. Only when lines or syllables are added, removed or replaced (or the whole list is) does
// it walk again, so the new objects are watched too.
import { ReactiveEffect, readonly, ref } from 'vue'

import { useCoreStore } from '@states/stores'

const version = ref(0)
/** Goes up after every change to the lyrics or metadata. Watch this instead of a deep watch. */
export const lyricsVersion = readonly(version)

/** Reads every property, so the running effect subscribes to all of them */
function walkAll(value: unknown, seen: Set<object>) {
  if (value === null || typeof value !== 'object' || seen.has(value)) return
  seen.add(value)
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) walkAll(value[i], seen)
    return
  }
  for (const key in value) walkAll((value as Record<string, unknown>)[key], seen)
}

/** Reads only what decides which objects exist: the lists and their lengths */
function walkStructure(lines: readonly { syllables: readonly unknown[] }[], metadata: object) {
  for (let i = 0; i < lines.length; i++) {
    const syllables = lines[i]!.syllables
    for (let j = 0; j < syllables.length; j++) void syllables[j]
  }
  for (const key in metadata) {
    const values = (metadata as Record<string, unknown>)[key]
    if (Array.isArray(values)) void values.length
  }
}

let started = false
export function startLyricsVersion() {
  if (started) return
  started = true
  const core = useCoreStore()

  const everything = new ReactiveEffect(() => {
    walkAll(core.lyricLines, new Set())
    walkAll(core.metadata, new Set())
  })
  everything.scheduler = () => version.value++

  let rewalkQueued = false
  const structure = new ReactiveEffect(() => walkStructure(core.lyricLines, core.metadata))
  structure.scheduler = () => {
    version.value++
    if (rewalkQueued) return
    rewalkQueued = true
    // After the code that changed the lists has finished, before the user can type again
    queueMicrotask(() => {
      rewalkQueued = false
      structure.run()
      everything.run()
    })
  }

  structure.run()
  everything.run()
}
