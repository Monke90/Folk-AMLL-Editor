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
  websiteButton: boolean
  websiteLabel: string
  customButton: boolean
  customLabel: string
  customUrl: string
  /** Hide the activity after this many minutes without edits or playback; 0 keeps it */
  idleMinutes: number
}

export const WEBSITE_URL = 'https://folk-amll-tool.xyz'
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
  websiteLabel: 'Open Folk AMLL Editor',
  customButton: false,
  customLabel: '',
  customUrl: '',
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

export function fillTemplate(template: string, ctx: RpcContext, hideSong: boolean) {
  const values: Record<(typeof PLACEHOLDERS)[number], string> = {
    title: hideSong ? '' : (ctx.title ?? 'Untitled'),
    artist: hideSong ? '' : (ctx.artist ?? 'Unknown artist'),
    mode: ctx.modeLabel,
    progress: `${Math.round(ctx.progress)}%`,
    lines: String(ctx.lines),
    file: hideSong ? '' : (ctx.file ?? ''),
  }
  return (
    template
      .replace(/\{(\w+)\}/g, (m, key: string) =>
        key in values ? values[key as keyof typeof values] : m,
      )
      // A missing artist or title leaves a stray dash or dot behind; tidy it
      .replace(/^\s*[-–·|:]\s*|\s*[-–·|:]\s*$/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim()
  )
}

export const isSafeUrl = (url: string) => /^https:\/\/[^\s]+\.[^\s]+/.test(url.trim())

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
  // The small picture would repeat the large one
  const small = s.smallImage === s.largeImage ? undefined : pick(s.smallImage)

  const buttons: RpcActivity['buttons'] = []
  if (s.websiteButton && s.websiteLabel.trim())
    buttons.push({ label: s.websiteLabel.trim().slice(0, 32), url: WEBSITE_URL })
  if (s.customButton && s.customLabel.trim() && isSafeUrl(s.customUrl))
    buttons.push({ label: s.customLabel.trim().slice(0, 32), url: s.customUrl.trim() })

  const activity: RpcActivity = {
    details: fillTemplate(s.details, ctx, hideSong) || undefined,
    state: fillTemplate(s.texts[ctx.mode] || DEFAULT_TEXTS[ctx.mode], ctx, hideSong) || undefined,
    activityType: s.activityType,
    statusDisplay: s.statusDisplay,
    largeImage: large?.image,
    largeText: large?.text || undefined,
    smallImage: small?.image,
    smallText: small?.text || undefined,
    buttons: buttons.slice(0, 2),
  }
  if (s.timer === 'session') activity.startTimestamp = ctx.sessionStart
  else if (s.timer === 'song' && ctx.mode === 'playing') {
    activity.startTimestamp = ctx.now - ctx.positionMs
    if (ctx.lengthMs > 0) activity.endTimestamp = ctx.now + (ctx.lengthMs - ctx.positionMs)
  } else if (s.timer === 'song') activity.startTimestamp = ctx.sessionStart
  return activity
}
