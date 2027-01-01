<template>
  <div class="ap">
    <!-- Header with a small picture of the app in the chosen theme and accent -->
    <section class="ap-hero">
      <div class="ap-hero-text">
        <div class="ap-hero-title">{{ ta.title() }}</div>
        <div class="ap-hero-desc">{{ ta.desc() }}</div>
      </div>
      <div class="ap-mini" :class="{ dark: isDark }" :style="{ '--mini-accent': accentNow }">
        <div class="ap-mini-bar">
          <span class="ap-mini-dot"></span>
          <span class="ap-mini-seg"><i class="on"></i><i></i><i></i></span>
          <span class="ap-mini-pill"></span>
        </div>
        <div class="ap-mini-body">
          <div class="ap-mini-side">
            <i class="on"></i>
            <i></i>
            <i></i>
          </div>
          <div class="ap-mini-lines">
            <div class="ap-mini-line">
              <i class="on"></i>
              <i class="on"></i>
              <i></i>
              <i class="w"></i>
            </div>
            <div class="ap-mini-line sel">
              <i class="hl"></i>
              <i></i>
              <i class="w"></i>
            </div>
            <div class="ap-mini-line">
              <i></i>
              <i class="w"></i>
              <i></i>
            </div>
            <div class="ap-mini-progress"><span></span></div>
          </div>
        </div>
      </div>
    </section>

    <section class="ap-section">
      <div class="ap-label">{{ ta.theme() }}</div>
      <div class="ap-themes" role="radiogroup" :aria-label="ta.theme()">
        <button
          v-for="m in themeModes"
          :key="m.value"
          type="button"
          role="radio"
          class="ap-theme"
          :class="{ selected: prefStore.themeMode === m.value }"
          :aria-checked="prefStore.themeMode === m.value"
          @click="prefStore.themeMode = m.value"
        >
          <span class="ap-theme-look" :class="`look-${m.value}`">
            <span class="half light"><i></i><i></i></span>
            <span class="half dark"><i></i><i></i></span>
          </span>
          <span class="ap-theme-name">
            <i :class="m.icon" aria-hidden="true" />
            {{ m.label }}
          </span>
        </button>
      </div>
    </section>

    <section class="ap-section">
      <div class="ap-label">{{ ta.style() }}</div>
      <div class="ap-themes ap-styles" role="radiogroup" :aria-label="ta.style()">
        <button
          v-for="st in themeStyles"
          :key="st.value"
          type="button"
          role="radio"
          class="ap-theme"
          :class="{ selected: prefStore.themeStyle === st.value }"
          :aria-checked="prefStore.themeStyle === st.value"
          @click="prefStore.themeStyle = st.value"
        >
          <span class="ap-style-look" :class="`style-${st.value}`">
            <span class="panel"><i></i><i></i></span>
            <span class="panel"><i></i><i></i></span>
          </span>
          <span class="ap-theme-name">
            <i :class="st.icon" aria-hidden="true" />
            {{ st.label }}
          </span>
          <span class="ap-style-desc">{{ st.desc }}</span>
        </button>
      </div>
    </section>

    <section class="ap-section">
      <div class="ap-label">{{ ta.accent() }}</div>
      <div class="ap-accents" role="radiogroup" :aria-label="ta.accent()">
        <button
          v-for="a in THEME_ACCENTS"
          :key="a"
          type="button"
          role="radio"
          class="ap-accent"
          :class="{ selected: prefStore.themeAccent === a }"
          :style="{ '--swatch': `var(--p-${a}-500)` }"
          :aria-checked="prefStore.themeAccent === a"
          :aria-label="THEME_ACCENT_LABELS[a]"
          :data-tip="THEME_ACCENT_LABELS[a]"
          @click="prefStore.themeAccent = a"
        >
          <i class="mdi mdi-check" aria-hidden="true" />
        </button>
        <label
          class="ap-accent custom"
          :class="{ selected: prefStore.themeAccent === 'custom' }"
          :style="{ '--swatch': customColor }"
          :data-tip="ta.custom()"
        >
          <input
            type="color"
            class="ap-color-input"
            :value="customColor"
            :aria-label="ta.custom()"
            @input="pickCustom(($event.target as HTMLInputElement).value)"
            @click="prefStore.themeAccent = 'custom'"
          />
          <span class="ap-hash" aria-hidden="true">#</span>
        </label>
        <InputText
          v-if="prefStore.themeAccent === 'custom'"
          v-model="hexDraft"
          class="ap-hex"
          size="small"
          maxlength="7"
          spellcheck="false"
          :invalid="!HEX_RE.test(hexDraft)"
          :aria-label="ta.customHex()"
          @change="commitHex"
          @keydown.enter="commitHex"
        />
      </div>
    </section>

    <section class="ap-section">
      <div class="ap-label">{{ ta.background() }}</div>
      <div class="ap-bg">
        <button
          type="button"
          class="ap-bg-pick"
          :class="{ has: backdropImage, dragging }"
          :style="backdropImage ? { backgroundImage: `url(${backdropImage})` } : undefined"
          @click="fileInput?.click()"
          @dragover.prevent="dragging = true"
          @dragleave="dragging = false"
          @drop.prevent="handleDrop"
        >
          <span v-if="!backdropImage" class="ap-bg-empty">
            <i class="mdi mdi-image-plus-outline" aria-hidden="true" />
            {{ ta.chooseImage() }}
          </span>
          <span v-else class="ap-bg-change">
            <i class="mdi mdi-image-edit-outline" aria-hidden="true" />
            {{ ta.changeImage() }}
          </span>
        </button>
        <input
          ref="fileInput"
          type="file"
          accept="image/*"
          hidden
          @change="handleFile(($event.target as HTMLInputElement).files?.[0])"
        />
        <div class="ap-bg-controls">
          <label class="ap-slider">
            <span class="ap-slider-label">
              {{ ta.strength() }}
              <b>{{ prefStore.appBackdropStrength }}%</b>
            </span>
            <Slider
              v-model="prefStore.appBackdropStrength"
              :min="5"
              :max="100"
              :disabled="!backdropImage"
            />
          </label>
          <label class="ap-slider">
            <span class="ap-slider-label">
              {{ ta.blur() }}
              <b>{{ prefStore.appBackdropBlurPct }}%</b>
            </span>
            <Slider
              v-model="prefStore.appBackdropBlurPct"
              :min="0"
              :max="100"
              :disabled="!backdropImage"
            />
          </label>
          <div class="ap-bg-actions">
            <span v-if="bgError" class="ap-bg-error">{{ bgError }}</span>
            <Button
              v-if="backdropImage"
              size="small"
              severity="danger"
              variant="text"
              icon="mdi mdi-trash-can-outline"
              :label="ta.removeImage()"
              @click="clearBackdrop"
            />
          </div>
        </div>
      </div>
    </section>

    <section class="ap-section">
      <div class="ap-label">{{ ta.palette() }}</div>
      <div class="ap-palettes" role="radiogroup" :aria-label="ta.palette()">
        <button
          v-for="p in palettes"
          :key="p.value"
          type="button"
          role="radio"
          class="ap-palette"
          :class="{ selected: prefStore.spectrogramColor === p.value }"
          :aria-checked="prefStore.spectrogramColor === p.value"
          @click="prefStore.spectrogramColor = p.value"
        >
          <span class="ap-palette-strip" :style="{ background: p.gradient }"></span>
          <span class="ap-palette-name">{{ p.label }}</span>
        </button>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed, ref, useTemplateRef, watch } from 'vue'

