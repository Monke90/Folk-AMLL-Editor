<script setup lang="ts">
import { t } from '@i18n'
import { nextTick, ref, watch } from 'vue'

import { View } from '@core/types'

import { useRuntimeStore } from '@states/stores'

import TitlebarIcon, { type TitlebarIconName } from './TitlebarIcon.vue'
import { SelectButton } from 'primevue'

const tt = t.titlebar.view

const runtimeStore = useRuntimeStore()

// Middle view selector
const viewOptions: { name: string; value: View; icon: TitlebarIconName }[] = [
  { name: tt.content(), value: View.Content, icon: 'pencil' },
  { name: tt.timing(), value: View.Timing, icon: 'timer' },
  { name: tt.preview(), value: View.Preview, icon: 'eye' },
]

const stateToView = () => viewOptions.find((v) => v.value === runtimeStore.currentView)!
const viewHandler = ref<(typeof viewOptions)[number] | null>(stateToView())
watch(viewHandler, (value) => {
  if (!value) nextTick(() => (viewHandler.value = stateToView()))
  else runtimeStore.currentView = value.value
})
watch(
  () => runtimeStore.currentView,
  () => (viewHandler.value = stateToView()),
)
</script>

<template>
  <SelectButton
    v-model="viewHandler"
    :options="viewOptions"
    optionLabel="name"
    optionDisabled="disabled"
    class="view-switcher"
  >
    <template #option="{ option }">
      <TitlebarIcon :name="option.icon" class="view-switcher-icon" />
      <span>{{ option.name }}</span>
    </template>
  </SelectButton>
</template>

<style lang="scss">
// The chosen view gets a soft accent tint and outline instead of a solid fill, matching the
// rest of the title bar. All colors come from the theme.
// Each view is only as wide as its icon and label, as in the concept.
.view-switcher.view-switcher.p-selectbutton {
  display: inline-flex;
  box-sizing: border-box;
  height: var(--tb-h, 2.5rem);
  padding: var(--tb-inset, 3px);
  gap: 0;
  border-radius: 11px;
  background: var(--p-content-background);
  border: 1px solid var(--p-content-border-color);
  --p-togglebutton-padding: 0;
  --p-togglebutton-content-padding: 0 1rem;
  --p-togglebutton-border-radius: 8px;
  --p-togglebutton-checked-background: color-mix(
    in srgb,
    var(--p-primary-color) 14%,
    var(--p-content-background)
  );
  --p-togglebutton-checked-border-color: transparent;
  --p-togglebutton-checked-color: var(--p-text-color);
  .p-togglebutton {
    position: relative;
    height: 100%;
    // PrimeVue squares the inner corners of joined buttons; each view is its own rounded tab
    border-radius: 8px;
    font-size: 0.92rem;
    &.p-togglebutton-checked {
      box-shadow: inset 0 0 0 1px
        color-mix(in srgb, var(--p-primary-color) 45%, var(--p-content-border-color));
      .view-switcher-icon {
        color: var(--p-primary-color);
      }
    }
    // Thin dividers between the views that are not chosen
    &:not(.p-togglebutton-checked) + .p-togglebutton:not(.p-togglebutton-checked)::after {
      content: '';
      position: absolute;
      left: 0;
      top: 0.45rem;
      bottom: 0.45rem;
      width: 1px;
      background: color-mix(in srgb, var(--p-text-color) 14%, transparent);
    }
  }
  .p-togglebutton-content {
    gap: 0.45rem;
    height: 100%;
  }
  .view-switcher-icon {
    width: 1.1rem;
    height: 1.1rem;
  }
}
</style>
