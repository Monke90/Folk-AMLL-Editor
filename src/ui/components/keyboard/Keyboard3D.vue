<template>
  <div
    ref="stageEl"
    class="kb-stage"
    :class="{ 'kb-searching': matches !== undefined, 'kb-intro': intro }"
    :style="{ '--u': `${unit}px`, '--tx': `${tilt.x}deg`, '--ty': `${tilt.y}deg` }"
    @pointermove="onTilt"
    @pointerleave="resetTilt"
  >
    <div class="kb-board" role="group" :aria-label="label">
      <div v-for="(block, b) in blocks" :key="b" class="kb-block">
        <div v-for="(row, r) in block" :key="r" class="kb-row">
          <template v-for="(item, i) in row" :key="`${r}-${i}`">
            <span v-if="isGap(item)" class="kb-gap" :style="{ '--w': item.gap }" />
            <button
              v-else
              type="button"
              class="kb-cap"
              :class="capClass(item.code)"
              :style="capStyle(item, r, i, b)"
              :data-code="item.code"
              :data-cat="capInfo(item.code).category"
              :aria-pressed="isModifier(item.code) ? isLayerOn(item.code) : undefined"
              :aria-label="capInfo(item.code).aria"
              @click="onCap(item.code)"
              @pointerenter="emit('hover', item.code)"
              @pointerleave="emit('hover', undefined)"
            >
              <span :key="layerKey" class="kb-face">
                <span class="kb-label">{{ capInfo(item.code).label }}</span>
                <i
                  v-if="capInfo(item.code).category"
                  class="kb-icon"
                  :class="CATEGORY_ICONS[capInfo(item.code).category!]"
                  aria-hidden="true"
                />
                <span v-if="capInfo(item.code).conflict" class="kb-badge" aria-hidden="true"
                  >!</span
                >
              </span>
            </button>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useElementSize, usePreferredReducedMotion } from '@vueuse/core'
import { computed, onMounted, ref } from 'vue'

import { CATEGORY_ICONS, type ShortcutCategory, categoryOf, comboId } from '@core/hotkey/categories'
import {
  BLOCK_GAP_UNITS,
  type KeyCap,
  type LayoutName,
  MAIN_ROWS,
  MAIN_UNITS,
  MODIFIER_OF,
  type Modifier,
  NAV_ROWS,
  NAV_UNITS,
  UNBINDABLE,
  isGap,
  keyLabel,
} from '@core/hotkey/keyboardLayout'
import type { HotKey as HK } from '@core/hotkey/types'

const props = defineProps<{
  label: string
  layer: Record<Modifier, boolean>
  layout: LayoutName
  detectedMap?: Map<string, string>
  mac: boolean
  index: Map<string, HK.Command[]>
  selected?: string
  /** Undefined while not searching */
  matches?: Set<HK.Command>
  /** Physical keys held right now */
  pressed: Set<string>
  /** Briefly highlighted after a shortcut is typed */
  pulse?: string
  nameOf: (command: HK.Command) => string
  freeText: string
}>()
const emit = defineEmits<{
  select: [code: string]
  toggleModifier: [modifier: Modifier]
  hover: [code: string | undefined]
}>()

const blocks = [MAIN_ROWS, NAV_ROWS]
const stageEl = ref<HTMLElement | null>(null)
const { width } = useElementSize(stageEl)
// Board width in units: keys plus the 0.1u gap after each, the block gap and the board's
// padding; then about 8% more because the front of the tilted board is nearer the eye
const BOARD_UNITS = (MAIN_UNITS + NAV_UNITS) * 1.1 + BLOCK_GAP_UNITS + 0.6
const unit = computed(() => Math.max(20, Math.min(62, (width.value - 40) / (BOARD_UNITS * 1.08))))

const isModifier = (code: string) => code in MODIFIER_OF
const isLayerOn = (code: string) => props.layer[MODIFIER_OF[code]!]
const layerKey = computed(() => `${+props.layer.ctrl}${+props.layer.alt}${+props.layer.shift}`)

