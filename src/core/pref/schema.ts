import { type DiscordRpcSettings, defaultDiscordRpc } from '@core/discord/activity'
import { type HotKey, getDefaultHotkeyMap } from '@core/hotkey'
import type { RuleSetting } from '@core/lint'
import type { SpectrogramColor } from '@core/spectrogram/colors'
import type { FrequencyScale, TopFrequency } from '@core/spectrogram/frequencyScale'
import type { ThemeAccent } from '@core/theme'

import { isAppleDevice } from '@utils/detectAppleDevice'

export interface PreferenceSchema {
  // Data
  maxUndoSteps: number
  autoSaveEnabled: boolean
  /** Seconds between autosaves */
  autoSaveIntervalSeconds: number
  packAudioToProject: boolean
  ttmlAsDefault: boolean
  allowConsecutiveBackgroundLines: boolean
  discordRichPresenceEnabled: boolean
  /** What Discord Rich Presence shows (Settings → Discord) */
  discordRpc: DiscordRpcSettings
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
  /** How frequencies spread over the height: log and mel give voices more room */
  spectrogramFrequencyScale: FrequencyScale
  /** Full range, or stop at 8 kHz so a voice fills the height */
  spectrogramTopFrequency: TopFrequency
  /** Keep the playhead in view while playing: off, a page at a time, or centred */
  spectrogramFollow: 'off' | 'page' | 'smooth'
  /** Give lines that overlap in time their own row of word blocks */
  spectrogramLanes: boolean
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
  // Preview renderer choice, the docked preview panel, and the AMLL renderer's options
  previewRenderer: 'spicy' | 'amll'
  previewDock: boolean
  /** The Genius lyrics panel on the right; it and the docked preview take turns */
  geniusPanel: boolean
  /** Mark Genius lines that differ from the editor */
  geniusCompare: boolean
  amllAlignAnchor: 'top' | 'center' | 'bottom'
  /** Where the current line sits, as a fraction of the height from the top */
  amllAlignPosition: number
  amllSpring: boolean
  amllBlur: boolean
  amllScale: boolean
  amllHidePassed: boolean
  amllWordFade: number
  /** Lyric size in percent of the default */
  amllFontScale: number
  amllFontWeight: number
  amllShowTranslation: boolean
  amllShowRomanization: boolean
  amllBackground: 'mesh' | 'pixi' | 'color' | 'none'
  amllBgFlowSpeed: number
  amllBgFps: number
  // Theme
  themeMode: 'system' | 'light' | 'dark'
  /** Standard panels, Liquid Glass over an animated background (styles/glass.scss), or the
   * system24 and Cyberpunk looks (styles/system24.scss, styles/cyberpunk.scss) */
  themeStyle: 'standard' | 'glass' | 'system24' | 'cyberpunk'
  /** A built-in accent, or 'custom' for themeCustomAccent */
  themeAccent: ThemeAccent | 'custom'
  /** The custom accent color, as #rrggbb */
  themeCustomAccent: string
  /** How strongly the background image shows, 0-100 */
  appBackdropStrength: number
  /** Blur on the background image, 0-100 % (100 % is a fully soft, colour-only backdrop) */
  appBackdropBlurPct: number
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
  autoSaveIntervalSeconds: 5,
  packAudioToProject: true,
  ttmlAsDefault: false,
  allowConsecutiveBackgroundLines: false,
  discordRichPresenceEnabled: false,
  discordRpc: defaultDiscordRpc(),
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
  spectrogramFrequencyScale: 'mel',
  spectrogramTopFrequency: 'full',
  spectrogramFollow: 'page',
  spectrogramLanes: true,
  spectrogramShowSyllableBlocks: false,
  spectrogramBlockScope: 'all',
  spicySimpleLyrics: false,
  spicyForceLineSynced: false,
  spicyJoinSplitWords: false,
  spicyShowTranslation: true,
  spicyShowRomanization: false,
  spicyBackground: 'animated',
  spicyShowFps: false,
  previewRenderer: 'spicy',
  previewDock: false,
  geniusPanel: false,
  geniusCompare: true,
  amllAlignAnchor: 'center',
  amllAlignPosition: 0.4,
  amllSpring: true,
  amllBlur: true,
  amllScale: true,
  amllHidePassed: false,
  amllWordFade: 0.5,
  amllFontScale: 100,
  amllFontWeight: 600,
  amllShowTranslation: true,
  amllShowRomanization: true,
  amllBackground: 'mesh',
  amllBgFlowSpeed: 2,
  amllBgFps: 30,
  themeMode: 'system',
  themeStyle: 'standard',
  themeAccent: 'emerald',
  themeCustomAccent: '#e0884a',
  appBackdropStrength: 60,
  appBackdropBlurPct: 100,
  spellCheckEnabled: false,
  spotMatchProxy: '',
  lintEnabled: true,
  lintInlineHints: true,
  lintRules: {},
  notifyCompatIssuesOnStartup: true,
  spectrogramHeight: 240,
  scrollWithPlayback: false,
})