import { type SpectrogramColor, parseSpectrogramColor } from '@core/spectrogram/colors'
import {
  HEX_RE,
  THEME_ACCENTS,
  THEME_ACCENT_LABELS,
  accentCss,
  useEffectiveDark,
} from '@core/theme'
import { backdropImage, clearBackdrop, setBackdropFromFile } from '@core/theme/backdrop'

import { usePrefStore } from '@states/stores'

import { Button, InputText, Slider } from 'primevue'

const ta = t.sidebar.preference.appearance
const prefStore = usePrefStore()
const isDark = useEffectiveDark()

const themeModes = [
  { value: 'light' as const, label: ta.light(), icon: 'mdi mdi-white-balance-sunny' },
  { value: 'dark' as const, label: ta.dark(), icon: 'mdi mdi-weather-night' },
  { value: 'system' as const, label: ta.system(), icon: 'mdi mdi-monitor' },
]

const themeStyles = [
  {
    value: 'standard' as const,
    label: ta.styleStandard(),
    desc: ta.styleStandardDesc(),
    icon: 'mdi mdi-card-outline',
  },
  {
    value: 'glass' as const,
    label: ta.styleGlass(),
    desc: ta.styleGlassDesc(),
    icon: 'mdi mdi-water-outline',
  },
  {
    value: 'system24' as const,
    label: ta.styleSystem24(),
    desc: ta.styleSystem24Desc(),
    icon: 'mdi mdi-console-line',
  },
  {
    value: 'cyberpunk' as const,
    label: ta.styleCyberpunk(),
    desc: ta.styleCyberpunkDesc(),
    icon: 'mdi mdi-flash-outline',
  },
]