interface CapInfo {
  label: string
  category?: ShortcutCategory
  commands: HK.Command[]
  conflict: boolean
  match?: boolean
  aria: string
}
const infos = computed(() => {
  const out = new Map<string, CapInfo>()
  const layerCombo = (code: string) => comboId({ code, ...props.layer })
  const allFor = new Map<string, HK.Command[]>()
  for (const [id, commands] of props.index) {
    const code = id.slice(id.indexOf(':') + 1)
    allFor.set(code, [...(allFor.get(code) ?? []), ...commands])
  }
  const codes = [...MAIN_ROWS, ...NAV_ROWS].flat().filter((x): x is KeyCap => !isGap(x))
  for (const { code } of codes) {
    const label = keyLabel(code, props.layout, props.mac, props.detectedMap)
    const commands = props.index.get(layerCombo(code)) ?? []
    const anyLayer = allFor.get(code) ?? []
    const match = props.matches ? anyLayer.some((c) => props.matches!.has(c)) : undefined
    const name = label || 'Space'
    out.set(code, {
      label,
      category: commands[0] ? categoryOf(commands[0]) : undefined,
      commands,
      conflict: commands.length > 1,
      match,
      aria: commands.length
        ? `${name}: ${commands.map(props.nameOf).join(', ')}`
        : isModifier(code) || UNBINDABLE.has(code)
          ? name
          : `${name}: ${props.freeText}`,
    })
  }
  return out
})
const capInfo = (code: string) => infos.value.get(code)!

function capClass(code: string) {
  const info = capInfo(code)
  return {
    'is-mod': isModifier(code),
    'is-on': isModifier(code) && isLayerOn(code),
    'is-bound': !!info.category,
    'is-selected': props.selected === code,
    'is-pressed': props.pressed.has(code),
    'is-pulse': props.pulse === code,
    'is-match': info.match === true,
    'is-dim': info.match === false,
    'is-conflict': info.conflict,
    'is-dead': UNBINDABLE.has(code) && !isModifier(code),
  }
}
function capStyle(item: KeyCap, row: number, col: number, block: number) {
  return {
    '--w': item.w ?? 1,
    // Order of the drop-in and flip waves: left to right, top to bottom
    '--i': row * 3 + col + block * 16,
    '--col': col + block * 16,
  }
}

function onCap(code: string) {
  if (isModifier(code)) emit('toggleModifier', MODIFIER_OF[code]!)
  else if (!UNBINDABLE.has(code)) emit('select', code)
}

// The board leans a little toward the pointer
const reduced = usePreferredReducedMotion()
const tilt = ref({ x: 0, y: 0 })
function onTilt(e: PointerEvent) {
  if (reduced.value === 'reduce' || !stageEl.value) return
  const r = stageEl.value.getBoundingClientRect()
  const x = (e.clientX - r.left) / r.width - 0.5
  const y = (e.clientY - r.top) / r.height - 0.5
  tilt.value = { x: +(x * 7).toFixed(2), y: +(-y * 6).toFixed(2) }
}
const resetTilt = () => (tilt.value = { x: 0, y: 0 })

// Keys drop in once when the keyboard first appears
const intro = ref(true)
onMounted(() => setTimeout(() => (intro.value = false), 1400))
</script>

