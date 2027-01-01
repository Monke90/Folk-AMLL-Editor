/**
 * Discord Rich Presence: the settings, and turning them plus what is happening in the
 * editor into the activity Discord shows. The desktop app sends it to Discord
 * (src-tauri/src/discord.rs); Settings → Discord shows the same activity as a preview.
 */

export type RpcMode = 'idle' | 'edit' | 'time' | 'preview' | 'playing'
export type RpcPreset = 'rich' | 'minimal' | 'private' | 'custom'

export interface DiscordRpcSettings {
  preset: RpcPreset
  /** The verb Discord shows: "Listening to", "Playing", ... */
  activityType: 'listening' | 'playing' | 'watching' | 'competing'
  /** What the member list shows after the verb */
  statusDisplay: 'name' | 'details' | 'state'
  /** Elapsed time since the file was opened, the song's position while it plays, or none */
  timer: 'session' | 'song' | 'off'
  largeImage: 'icon' | 'cover' | 'mode' | 'none'
  smallImage: 'mode' | 'icon' | 'none'
  /** The first line, with {placeholders} */
  details: string
  /** The second line for each mode, with {placeholders} */
  texts: Record<RpcMode, string>
  /** A "Get tool" button under the activity, opening the website */
  websiteButton: boolean
  /** Hide the activity after this many minutes without edits or playback; 0 keeps it */
  idleMinutes: number
}

/** The values each choice may take, to check settings saved by another version */
const CHOICES = {
  preset: ['rich', 'minimal', 'private', 'custom'],
  activityType: ['listening', 'playing', 'watching', 'competing'],
  statusDisplay: ['name', 'details', 'state'],
  timer: ['session', 'song', 'off'],
  largeImage: ['icon', 'cover', 'mode', 'none'],
  smallImage: ['mode', 'icon', 'none'],
} as const satisfies { [K in keyof DiscordRpcSettings]?: readonly DiscordRpcSettings[K][] }

/**
 * Saved settings merged over the defaults, with anything unknown or of the wrong type (from
 * an older or newer version, or edited by hand) replaced by its default.
 */
export function normalizeDiscordRpc(saved: unknown): DiscordRpcSettings {
  const d = defaultDiscordRpc()
  if (!saved || typeof saved !== 'object') return d
  const s = saved as Record<string, unknown>
  const choice = <K extends keyof typeof CHOICES>(k: K) =>
    ((CHOICES[k] as readonly unknown[]).includes(s[k]) ? s[k] : d[k]) as DiscordRpcSettings[K]
  const text = (v: unknown, fallback: string) => (typeof v === 'string' ? v : fallback)
  const savedTexts = (s.texts && typeof s.texts === 'object' ? s.texts : {}) as Record<
    string,
    unknown
  >
  const texts = { ...d.texts }
  for (const mode of Object.keys(texts) as RpcMode[])
    texts[mode] = text(savedTexts[mode], texts[mode])
  return {
    preset: choice('preset'),
    activityType: choice('activityType'),
    statusDisplay: choice('statusDisplay'),
    timer: choice('timer'),
    largeImage: choice('largeImage'),
    smallImage: choice('smallImage'),
    details: text(s.details, d.details),
    texts,
    websiteButton: typeof s.websiteButton === 'boolean' ? s.websiteButton : d.websiteButton,
    idleMinutes:
      typeof s.idleMinutes === 'number' && Number.isFinite(s.idleMinutes) && s.idleMinutes >= 0
        ? s.idleMinutes
        : d.idleMinutes,
  }
}

export const WEBSITE_URL = 'https://folk-amll-tool.xyz'
export const WEBSITE_BUTTON_LABEL = 'Get Tool'
/** Pictures for the activity, served by the website (public/rpc) */
export const RPC_IMAGE_BASE = `${WEBSITE_URL}/rpc`

export const DEFAULT_TEXTS: Record<RpcMode, string> = {
  idle: 'Working on lyrics',
  edit: 'Editing lyrics',
  time: 'Syncing lyrics',
  preview: 'Previewing',
  playing: 'Listening back',
}

export const defaultDiscordRpc = (): DiscordRpcSettings => ({
  preset: 'rich',
  activityType: 'listening',
  statusDisplay: 'details',
  timer: 'song',
  largeImage: 'cover',
  smallImage: 'mode',
  details: '{artist} - {title}',
  texts: { ...DEFAULT_TEXTS },
  websiteButton: true,
  idleMinutes: 10,
})

/** What each preset changes; picking a preset writes these, any later change makes it Custom */
export const PRESETS: Record<Exclude<RpcPreset, 'custom'>, Partial<DiscordRpcSettings>> = {
  rich: { details: '{artist} - {title}', largeImage: 'cover', smallImage: 'mode', timer: 'song' },
  minimal: { details: '{mode}', largeImage: 'icon', smallImage: 'mode', timer: 'session' },
  private: { details: 'Working on lyrics', largeImage: 'icon', smallImage: 'none', timer: 'off' },
}

