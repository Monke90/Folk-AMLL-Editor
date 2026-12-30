import { type HotKey, getDefaultHotkeyMap } from '@core/hotkey'
import type { RuleSetting } from '@core/lint'
import type { SpectrogramColor } from '@core/spectrogram/colors'
import type { ThemeAccent } from '@core/theme'

import { isAppleDevice } from '@utils/detectAppleDevice'

export interface PreferenceSchema {
  // Data
  maxUndoSteps: number
  autoSaveEnabled: boolean
  autoSaveIntervalMinutes: number
  packAudioToProject: boolean
  ttmlAsDefault: boolean
  askPermissionOnOpen: boolean
  allowConsecutiveBackgroundLines: boolean
  discordRichPresenceEnabled: boolean
  highPerformanceMode: boolean
  // Shortcuts
  macStyleShortcuts: boolean
  hotkeyMap: HotKey.Map
  audioSeekingStepMs: number
  // Timing
  globalLatencyMs: number
  alwaysIgnoreBackground: boolean
  hideLineTiming: boolean
  highlightSelectedLineOnProgress: boolean
  // Roman
  sylRomanEnabled: boolean
  swapTranslateRoman: boolean
  hideTranslateRoman: boolean
  // Spectrogram
  spectrogramColor: SpectrogramColor
  spectrogramStyle: 'bars' | 'spectrogram'
  spectrogramShowSyllableBlocks: boolean
  spectrogramBlockScope: 'selected' | 'all'
  // Preview (Spicy Lyrics renderer)
  spicySimpleLyrics: boolean
  spicyForceLineSynced: boolean
  spicyJoinSplitWords: boolean
  spicyShowTranslation: boolean
  spicyShowRomanization: boolean
  spicyBackground: 'animated' | 'color' | 'none'
  spicyShowFps: boolean
  // Theme
  themeMode: 'system' | 'light' | 'dark'
  themeAccent: ThemeAccent
  // Spell check
  spellCheckEnabled: boolean
  /** CORS proxy for SpotMatch, with the page address added at the end; empty for the default */
  spotMatchProxy: string
  // Linter
  lintEnabled: boolean
  lintInlineHints: boolean
  lintRules: Record<string, RuleSetting>
  // Misc
  notifyCompatIssuesOnStartup: boolean
  spectrogramHeight: number
  scrollWithPlayback: boolean
}

export const getDefaultPref = (): PreferenceSchema => ({
  maxUndoSteps: 100,
  autoSaveEnabled: true,
  autoSaveIntervalMinutes: 3,
  packAudioToProject: true,
  ttmlAsDefault: false,
  askPermissionOnOpen: true,
  allowConsecutiveBackgroundLines: false,
  discordRichPresenceEnabled: false,
  highPerformanceMode: false,
  macStyleShortcuts: isAppleDevice(),
  hotkeyMap: getDefaultHotkeyMap(),
  audioSeekingStepMs: 5000,
  globalLatencyMs: 0,
  alwaysIgnoreBackground: false,
  hideLineTiming: true,
  highlightSelectedLineOnProgress: true,
  sylRomanEnabled: false,
  swapTranslateRoman: false,
  hideTranslateRoman: false,
  spectrogramColor: 'amber',
  spectrogramStyle: 'bars',
  spectrogramShowSyllableBlocks: false,
  spectrogramBlockScope: 'all',
  spicySimpleLyrics: false,
  spicyForceLineSynced: false,
  spicyJoinSplitWords: false,
  spicyShowTranslation: true,
  spicyShowRomanization: false,
  spicyBackground: 'animated',
  spicyShowFps: false,
  themeMode: 'system',
  themeAccent: 'amber',
  spellCheckEnabled: false,
  spotMatchProxy: '',
  lintEnabled: true,
  lintInlineHints: true,
  lintRules: {},
  notifyCompatIssuesOnStartup: true,
  spectrogramHeight: 240,
  scrollWithPlayback: false,
})
