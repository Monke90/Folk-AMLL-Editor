/**
 * Physical keyboard geometry and key labels for the shortcut keyboard.
 * Shortcuts are matched on `KeyboardEvent.code` (the physical key), so the layout only
 * changes what each cap says, never which key a shortcut sits on.
 */

export interface KeyCap {
  code: string
  /** Width in key units (1 = a letter key) */
  w?: number
}
export interface KeyGap {
  gap: number
}
export type RowItem = KeyCap | KeyGap
export const isGap = (item: RowItem): item is KeyGap => 'gap' in item

const keys = (codes: string) => codes.split(' ').map((code) => ({ code }))
const letters = (s: string) => [...s].map((c) => ({ code: 'Key' + c }))

/** Main block: 15 units wide */
export const MAIN_ROWS: RowItem[][] = [
  [
    { code: 'Escape' },
    { gap: 1 },
    ...keys('F1 F2 F3 F4'),
    { gap: 0.5 },
    ...keys('F5 F6 F7 F8'),
    { gap: 0.5 },
    ...keys('F9 F10 F11 F12'),
  ],
  [
    { code: 'Backquote' },
    ...[...'1234567890'].map((d) => ({ code: 'Digit' + d })),
    ...keys('Minus Equal'),
    { code: 'Backspace', w: 2 },
  ],
  [
    { code: 'Tab', w: 1.5 },
    ...letters('QWERTYUIOP'),
    ...keys('BracketLeft BracketRight'),
    { code: 'Backslash', w: 1.5 },
  ],
  [
    { code: 'CapsLock', w: 1.75 },
    ...letters('ASDFGHJKL'),
    ...keys('Semicolon Quote'),
    { code: 'Enter', w: 2.25 },
  ],
  [
    { code: 'ShiftLeft', w: 2.25 },
    ...letters('ZXCVBNM'),
    ...keys('Comma Period Slash'),
    { code: 'ShiftRight', w: 2.75 },
  ],
  [
    { code: 'ControlLeft', w: 1.25 },
    { code: 'MetaLeft', w: 1.25 },
    { code: 'AltLeft', w: 1.25 },
    { code: 'Space', w: 6.25 },
    { code: 'AltRight', w: 1.25 },
    { code: 'MetaRight', w: 1.25 },
    { code: 'ContextMenu', w: 1.25 },
    { code: 'ControlRight', w: 1.25 },
  ],
]

/** Navigation block: 3 units wide, same row count as the main block */
export const NAV_ROWS: RowItem[][] = [
  keys('PrintScreen ScrollLock Pause'),
  keys('Insert Home PageUp'),
  keys('Delete End PageDown'),
  [],
  [{ gap: 1 }, { code: 'ArrowUp' }, { gap: 1 }],
  keys('ArrowLeft ArrowDown ArrowRight'),
]

export const MAIN_UNITS = 15
export const NAV_UNITS = 3
export const BLOCK_GAP_UNITS = 0.5

export type Modifier = 'ctrl' | 'alt' | 'shift'
/** Which layer a modifier cap switches; Folk treats ⌘ as Ctrl */
export const MODIFIER_OF: Record<string, Modifier> = {
  ControlLeft: 'ctrl',
  ControlRight: 'ctrl',
  MetaLeft: 'ctrl',
  MetaRight: 'ctrl',
  AltLeft: 'alt',
  AltRight: 'alt',
  ShiftLeft: 'shift',
  ShiftRight: 'shift',
}
/** Keys that can't carry a shortcut of their own */
export const UNBINDABLE = new Set(['Tab', 'CapsLock', 'ContextMenu', ...Object.keys(MODIFIER_OF)])

export type LayoutName = 'qwerty' | 'azerty' | 'qwertz'
export type LayoutChoice = 'auto' | LayoutName

const SYMBOLS: Record<string, string> = {
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
}
const LAYOUT_OVERRIDES: Record<LayoutName, Record<string, string>> = {
  qwerty: {},
  azerty: {
    KeyQ: 'A',
    KeyW: 'Z',
    KeyA: 'Q',
    KeyZ: 'W',
    KeyM: ',',
    Semicolon: 'M',
    Comma: ';',
    Period: ':',
    Slash: '!',
    Quote: 'ù',
    BracketLeft: '^',
    BracketRight: '$',
    Backslash: '*',
    Minus: ')',
    Backquote: '²',
  },
  qwertz: {
    KeyY: 'Z',
    KeyZ: 'Y',
    Minus: 'ß',
    Equal: '´',
    BracketLeft: 'Ü',
    BracketRight: '+',
    Semicolon: 'Ö',
    Quote: 'Ä',
    Backslash: '#',
    Slash: '-',
    Backquote: '^',
  },
}

export function keyLabel(
  code: string,
  layout: LayoutName,
  mac: boolean,
  detected?: Map<string, string>,
): string {
  const fromSystem = detected?.get(code)
  if (fromSystem && fromSystem.trim())
    return fromSystem.length === 1 ? fromSystem.toUpperCase() : fromSystem
  const override = LAYOUT_OVERRIDES[layout][code]
  if (override) return override
  if (code.startsWith('Key')) return code.slice(3)
  if (code.startsWith('Digit')) return code.slice(5)
  if (SYMBOLS[code]) return SYMBOLS[code]
  const named: Record<string, string> = {
    Escape: 'Esc',
    Backspace: '⌫',
    Tab: 'Tab',
    CapsLock: 'Caps',
    Enter: 'Enter',
    ShiftLeft: '⇧ Shift',
    ShiftRight: '⇧ Shift',
    ControlLeft: mac ? '⌃' : 'Ctrl',
    ControlRight: mac ? '⌃' : 'Ctrl',
    MetaLeft: mac ? '⌘' : 'Win',
    MetaRight: mac ? '⌘' : 'Win',
    AltLeft: mac ? '⌥' : 'Alt',
    AltRight: mac ? '⌥' : 'Alt',
    Space: '',
    ContextMenu: '☰',
    PrintScreen: 'PrtSc',
    ScrollLock: 'ScrLk',
    Pause: 'Pause',
    Insert: 'Ins',
    Delete: 'Del',
    Home: 'Home',
    End: 'End',
    PageUp: 'PgUp',
    PageDown: 'PgDn',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
  }
  return named[code] ?? code
}

/**
 * The system keyboard layout, where the browser can tell (Chromium's Keyboard API).
 * Returns the code → printed character map and which of the three layouts it looks like.
 */
export async function detectKeyboardLayout(): Promise<
  { map: Map<string, string>; name: LayoutName } | undefined
> {
  const api = (navigator as { keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> } })
    .keyboard
  if (!api?.getLayoutMap) return undefined
  try {
    const raw = await api.getLayoutMap()
    const map = new Map<string, string>()
    raw.forEach((value, key) => map.set(key, value))
    const q = map.get('KeyQ')?.toLowerCase()
    const y = map.get('KeyY')?.toLowerCase()
    const name: LayoutName = q === 'a' ? 'azerty' : y === 'z' ? 'qwertz' : 'qwerty'
    return { map, name }
  } catch {
    return undefined
  }
}
