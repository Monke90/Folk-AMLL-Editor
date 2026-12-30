import { parseLyrics, stringifyLyrics } from '@vendors/folk-core'

import type { Persist } from '@core/types'

import { coreCreate } from '@states/stores/core'

import { isNativeCoreReady } from './nativeInit'
import type { Convert as CV } from './types'

// Bridge to the Rust converters in crates/folk-core, compiled to WebAssembly.
// Lyric data crosses the boundary as JSON. Until the module has loaded (see
// ./nativeInit), or if it fails to load, the TypeScript converters are used.

/** Give parsed lines ids and make them reactive, as the editor's store expects. */
function adopt(data: Persist): Persist {
  return {
    metadata: data.metadata,
    lines: data.lines.map((line) =>
      coreCreate.newLine({
        ...line,
        syllables: line.syllables.map((syl) => coreCreate.newSyllable(syl)),
      }),
    ),
  }
}

/** A format handler that runs in Rust, falling back to `fallback`. */
export function nativeFormatHandler(
  key: CV.PortFormatKey,
  fallback: CV.FormatHandler,
): CV.FormatHandler {
  return {
    parser: (content) =>
      isNativeCoreReady() ? adopt(JSON.parse(parseLyrics(key, content))) : fallback.parser(content),
    stringifier: (data) =>
      isNativeCoreReady() ? stringifyLyrics(key, JSON.stringify(data)) : fallback.stringifier(data),
  }
}
