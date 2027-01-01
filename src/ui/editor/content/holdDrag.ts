// Press and hold a syllable's text, then drag it to move it: the same move (or copy, with
// Ctrl/⌘) as dragging its ☰ handle, for people who grab the word itself. A quick press still
// places the text cursor, and moving before the hold ends still selects text.
import { useCoreStore, useRuntimeStore } from '@states/stores'

import { dropSyllables } from './syllableDrop'

const HOLD_MS = 350
/** How far the pointer may wander during the hold before it counts as selecting text */
const SLOP_PX = 6
/** Scrolls the editor while the pointer is this close to its top or bottom */
const EDGE_PX = 48

interface HoldOptions {
  /** Selects the pressed syllable (keeping a selection it is already part of) */
  select: () => void
  /** Shows the syllable as picked up */
  setHolding: (holding: boolean) => void
}

/** The gap under the pointer: a gap itself, or the nearer side of a syllable */
function gapAt(x: number, y: number): HTMLElement | null {
  const el = document.elementFromPoint(x, y)
  const gap = el?.closest<HTMLElement>('.winsert-indicator')
  if (gap) return gap
  const syl = el?.closest<HTMLElement>('.csyl[data-line]')
  if (!syl) return null
  const rect = syl.getBoundingClientRect()
  const index = Number(syl.dataset.index) + (x > rect.left + rect.width / 2 ? 1 : 0)
  return document.querySelector<HTMLElement>(
    `.winsert-indicator[data-line="${syl.dataset.line}"][data-gap="${index}"]`,
  )
}

export function startHoldDrag(down: PointerEvent, options: HoldOptions) {
  if (down.button !== 0 || down.shiftKey) return
  const runtimeStore = useRuntimeStore()
  const coreStore = useCoreStore()
  const scroller = (down.currentTarget as HTMLElement | null)?.closest<HTMLElement>(
    '.editor-scroller',
  )
  let dragging = false
  let gap: HTMLElement | null = null
  let x = down.clientX
  let y = down.clientY
  let copy = down.ctrlKey || down.metaKey
  let scrollFrame = 0

  const timer = setTimeout(begin, HOLD_MS)

  function begin() {
    dragging = true
    options.select()
    ;(document.activeElement as HTMLElement | null)?.blur?.()
    window.getSelection()?.removeAllRanges()
    document.body.classList.add('folk-hold-dragging')
    options.setHolding(true)
    runtimeStore.isDragging = true
    runtimeStore.isDraggingCopy = copy
    runtimeStore.canDrop = false
    // The drag ghost follows pointer moves; show it at once where the pointer is
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y }))
    scrollFrame = requestAnimationFrame(autoScroll)
  }

  function setGap(next: HTMLElement | null) {
    if (next === gap) return
    gap?.classList.remove('dragover')
    gap = next
    gap?.classList.add('dragover')
    runtimeStore.canDrop = !!gap
  }

  function autoScroll() {
    if (!dragging) return
    if (scroller) {
      const rect = scroller.getBoundingClientRect()
      const speed =
        y < rect.top + EDGE_PX
          ? -Math.ceil((rect.top + EDGE_PX - y) / 4)
          : y > rect.bottom - EDGE_PX
            ? Math.ceil((y - rect.bottom + EDGE_PX) / 4)
            : 0
      if (speed) {
        scroller.scrollTop += speed
        setGap(gapAt(x, y))
      }
    }
    scrollFrame = requestAnimationFrame(autoScroll)
  }

  function onMove(e: PointerEvent) {
    x = e.clientX
    y = e.clientY
    if (!dragging) {
      if (Math.hypot(x - down.clientX, y - down.clientY) > SLOP_PX) finish(false)
      return
    }
    e.preventDefault()
    copy = e.ctrlKey || e.metaKey
    runtimeStore.isDraggingCopy = copy
    setGap(gapAt(x, y))
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault()
      finish(false)
    }
  }

  function finish(drop: boolean) {
    clearTimeout(timer)
    cancelAnimationFrame(scrollFrame)
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onCancel)
    window.removeEventListener('keydown', onKey, true)
    if (!dragging) return
    dragging = false
    const target = gap
    setGap(null)
    document.body.classList.remove('folk-hold-dragging')
    options.setHolding(false)
    runtimeStore.isDragging = false
    runtimeStore.isDraggingCopy = false
    runtimeStore.canDrop = false
    if (!drop || !target) return
    const line = coreStore.lyricLines[Number(target.dataset.line)]
    if (line) dropSyllables(line, Number(target.dataset.gap), copy)
  }
  const onUp = () => finish(true)
  const onCancel = () => finish(false)

  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onCancel)
  window.addEventListener('keydown', onKey, true)
}
