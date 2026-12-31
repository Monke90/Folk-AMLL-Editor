// Tooltips for long lists. A `v-tooltip` builds a tooltip component for every element it is
// on, which made each lyric row slow to appear. Elements in the editor lists instead carry a
// `data-tip` attribute ("\n" for line breaks); one listener on the page shows a single shared
// tooltip that looks the same as the floating-vue ones.

const SHOW_DELAY_MS = 750
const GAP = 8

let started = false
let root: HTMLDivElement | null = null
let inner: HTMLDivElement | null = null
let current: Element | null = null
let timer: ReturnType<typeof setTimeout> | undefined
/** After a click, the tooltip stays away until the pointer leaves the element */
let suppressed: Element | null = null

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** Lines of a tooltip, for `data-tip` */
export const tipLines = (...lines: string[]) => lines.filter(Boolean).join('\n')

function ensureEl() {
  if (root) return
  root = document.createElement('div')
  root.className = 'fast-tip v-popper--theme-tooltip'
  root.setAttribute('role', 'tooltip')
  inner = document.createElement('div')
  inner.className = 'v-popper__inner'
  root.appendChild(inner)
  document.body.appendChild(root)
}

function show(el: Element) {
  const text = el.getAttribute('data-tip')
  if (!text || !el.isConnected) return
  ensureEl()
  inner!.innerHTML = escapeHtml(text).replace(/\n/g, '<br>')
  root!.classList.remove('shown', 'below')
  root!.style.left = '0px'
  root!.style.top = '0px'
  const r = el.getBoundingClientRect()
  const tip = root!.getBoundingClientRect()
  let top = r.top - tip.height - GAP
  if (top < 4) {
    top = r.bottom + GAP
    root!.classList.add('below')
  }
  const left = Math.min(
    Math.max(4, r.left + r.width / 2 - tip.width / 2),
    window.innerWidth - tip.width - 4,
  )
  root!.style.left = `${Math.round(left)}px`
  root!.style.top = `${Math.round(top)}px`
  root!.classList.add('shown')
}

export function hideFastTip() {
  clearTimeout(timer)
  timer = undefined
  root?.classList.remove('shown')
}

function onOver(e: PointerEvent) {
  const target = (e.target as Element | null)?.closest?.('[data-tip]') ?? null
  if (target === current) return
  hideFastTip()
  current = target
  if (suppressed && suppressed !== target) suppressed = null
  if (!target || target === suppressed) return
  timer = setTimeout(() => show(target), SHOW_DELAY_MS)
}

export function startFastTips() {
  if (started) return
  started = true
  document.addEventListener('pointerover', onOver, { passive: true })
  document.addEventListener(
    'pointerdown',
    () => {
      suppressed = current
      hideFastTip()
    },
    { capture: true, passive: true },
  )
  for (const ev of ['wheel', 'keydown', 'blur'] as const)
    window.addEventListener(ev, hideFastTip, { capture: true, passive: true })
  document.addEventListener('scroll', hideFastTip, { capture: true, passive: true })
}