const accentNow = computed(() => accentCss(prefStore.themeAccent, prefStore.themeCustomAccent))

// Custom accent: the color picker and the hex box both set it
const customColor = computed(() =>
  HEX_RE.test(prefStore.themeCustomAccent) ? prefStore.themeCustomAccent : '#e0884a',
)
const hexDraft = ref(customColor.value)
watch(customColor, (c) => (hexDraft.value = c))
function pickCustom(hex: string) {
  prefStore.themeCustomAccent = hex
  prefStore.themeAccent = 'custom'
}
function commitHex() {
  let v = hexDraft.value.trim()
  if (!v.startsWith('#')) v = `#${v}`
  if (/^#[0-9a-f]{3}$/i.test(v)) v = `#${[...v.slice(1)].map((c) => c + c).join('')}`
  if (HEX_RE.test(v)) pickCustom(v.toLowerCase())
  else hexDraft.value = customColor.value
}

// Background image
const fileInput = useTemplateRef<HTMLInputElement>('fileInput')
const dragging = ref(false)
const bgError = ref('')
async function handleFile(file: File | undefined) {
  bgError.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) {
    bgError.value = ta.notAnImage()
    return
  }
  try {
    await setBackdropFromFile(file)
  } catch {
    bgError.value = ta.imageFailed()
  }
  if (fileInput.value) fileInput.value.value = ''
}
function handleDrop(e: DragEvent) {
  dragging.value = false
  handleFile(e.dataTransfer?.files?.[0])
}

// Spectrogram palettes, each drawn as a strip from its own color table
const paletteNames: [SpectrogramColor & string, string][] = [
  ['amber', 'Amber'],
  ['icyBlue', 'Icy Blue'],
  ['inferno', 'Inferno'],
  ['cubehelix', 'Cubehelix'],
  ['viridis', 'Viridis'],
  ['gray', 'Gray'],
]
const palettes = paletteNames.map(([value, label]) => {
  const lut = parseSpectrogramColor(value)
  const stops = Array.from({ length: 9 }, (_, k) => {
    const i = Math.round((k / 8) * 255) * 4
    return `rgb(${lut[i]},${lut[i + 1]},${lut[i + 2]}) ${(k / 8) * 100}%`
  })
  return { value, label, gradient: `linear-gradient(90deg, ${stops.join(', ')})` }
})
</script>

<style lang="scss">
.ap {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  animation: fade 0.2s;
}
.ap-label {
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--p-text-muted-color);
  margin: 0 0 0.45rem 0.1rem;
}

// ---- Header ----
.ap-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 1.1rem;
  border-radius: 12px;
  border: 1px solid var(--p-content-border-color);
  background:
    radial-gradient(
      120% 140% at 100% 0%,
      color-mix(in srgb, var(--p-primary-color) 22%, transparent),
      transparent 60%
    ),
    color-mix(in srgb, var(--p-text-color) 2.5%, transparent);
}
.ap-hero-title {
  font-size: 1.25rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}
.ap-hero-desc {
  margin-top: 0.25rem;
  font-size: 0.85rem;
  line-height: 1.4;
  color: var(--p-text-muted-color);
  max-width: 17rem;
}