<style lang="scss">
.kb-stage {
  --cap-top: color-mix(in srgb, var(--p-surface-0, #fff) 92%, var(--p-surface-400));
  --cap-side: color-mix(in srgb, var(--p-surface-400) 80%, var(--p-surface-0));
  --cap-text: var(--p-surface-700);
  --board: color-mix(in srgb, var(--p-surface-300) 70%, var(--p-surface-100));
  --board-edge: color-mix(in srgb, var(--p-surface-500) 70%, var(--p-surface-300));
  --depth: calc(var(--u) * 0.12);
  --gap: calc(var(--u) * 0.1);
  --cat: var(--p-primary-color);
  perspective: calc(var(--u) * 40);
  perspective-origin: 50% 0%;
  padding: calc(var(--u) * 0.4) 20px calc(var(--u) * 0.9);
  user-select: none;

  .app-dark & {
    --cap-top: color-mix(in srgb, var(--p-surface-700) 85%, var(--p-surface-600));
    --cap-side: var(--p-surface-900);
    --cap-text: var(--p-surface-200);
    --board: color-mix(in srgb, var(--p-surface-900) 70%, var(--p-surface-800));
    --board-edge: var(--p-surface-950);
  }
}

.kb-board {
  display: flex;
  justify-content: center;
  gap: calc(var(--u) * 0.5);
  width: fit-content;
  margin: 0 auto;
  padding: calc(var(--u) * 0.3);
  border-radius: calc(var(--u) * 0.3);
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--board) 85%, #fff) 0%,
    var(--board) 40%
  );
  // The board's front edge, seen from above
  border-bottom: calc(var(--u) * 0.28) solid var(--board-edge);
  box-shadow:
    0 calc(var(--u) * 0.9) calc(var(--u) * 1.2) calc(var(--u) * -0.4) rgb(0 0 0 / 0.45),
    inset 0 1px 0 rgb(255 255 255 / 0.12);
  transform: rotateX(calc(22deg + var(--ty))) rotateY(var(--tx));
  transform-origin: 50% 0%;
  transition: transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.kb-block {
  display: flex;
  flex-direction: column;
  gap: var(--gap);
}
.kb-row {
  display: flex;
  gap: var(--gap);
  height: var(--u);
  &:first-child {
    // Function row sits a little apart
    margin-bottom: calc(var(--u) * 0.18);
  }
}
.kb-gap {
  // A gap stands in for that many keys, minus the one gap the row adds after it
  width: calc(var(--w) * (var(--u) + var(--gap)) - var(--gap));
  flex: none;
}

.kb-cap {
  position: relative;
  flex: none;
  width: calc(var(--w) * (var(--u) + var(--gap)) - var(--gap));
  height: calc(var(--u) - var(--depth));
  padding: 0;
  border: 0;
  border-radius: calc(var(--u) * 0.14);
  cursor: pointer;
  color: var(--cap-text);
  font: inherit;
  font-size: calc(var(--u) * 0.24);
  background:
    radial-gradient(120% 90% at 50% 0%, rgb(255 255 255 / 0.18), transparent 60%), var(--cap-top);
  box-shadow:
    0 var(--depth) 0 var(--cap-side),
    0 calc(var(--depth) + 2px) calc(var(--u) * 0.12) rgb(0 0 0 / 0.35);
  transition:
    transform 0.12s ease-out,
    box-shadow 0.12s ease-out,
    opacity 0.25s,
    filter 0.25s;

  &:hover:not(.is-dead) {
    transform: translateY(calc(var(--depth) * -0.4));
    box-shadow:
      0 calc(var(--depth) * 1.4) 0 var(--cap-side),
      0 calc(var(--depth) * 1.4 + 4px) calc(var(--u) * 0.2) rgb(0 0 0 / 0.35);
  }
  &:focus-visible {
    outline: 2px solid var(--p-primary-color);
    outline-offset: 2px;
  }
  &.is-dead {
    cursor: default;
    opacity: 0.55;
  }

  &.is-bound {
    --cap-top-bound: color-mix(in srgb, var(--cat) 30%, var(--cap-top));
    background:
      radial-gradient(120% 90% at 50% 0%, rgb(255 255 255 / 0.22), transparent 60%),
      var(--cap-top-bound);
    box-shadow:
      0 var(--depth) 0 color-mix(in srgb, var(--cat) 45%, var(--cap-side)),
      0 calc(var(--depth) + 2px) calc(var(--u) * 0.2)
        color-mix(in srgb, var(--cat) 35%, transparent);
  }

  &.is-mod.is-on {
    --cat: var(--p-primary-color);
    color: var(--p-primary-contrast-color);
    background: var(--p-primary-color);
    box-shadow:
      0 calc(var(--depth) * 0.35) 0 color-mix(in srgb, var(--p-primary-color) 60%, #000),
      0 0 calc(var(--u) * 0.35) color-mix(in srgb, var(--p-primary-color) 60%, transparent);
    transform: translateY(calc(var(--depth) * 0.65));
  }

  &.is-pressed,
  &:active:not(.is-dead) {
    transform: translateY(calc(var(--depth) * 0.85));
    box-shadow:
      0 calc(var(--depth) * 0.15) 0 var(--cap-side),
      0 1px 2px rgb(0 0 0 / 0.3);
    transition-duration: 0.04s;
  }

  &.is-selected {
    transform: translateY(calc(var(--depth) * -0.8));
    outline: 2px solid var(--p-primary-color);
    outline-offset: 2px;
    box-shadow:
      0 calc(var(--depth) * 1.8) 0 var(--cap-side),
      0 calc(var(--depth) * 1.8 + 6px) calc(var(--u) * 0.35)
        color-mix(in srgb, var(--p-primary-color) 45%, transparent);
    z-index: 1;
  }

  &.is-pulse::after {
    content: '';
    position: absolute;
    inset: -3px;
    border-radius: inherit;
    border: 2px solid var(--p-primary-color);
    animation: kb-ripple 0.6s ease-out forwards;
    pointer-events: none;
  }

  &.is-conflict {
    outline: 2px dashed #ef4444;
    outline-offset: 1px;
  }
}

.kb-searching .kb-cap {
  &.is-dim {
    opacity: 0.28;
    filter: saturate(0.3);
  }
  &.is-match {
    animation: kb-glow 1.4s ease-in-out infinite;
  }
}

.kb-face {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: space-between;
  padding: calc(var(--u) * 0.08) calc(var(--u) * 0.12);
  animation: kb-flip 0.38s cubic-bezier(0.3, 1.4, 0.5, 1) backwards;
  animation-delay: calc(var(--col) * 8ms);
  backface-visibility: hidden;
}
.kb-label {
  line-height: 1.1;
  font-weight: 600;
  white-space: nowrap;
}
.kb-icon {
  align-self: flex-end;
  font-size: calc(var(--u) * 0.3);
  line-height: 1;
  color: color-mix(in srgb, var(--cat) 75%, var(--cap-text));
  filter: drop-shadow(0 0 calc(var(--u) * 0.08) color-mix(in srgb, var(--cat) 70%, transparent));
}
.kb-badge {
  position: absolute;
  top: calc(var(--u) * -0.16);
  right: calc(var(--u) * -0.12);
  width: calc(var(--u) * 0.32);
  height: calc(var(--u) * 0.32);
  border-radius: 50%;
  background: #ef4444;
  color: #fff;
  font-size: calc(var(--u) * 0.22);
  font-weight: 700;
  line-height: calc(var(--u) * 0.32);
  text-align: center;
}

// Category colours, used for caps, legend and details
[data-cat='file'] {
  --cat: #3b82f6;
}
[data-cat='view'] {
  --cat: #a855f7;
}
[data-cat='editing'] {
  --cat: #22c55e;
}
[data-cat='timing'] {
  --cat: #f59e0b;
}
[data-cat='audio'] {
  --cat: #ec4899;
}

.kb-intro .kb-cap {
  animation: kb-drop 0.5s cubic-bezier(0.2, 1.3, 0.4, 1) backwards;
  animation-delay: calc(var(--i) * 9ms);
}

@keyframes kb-drop {
  from {
    opacity: 0;
    transform: translateY(calc(var(--u) * -0.7)) scale(1.08);
  }
}
@keyframes kb-flip {
  from {
    transform: rotateX(-90deg);
    opacity: 0;
  }
}
@keyframes kb-glow {
  50% {
    box-shadow:
      0 var(--depth) 0 var(--cap-side),
      0 0 calc(var(--u) * 0.45) color-mix(in srgb, var(--cat) 80%, transparent);
    transform: translateY(calc(var(--depth) * -0.3));
  }
}
@keyframes kb-ripple {
  to {
    inset: calc(var(--u) * -0.35);
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .kb-board {
    transition: none;
  }
  .kb-cap,
  .kb-face,
  .kb-intro .kb-cap,
  .kb-searching .kb-cap.is-match {
    animation: none !important;
    transition: none;
  }
}
</style>
