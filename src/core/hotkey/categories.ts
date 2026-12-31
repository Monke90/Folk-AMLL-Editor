import { hotkeyToString } from '.'
import type { HotKey as HK } from './types'

export type ShortcutCategory = 'file' | 'view' | 'editing' | 'timing' | 'audio'

export const SHORTCUT_GROUPS = [
  {
    title: 'file',
    commands: ['open', 'save', 'saveAs', 'new', 'exportToClipboard', 'importFromClipboard'],
  },
  {
    title: 'view',
    commands: ['switchToContent', 'switchToTiming', 'switchToPreview', 'preferences'],
  },
  {
    title: 'editing',
    commands: [
      'batchSplitText',
      'batchTimeShift',
      'metadata',
      'undo',
      'redo',
      'bookmark',
      'find',
      'replace',
      'selectAllLines',
      'selectAllSyls',
      'breakLine',
      'combineLines',
      'duet',
      'background',
      'connectNextLine',
    ],
  },
  {
    title: 'timing',
    commands: [
      'markBegin',
      'markEndBegin',
      'markEnd',
      'goPrevLine',
      'goPrevSyl',
      'goPrevSylnPlay',
      'goNextLine',
      'goNextSyl',
      'goNextSylnPlay',
      'playCurrSyl',
    ],
  },
  {
    title: 'audio',
    commands: [
      'chooseMedia',
      'seekBackward',
      'volumeUp',
      'playPauseAudio',
      'seekForward',
      'volumeDown',
    ],
  },
] as const satisfies { title: ShortcutCategory; commands: HK.Command[] }[]

export const CATEGORY_ICONS: Record<ShortcutCategory, string> = {
  file: 'mdi mdi-file-outline',
  view: 'mdi mdi-monitor',
  editing: 'mdi mdi-pencil-outline',
  timing: 'mdi mdi-timer-outline',
  audio: 'mdi mdi-music-note',
}

const categoryByCommand = new Map<HK.Command, ShortcutCategory>()
for (const group of SHORTCUT_GROUPS)
  for (const command of group.commands) categoryByCommand.set(command, group.title)

/** Copy, cut, paste and delete: built in, shown on the keyboard but not editable */
export const isBuiltIn = (command: HK.Command) => !categoryByCommand.has(command)
export const categoryOf = (command: HK.Command): ShortcutCategory =>
  categoryByCommand.get(command) ?? 'editing'

export const comboId = (key: HK.Key) =>
  `${key.ctrl ? 'C' : ''}${key.alt ? 'A' : ''}${key.shift ? 'S' : ''}:${key.code}`

/** Every bound combo → the commands on it (more than one means a conflict) */
export function indexBindings(map: HK.Map) {
  const index = new Map<string, HK.Command[]>()
  for (const command in map) {
    for (const key of map[command as HK.Command]) {
      if (!key.code) continue
      const id = comboId(key)
      const list = index.get(id)
      if (list) list.push(command as HK.Command)
      else index.set(id, [command as HK.Command])
    }
  }
  return index
}

/** Commands whose name or keys match a search */
export function searchShortcuts(
  map: HK.Map,
  query: string,
  nameOf: (command: HK.Command) => string,
  mac: boolean,
): Set<HK.Command> {
  const q = query.trim().toLowerCase().replace(/\s+/g, '')
  const out = new Set<HK.Command>()
  if (!q) return out
  for (const command in map) {
    const cmd = command as HK.Command
    const name = nameOf(cmd).toLowerCase().replace(/\s+/g, '')
    const keys = map[cmd].map((k) => hotkeyToString(k, mac).toLowerCase().replace(/\s+/g, ''))
    if (name.includes(q) || keys.some((k) => k === q || k.includes(q))) out.add(cmd)
  }
  return out
}