// The little picture of the app
.ap-mini {
  --mini-bg: #faf9f6;
  --mini-card: #ffffff;
  --mini-line: #e6e3dc;
  --mini-ink: #c9c5bc;
  flex: none;
  width: 11.5rem;
  height: 7.4rem;
  border-radius: 9px;
  overflow: hidden;
  background: var(--mini-bg);
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--mini-ink), transparent 40%),
    0 10px 30px -12px #0007;
  display: flex;
  flex-direction: column;
  transition: background-color 0.25s;
  &.dark {
    --mini-bg: #0e1014;
    --mini-card: #171a20;
    --mini-line: #262a32;
    --mini-ink: #3a3f49;
  }
  i {
    display: block;
    border-radius: 3px;
    background: var(--mini-ink);
    transition: background-color 0.25s;
  }
  .on,
  .hl {
    background: var(--mini-accent);
  }
}
.ap-mini-bar {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  height: 1.15rem;
  padding: 0 0.45rem;
  border-bottom: 1px solid var(--mini-line);
}
.ap-mini-dot {
  width: 0.45rem;
  height: 0.45rem;
  border-radius: 50%;
  background: var(--mini-accent);
}
.ap-mini-seg {
  display: flex;
  gap: 2px;
  margin: 0 auto;
  padding: 2px;
  border-radius: 4px;
  background: var(--mini-card);
  i {
    width: 0.9rem;
    height: 0.4rem;
  }
}
.ap-mini-pill {
  width: 1.2rem;
  height: 0.4rem;
  border-radius: 99px;
  background: var(--mini-ink);
}
.ap-mini-body {
  flex: 1;
  display: flex;
  min-height: 0;
}
.ap-mini-side {
  width: 1.3rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
  padding-top: 0.35rem;
  border-right: 1px solid var(--mini-line);
  i {
    width: 0.55rem;
    height: 0.55rem;
  }
}
.ap-mini-lines {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.35rem 0.4rem;
}
.ap-mini-line {
  display: flex;
  gap: 0.2rem;
  padding: 0.22rem;
  border-radius: 4px;
  background: var(--mini-card);
  i {
    width: 0.9rem;
    height: 0.6rem;
    &.w {
      width: 1.4rem;
    }
  }
  &.sel {
    box-shadow: inset 0 0 0 1px var(--mini-accent);
  }
}
.ap-mini-progress {
  margin-top: auto;
  height: 0.22rem;
  border-radius: 99px;
  background: var(--mini-line);
  span {
    display: block;
    width: 62%;
    height: 100%;
    border-radius: inherit;
    background: var(--mini-accent);
  }
}

// ---- Theme cards ----
.ap-themes {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  // Four styles: two even rows, so none sits alone with a gap beside it
  &.ap-styles {
    grid-template-columns: repeat(2, 1fr);
  }
  gap: 0.5rem;
}
.ap-theme {
  all: unset;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  padding: 0.45rem;
  border-radius: 10px;
  border: 1px solid var(--p-content-border-color);
  cursor: pointer;
  transition:
    border-color 0.15s,
    box-shadow 0.15s,
    transform 0.15s;
  &:hover {
    border-color: color-mix(in srgb, var(--p-primary-color) 45%, var(--p-content-border-color));
    transform: translateY(-1px);
  }
  &.selected {
    border-color: var(--p-primary-color);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--p-primary-color) 22%, transparent);
  }
  &:focus-visible {
    outline: 2px solid var(--p-primary-color);
    outline-offset: 2px;
  }
}
.ap-theme-look {
  position: relative;
  display: flex;
  height: 3.2rem;
  border-radius: 7px;
  overflow: hidden;
  .half {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    padding: 0.45rem;
    i {
      display: block;
      height: 0.4rem;
      border-radius: 3px;
      &:first-child {
        width: 70%;
        background: var(--p-primary-color);
      }
      &:last-child {
        width: 90%;
      }
    }
    &.light {
      background: #f3f1ec;
      i:last-child {
        background: #d8d4cb;
      }
    }
    &.dark {
      background: #15181e;
      i:last-child {
        background: #343943;
      }
    }
  }
  &.look-light .dark,
  &.look-dark .light {
    display: none;
  }
  // System: light and dark split on a diagonal
  &.look-system .half {
    position: absolute;
    inset: 0;
  }
  &.look-system .dark {
    clip-path: polygon(62% 0, 100% 0, 100% 100%, 38% 100%);
    padding-left: 55%;
  }
}
.ap-theme-name {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.85rem;
  font-weight: 500;
  padding: 0 0.15rem;
  i {
    color: var(--p-text-muted-color);
  }
  .selected & i {
    color: var(--p-primary-color);
  }
}