export const PLACEHOLDERS = ['title', 'artist', 'mode', 'progress', 'lines', 'file'] as const

export interface RpcContext {
  mode: RpcMode
  title?: string
  artist?: string
  file?: string
  lines: number
  /** Share of words synced, 0-100 */
  progress: number
  /** The mode's name in the user's language, for {mode} */
  modeLabel: string
  /** When the file was opened, ms */
  sessionStart: number
  positionMs: number
  lengthMs: number
  /** The song's album cover, when known */
  cover?: string
  now: number
}

export interface RpcActivity {
  details?: string
  state?: string
  activityType: DiscordRpcSettings['activityType']
  statusDisplay: DiscordRpcSettings['statusDisplay']
  largeImage?: string
  largeText?: string
  smallImage?: string
  smallText?: string
  buttons: { label: string; url: string }[]
  startTimestamp?: number
  endTimestamp?: number
}

const MODE_NAMES: Record<RpcMode, string> = {
  idle: 'Idle',
  edit: 'Editing',
  time: 'Syncing',
  preview: 'Previewing',
  playing: 'Listening',
}

const SEPARATOR = '\\s*[-–·|:]\\s*'

export function fillTemplate(template: string, ctx: RpcContext, hideSong: boolean) {
  const values: Record<(typeof PLACEHOLDERS)[number], string> = {
    title: hideSong ? '' : (ctx.title ?? 'Untitled'),
    artist: hideSong ? '' : (ctx.artist ?? 'Unknown artist'),
    mode: ctx.modeLabel,
    progress: `${Math.round(ctx.progress)}%`,
    lines: String(ctx.lines),
    file: hideSong ? '' : (ctx.file ?? ''),
  }
  // An empty value takes the separator next to it along, so "{artist} - {title}" with no
  // artist reads "Title", not "- Title"; the song's own dashes and colons stay as they are
  let text = template
  for (const [key, value] of Object.entries(values)) {
    if (value) continue
    text = text
      .replace(new RegExp(`${SEPARATOR}\\{${key}\\}`, 'g'), '')
      .replace(new RegExp(`\\{${key}\\}${SEPARATOR}`, 'g'), '')
  }
  return text
    .replace(/\{(\w+)\}/g, (m, key: string) =>
      key in values ? values[key as keyof typeof values] : m,
    )
    .replace(/\s{2,}/g, ' ')
    .trim()
}

export function buildActivity(s: DiscordRpcSettings, ctx: RpcContext): RpcActivity {
  const hideSong = s.preset === 'private'
  const modeImage = `${RPC_IMAGE_BASE}/${ctx.mode}.png`
  const icon = `${RPC_IMAGE_BASE}/icon.png`
  const pick = (which: DiscordRpcSettings['largeImage'] | DiscordRpcSettings['smallImage']) => {
    if (which === 'icon') return { image: icon, text: 'Folk AMLL Editor' }
    if (which === 'mode') return { image: modeImage, text: MODE_NAMES[ctx.mode] }
    if (which === 'cover')
      return ctx.cover && !hideSong
        ? { image: ctx.cover, text: [ctx.title, ctx.artist].filter(Boolean).join(' · ') }
        : { image: icon, text: 'Folk AMLL Editor' }
    return undefined
  }
  const large = pick(s.largeImage)
  // No small picture when it would repeat the large one (a missing cover falls back to the
  // app icon, for instance)
  const smallPick = pick(s.smallImage)
  const small = smallPick?.image === large?.image ? undefined : smallPick

  const buttons: RpcActivity['buttons'] = s.websiteButton
    ? [{ label: WEBSITE_BUTTON_LABEL, url: WEBSITE_URL }]
    : []

  const activity: RpcActivity = {
    details: fillTemplate(s.details, ctx, hideSong) || undefined,
    // An emptied box hides the second line
    state: fillTemplate(s.texts[ctx.mode] ?? DEFAULT_TEXTS[ctx.mode], ctx, hideSong) || undefined,
    activityType: s.activityType,
    statusDisplay: s.statusDisplay,
    largeImage: large?.image,
    largeText: large?.text || undefined,
    smallImage: small?.image,
    smallText: small?.text || undefined,
    buttons,
  }
  if (s.timer === 'session') activity.startTimestamp = ctx.sessionStart
  else if (s.timer === 'song' && ctx.mode === 'playing') {
    activity.startTimestamp = ctx.now - ctx.positionMs
    if (ctx.lengthMs > 0) activity.endTimestamp = ctx.now + (ctx.lengthMs - ctx.positionMs)
  } else if (s.timer === 'song') activity.startTimestamp = ctx.sessionStart
  return activity
}
