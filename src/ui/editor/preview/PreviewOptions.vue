<template>
  <div class="pv-options">
    <div class="pv-row pv-wide">
      <span>{{ tt.renderer() }}</span>
      <SelectButton
        v-model="pref.previewRenderer"
        :options="rendererOptions"
        option-label="label"
        option-value="value"
        :allow-empty="false"
        size="small"
      />
    </div>

    <template v-if="pref.previewRenderer === 'spicy'">
      <div class="pv-row pv-wide">
        <span>{{ tt.background() }}</span>
        <SelectButton
          v-model="pref.spicyBackground"
          :options="spicyBgOptions"
          option-label="label"
          option-value="value"
          :allow-empty="false"
          size="small"
        />
      </div>
      <label v-for="k in spicyToggles" :key="k" class="pv-row">
        <span>{{ pt.items[k]() }}</span>
        <ToggleSwitch v-model="pref[k]" />
      </label>
    </template>

    <template v-else>
      <div class="pv-row pv-wide">
        <span>{{ tt.position() }}</span>
        <SelectButton
          v-model="pref.amllAlignAnchor"
          :options="anchorOptions"
          option-label="label"
          option-value="value"
          :allow-empty="false"
          size="small"
        />
      </div>
      <div class="pv-row pv-wide">
        <span>{{ tt.height() }} · {{ Math.round(pref.amllAlignPosition * 100) }}%</span>
        <Slider v-model="alignPercent" :min="10" :max="90" class="pv-slider" />
      </div>
      <div class="pv-row pv-wide">
        <span>{{ tt.textSize() }} · {{ pref.amllFontScale }}%</span>
        <Slider v-model="pref.amllFontScale" :min="60" :max="160" :step="5" class="pv-slider" />
      </div>
      <div class="pv-row pv-wide">
        <span>{{ tt.weight() }}</span>
        <SelectButton
          v-model="pref.amllFontWeight"
          :options="weightOptions"
          option-label="label"
          option-value="value"
          :allow-empty="false"
          size="small"
        />
      </div>
      <div class="pv-row pv-wide">
        <span>{{ tt.glow() }} · {{ pref.amllWordFade.toFixed(2) }}</span>
        <Slider v-model="pref.amllWordFade" :min="0.05" :max="1.5" :step="0.05" class="pv-slider" />
      </div>
      <label v-for="k in amllToggles" :key="k" class="pv-row">
        <span>{{ tt[k]() }}</span>
        <ToggleSwitch v-model="pref[k]" />
      </label>
      <div class="pv-row pv-wide">
        <span>{{ tt.background() }}</span>
        <SelectButton
          v-model="pref.amllBackground"
          :options="amllBgOptions"
          option-label="label"
          option-value="value"
          :allow-empty="false"
          size="small"
        />
      </div>
      <template v-if="pref.amllBackground === 'mesh' || pref.amllBackground === 'pixi'">
        <div class="pv-row pv-wide">
          <span>{{ tt.flowSpeed() }} · {{ pref.amllBgFlowSpeed }}</span>
          <Slider
            v-model="pref.amllBgFlowSpeed"
            :min="0.5"
            :max="8"
            :step="0.5"
            class="pv-slider"
          />
        </div>
        <div class="pv-row pv-wide">
          <span>{{ tt.fps() }}</span>
          <SelectButton
            v-model="pref.amllBgFps"
            :options="[15, 30, 60]"
            :allow-empty="false"
            size="small"
          />
        </div>
        <div class="pv-row pv-wide">
          <span>{{ tt.cover() }}</span>
          <span class="pv-cover">
            <img v-if="amllCover" :src="amllCover" alt="" />
            <Button
              :label="amllCover ? tt.changeCover() : tt.chooseCover()"
              icon="mdi mdi-image-outline"
              size="small"
              severity="secondary"
              @click="pickCover"
            />
            <Button
              v-if="amllCover"
              icon="mdi mdi-close"
              size="small"
              text
              severity="secondary"
              :aria-label="tt.removeCover()"
              v-tooltip.top="tt.removeCover()"
              @click="amllCover = ''"
            />
          </span>
        </div>
      </template>
      <Button
        :label="tt.reset()"
        icon="mdi mdi-restore"
        size="small"
        text
        severity="secondary"
        class="pv-wide pv-reset"
        @click="resetAmll"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed } from 'vue'

import { getDefaultPref } from '@core/pref'

import { usePrefStore } from '@states/stores'

import { Button, SelectButton, Slider, ToggleSwitch } from 'primevue'

import { amllCover, setCoverFromFile } from './cover'

const tt = t.editor.preview.options
const pt = t.sidebar.preference
const pref = usePrefStore()

const rendererOptions = [
  { value: 'spicy', label: 'Spicy Lyrics' },
  { value: 'amll', label: 'Apple Music (AMLL)' },
]
const spicyBgOptions = [
  { value: 'animated', label: pt.items.spicyBackgroundAnimated() },
  { value: 'color', label: pt.items.spicyBackgroundColor() },
  { value: 'none', label: pt.items.spicyBackgroundNone() },
]
const spicyToggles = [
  'spicyShowTranslation',
  'spicyShowRomanization',
  'spicySimpleLyrics',
  'spicyForceLineSynced',
  'spicyJoinSplitWords',
  'spicyShowFps',
] as const
const anchorOptions = [
  { value: 'top', label: tt.top() },
  { value: 'center', label: tt.center() },
  { value: 'bottom', label: tt.bottom() },
]
const weightOptions = [
  { value: 400, label: tt.regular() },
  { value: 600, label: tt.semibold() },
  { value: 800, label: tt.bold() },
]
const amllToggles = [
  'amllShowTranslation',
  'amllShowRomanization',
  'amllSpring',
  'amllBlur',
  'amllScale',
  'amllHidePassed',
] as const
const amllBgOptions = [
  { value: 'mesh', label: tt.bgMesh() },
  { value: 'pixi', label: tt.bgPixi() },
  { value: 'color', label: tt.bgColor() },
  { value: 'none', label: tt.bgNone() },
]
const alignPercent = computed({
  get: () => Math.round(pref.amllAlignPosition * 100),
  set: (v: number) => (pref.amllAlignPosition = v / 100),
})

function pickCover() {
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' })
  input.onchange = () => input.files?.[0] && setCoverFromFile(input.files[0])
  input.click()
}
function resetAmll() {
  const d = getDefaultPref()
  for (const key of Object.keys(d) as (keyof typeof d)[])
    if (key.startsWith('amll')) (pref.$state as unknown as Record<string, unknown>)[key] = d[key]
}
</script>

<style lang="scss">
.pv-options {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
  gap: 0.45rem 1rem;
  font-size: 0.85rem;
}
.pv-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  min-height: 2rem;
  > span:first-child {
    color: var(--p-text-color);
  }
}
label.pv-row {
  cursor: pointer;
}
.pv-wide {
  grid-column: 1 / -1;
  // The choices fill the rest of the row, so every row ends at the same place
  > .p-selectbutton {
    display: flex;
    flex: 1 1 auto;
    max-width: 24rem;
    > .p-togglebutton {
      flex: 1 1 auto;
      justify-content: center;
      white-space: nowrap;
    }
  }
}
.pv-slider {
  flex: 1 1 auto;
  max-width: 24rem;
  margin-right: 0.4rem;
}
.pv-cover {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  img {
    width: 2rem;
    height: 2rem;
    border-radius: 4px;
    object-fit: cover;
  }
}
.pv-reset {
  justify-self: start;
}
</style>