// ---- Accent circles ----
.ap-accents {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
}
.ap-accent {
  all: unset;
  position: relative;
  display: grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  background: var(--swatch);
  cursor: pointer;
  box-shadow: inset 0 0 0 1px #0002;
  transition:
    transform 0.18s cubic-bezier(0.3, 1.6, 0.5, 1),
    box-shadow 0.15s;
  .mdi-check {
    color: #fff;
    font-size: 1.1rem;
    opacity: 0;
    transform: scale(0.4);
    transition:
      opacity 0.15s,
      transform 0.2s cubic-bezier(0.3, 1.6, 0.5, 1);
    text-shadow: 0 1px 2px #0005;
  }
  &:hover {
    transform: scale(1.1);
  }
  &.selected {
    box-shadow:
      0 0 0 2px var(--global-background),
      0 0 0 4px var(--swatch);
    .mdi-check {
      opacity: 1;
      transform: none;
    }
  }
  &:focus-visible,
  &:has(:focus-visible) {
    outline: 2px solid var(--p-primary-color);
    outline-offset: 4px;
  }
  &.custom {
    background:
      linear-gradient(var(--swatch), var(--swatch)) padding-box,
      conic-gradient(#f43f5e, #f59e0b, #10b981, #3b82f6, #8b5cf6, #f43f5e) border-box;
    border: 3px solid transparent;
    width: calc(2rem - 6px);
    height: calc(2rem - 6px);
  }
}
.ap-color-input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
  width: 100%;
  height: 100%;
}
.ap-hash {
  font-weight: 700;
  font-size: 0.85rem;
  color: #fff;
  text-shadow: 0 1px 2px #0006;
  pointer-events: none;
}
.ap-hex.ap-hex {
  width: 6.2rem;
  font-family: var(--font-monospace);
  text-transform: lowercase;
}

