<template>
  <Dialog v-model:visible="visible" :header="tt.header()" class="guide-dialog" modal>
    <div class="guide-steps">
      <button
        v-for="(s, i) in steps"
        :key="i"
        class="guide-step-dot"
        :class="{ active: i === index, done: i < index }"
        :aria-label="s.title"
        @click="index = i"
      ></button>
    </div>
    <Transition :name="direction" mode="out-in">
      <div :key="index" class="guide-card">
        <div class="guide-icon"><i :class="step.icon"></i></div>
        <div class="guide-count">{{ tt.stepOf(index + 1, steps.length) }}</div>
        <h3 class="guide-title">{{ step.title }}</h3>
        <p class="guide-text">{{ step.text }}</p>
        <div v-if="step.keys?.length" class="guide-keys">
          <span v-for="k in step.keys.filter((k) => k.key)" :key="k.label" class="guide-key">
            <kbd>{{ k.key }}</kbd> {{ k.label }}
          </span>
        </div>
        <Button
          v-if="step.action"
          class="guide-action"
          size="small"
          severity="secondary"
          :label="step.action.label"
          @click="step.action.run"
        />
      </div>
    </Transition>
    <template #footer>
      <Button
        :label="tt.back()"
        severity="secondary"
        text
        :disabled="index === 0"
        @click="go(-1)"
      />
      <Button v-if="index < steps.length - 1" :label="tt.next()" @click="go(1)" />
      <Button v-else :label="tt.done()" @click="visible = false" />
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed, ref, watch } from 'vue'

import { getHotkeyStr } from '@core/hotkey'
import { View } from '@core/types'

import { useRuntimeStore } from '@states/stores'

import { SidebarKey } from '@ui/sidebar'

import { Button, Dialog } from 'primevue'

const tt = t.startGuide
const [visible] = defineModel<boolean>({ required: true })
const runtimeStore = useRuntimeStore()

interface Step {
  icon: string
  title: string
  text: string
  keys?: { key: string | undefined; label: string }[]
  action?: { label: string; run: () => void }
}
const closeAnd = (fn: () => void) => () => {
  visible.value = false
  fn()
}
const steps = computed<Step[]>(() => [
  {
    icon: 'mdi mdi-folder-music-outline',
    title: tt.steps.load.title(),
    text: tt.steps.load.text(),
    action: {
      label: tt.steps.load.action(),
      run: closeAnd(() => runtimeStore.openSidebar(SidebarKey.ImportLyrics)),
    },
  },
  {
    icon: 'mdi mdi-format-letter-spacing',
    title: tt.steps.split.title(),
    text: tt.steps.split.text(),
    action: {
      label: tt.steps.split.action(),
      run: closeAnd(() => runtimeStore.openSidebar(SidebarKey.SplitText)),
    },
  },
  {
    icon: 'mdi mdi-timer-music-outline',
    title: tt.steps.sync.title(),
    text: tt.steps.sync.text(),
    keys: [
      { key: getHotkeyStr('playPauseAudio'), label: tt.steps.sync.play() },
      { key: getHotkeyStr('markBegin'), label: tt.steps.sync.begin() },
      { key: getHotkeyStr('markEndBegin'), label: tt.steps.sync.next() },
      { key: getHotkeyStr('markEnd'), label: tt.steps.sync.end() },
    ],
    action: {
      label: tt.steps.sync.action(),
      run: closeAnd(() => (runtimeStore.currentView = View.Timing)),
    },
  },
  {
    icon: 'mdi mdi-clipboard-check-outline',
    title: tt.steps.check.title(),
    text: tt.steps.check.text(),
    action: {
      label: tt.steps.check.action(),
      run: closeAnd(() => (runtimeStore.dialogShown.lint = true)),
    },
  },
  {
    icon: 'mdi mdi-eye-outline',
    title: tt.steps.preview.title(),
    text: tt.steps.preview.text(),
    action: {
      label: tt.steps.preview.action(),
      run: closeAnd(() => (runtimeStore.currentView = View.Preview)),
    },
  },
  {
    icon: 'mdi mdi-content-save-outline',
    title: tt.steps.save.title(),
    text: tt.steps.save.text(),
  },
])
const index = ref(0)
const direction = ref<'guide-next' | 'guide-prev'>('guide-next')
const step = computed(() => steps.value[index.value]!)
function go(delta: number) {
  direction.value = delta > 0 ? 'guide-next' : 'guide-prev'
  index.value = Math.min(steps.value.length - 1, Math.max(0, index.value + delta))
}
watch(visible, (v) => v && (index.value = 0))
</script>

<style lang="scss">
.guide-dialog {
  width: 30rem;
  max-width: 95vw;
}
.guide-steps {
  display: flex;
  justify-content: center;
  gap: 0.4rem;
  margin-bottom: 1rem;
}
.guide-step-dot {
  all: unset;
  width: 1.6rem;
  height: 0.3rem;
  border-radius: 999px;
  background: var(--p-content-border-color);
  cursor: pointer;
  transition: background 0.2s;
  &.done {
    background: color-mix(in srgb, var(--p-primary-color) 45%, transparent);
  }
  &.active {
    background: var(--p-primary-color);
  }
  &:focus-visible {
    outline: 2px solid var(--p-primary-color);
    outline-offset: 2px;
  }
}
.guide-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  min-height: 15rem;
}
.guide-icon {
  display: grid;
  place-items: center;
  width: 3.5rem;
  height: 3.5rem;
  border-radius: 14px;
  font-size: 1.8rem;
  color: var(--p-primary-color);
  background: color-mix(in srgb, var(--p-primary-color) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--p-primary-color) 30%, transparent);
}
.guide-count {
  margin-top: 0.8rem;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--p-text-muted-color);
}
.guide-title {
  margin: 0.3rem 0 0.4rem;
  font-size: 1.2rem;
}
.guide-text {
  margin: 0;
  line-height: 1.5;
  color: var(--p-text-muted-color);
}
.guide-keys {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.4rem 0.9rem;
  margin-top: 0.9rem;
  font-size: 0.88rem;
  kbd {
    display: inline-block;
    min-width: 1.4rem;
    padding: 0.1rem 0.4rem;
    border-radius: 5px;
    border: 1px solid var(--p-content-border-color);
    border-bottom-width: 2px;
    font-family: var(--font-monospace);
    font-size: 0.8rem;
  }
}
.guide-action {
  margin-top: 1rem;
}
.guide-next-enter-active,
.guide-next-leave-active,
.guide-prev-enter-active,
.guide-prev-leave-active {
  transition:
    opacity 0.15s,
    transform 0.15s;
}
.guide-next-enter-from,
.guide-prev-leave-to {
  opacity: 0;
  transform: translateX(12px);
}
.guide-next-leave-to,
.guide-prev-enter-from {
  opacity: 0;
  transform: translateX(-12px);
}
</style>