// ---- Background image ----
.ap-bg {
  display: flex;
  gap: 0.75rem;
  padding: 0.6rem;
  border-radius: 10px;
  border: 1px solid var(--p-content-border-color);
  background: color-mix(in srgb, var(--p-text-color) 2.5%, transparent);
}
.ap-bg-pick {
  all: unset;
  flex: none;
  position: relative;
  display: grid;
  place-items: center;
  width: 9.5rem;
  height: 6rem;
  border-radius: 8px;
  border: 1.5px dashed var(--p-content-border-color);
  background-size: cover;
  background-position: center;
  cursor: pointer;
  overflow: hidden;
  transition:
    border-color 0.15s,
    background-color 0.15s;
  &:hover,
  &.dragging {
    border-color: var(--p-primary-color);
    background-color: color-mix(in srgb, var(--p-primary-color) 8%, transparent);
  }
  &.has {
    border-style: solid;
  }
  &:focus-visible {
    outline: 2px solid var(--p-primary-color);
    outline-offset: 2px;
  }
}
.ap-bg-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  padding: 0 0.6rem;
  text-align: center;
  line-height: 1.3;
  font-size: 0.8rem;
  color: var(--p-text-muted-color);
  i {
    font-size: 1.5rem;
  }
}
.ap-bg-change {
  position: absolute;
  inset: auto 0 0;
  display: flex;
  justify-content: center;
  gap: 0.3rem;
  padding: 0.3rem;
  font-size: 0.75rem;
  color: #fff;
  background: linear-gradient(transparent, #000a);
  opacity: 0;
  transition: opacity 0.15s;
  .ap-bg-pick:hover & {
    opacity: 1;
  }
}
.ap-bg-controls {
  flex: 1;
  min-width: 0;
  // Room for the slider handles at either end
  padding: 0 0.55rem;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.7rem;
}
.ap-slider {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.ap-slider-label {
  display: flex;
  justify-content: space-between;
  font-size: 0.8rem;
  color: var(--p-text-muted-color);
  b {
    font-weight: 600;
    color: var(--p-text-color);
    font-variant-numeric: tabular-nums;
  }
}
.ap-bg-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
  min-height: 1.5rem;
}
.ap-bg-error {
  margin-right: auto;
  font-size: 0.8rem;
  color: var(--p-red-400);
}

// ---- Spectrogram palettes ----
.ap-palettes {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.5rem;
}
.ap-palette {
  all: unset;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 0.4rem;
  border-radius: 9px;
  border: 1px solid var(--p-content-border-color);
  cursor: pointer;
  transition:
    border-color 0.15s,
    box-shadow 0.15s,
    transform 0.15s;
  &:hover {
    border-color: color-mix(in srgb, var(--p-primary-color) 45%, var(--p-content-border-color));
    transform: translateY(-1px);
  }
  &.selected {
    border-color: var(--p-primary-color);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--p-primary-color) 22%, transparent);
  }
  &:focus-visible {
    outline: 2px solid var(--p-primary-color);
    outline-offset: 2px;
  }
}
.ap-palette-strip {
  height: 1.6rem;
  border-radius: 5px;
}
.ap-palette-name {
  font-size: 0.8rem;
  font-weight: 500;
  padding: 0 0.1rem;
}
.ap-style-desc {
  font-size: 0.72rem;
  line-height: 1.35;
  color: var(--p-text-muted-color);
  text-align: left;
}
// Little pictures of each style: flat cards, or glass over moving colour
.ap-style-look {
  position: relative;
  display: flex;
  gap: 6px;
  height: 64px;
  padding: 8px;
  border-radius: 8px;
  overflow: hidden;
  background: color-mix(in srgb, var(--p-text-color) 6%, transparent);
  .panel {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding: 7px;
    border-radius: 6px;
    border: 1px solid var(--p-content-border-color);
    background: var(--p-content-background);
    i {
      height: 5px;
      border-radius: 3px;
      background: color-mix(in srgb, var(--p-text-color) 22%, transparent);
      &:last-child {
        width: 60%;
      }
    }
  }
  &.style-glass {
    background:
      radial-gradient(circle at 25% 30%, var(--p-primary-400), transparent 55%),
      radial-gradient(
        circle at 80% 75%,
        color-mix(in srgb, var(--p-primary-600) 60%, #6b1b58),
        transparent 60%
      ),
      color-mix(in srgb, var(--p-primary-900) 60%, #111);
    .panel {
      background: linear-gradient(170deg, rgb(255 255 255 / 0.3), rgb(255 255 255 / 0.08));
      border-color: rgb(255 255 255 / 0.35);
      box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.6);
      backdrop-filter: blur(6px);
      i {
        background: rgb(255 255 255 / 0.55);
      }
    }
  }
  &.style-system24 {
    background: oklch(19% 0 0);
    border-radius: 0;
    gap: 8px;
    padding-top: 12px;
    font-family: 'DM Mono', monospace;
    .panel {
      position: relative;
      border-radius: 0;
      border: 2px solid oklch(54% 0 0 / 0.3);
      background: oklch(19% 0 0);
      i {
        border-radius: 0;
        background: oklch(60% 0 0 / 0.5);
      }
      &:first-child {
        border-color: var(--p-primary-color);
      }
      &::before {
        position: absolute;
        top: -7px;
        left: 5px;
        padding: 0 3px;
        font-size: 8px;
        line-height: 1;
        color: oklch(60% 0 0);
        background: oklch(19% 0 0);
        content: 'lyrics';
      }
      &:first-child::before {
        color: var(--p-primary-color);
      }
      &:last-child::before {
        content: 'player';
      }
    }
  }
  &.style-cyberpunk {
    border-radius: 0;
    background:
      repeating-linear-gradient(0deg, rgb(0 0 0 / 0.25) 0 1px, transparent 1px 3px),
      radial-gradient(ellipse at 0 0, rgb(255 60 60 / 0.3), transparent 70%), #07070b;
    .panel {
      position: relative;
      border-radius: 0;
      border: 1px solid rgb(255 88 81 / 0.5);
      background: rgb(14 8 11 / 0.9);
      clip-path: polygon(
        0 0,
        calc(100% - 8px) 0,
        100% 8px,
        100% 100%,
        8px 100%,
        0 calc(100% - 8px)
      );
      i {
        border-radius: 0;
        background: rgb(255 88 81 / 0.6);
        &:last-child {
          background: #5ef6ff;
        }
      }
      &::after {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        width: 16px;
        height: 2px;
        background: #fcee0a;
      }
    }
  }
}
</style>
