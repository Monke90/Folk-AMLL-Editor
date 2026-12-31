<template>
  <Dialog
    v-model:visible="visible"
    :header="tk.title()"
    class="key-binding-dialog"
    disable-global-hotkeys
    modal
  >
    <div class="kb-toolbar">
      <SelectButton
        v-model="view"
        :options="viewOptions"
        option-label="label"
        option-value="value"
        :allow-empty="false"
        size="small"
      />
      <IconField class="kb-search">
        <InputIcon class="mdi mdi-magnify" />
        <InputText
          v-model="query"
          size="small"
          :placeholder="tk.search()"
          :aria-label="tk.search()"
          fluid
        />
      </IconField>
      <div v-if="view === 'keyboard'" class="kb-layers" role="group" :aria-label="tk.layer()">
        <ToggleButton
          v-for="mod in MODS"
          :key="mod"
          :model-value="layer[mod]"
          :on-label="modName(mod)"
          :off-label="modName(mod)"
          size="small"
          @update:model-value="(v: boolean) => (layer[mod] = v)"
        />
      </div>
      <Select
        v-if="view === 'keyboard'"
        v-model="layoutChoice"
        :options="layoutOptions"
        option-label="label"
        option-value="value"
        size="small"
        :aria-label="tk.layout()"
      />
      <Button
        :label="confirmingReset ? tk.resetConfirm() : tk.resetAll()"
        icon="mdi mdi-restore"
        size="small"
        :severity="confirmingReset ? 'danger' : 'secondary'"
        text
        class="kb-reset"
        @click="resetAll"
      />
    </div>
    <p v-if="matches" class="kb-results" role="status">
      {{ matches.size ? tk.results({ count: matches.size }) : tk.noResults() }}
    </p>

    <div v-if="view === 'keyboard'" class="kb-main" :class="{ 'has-details': !!selected }">
      <div class="kb-left">
        <Keyboard3D
          :label="tk.title()"
          :layer="layer"
          :layout="layoutName"
          :detected-map="layoutChoice === 'auto' ? detected?.map : undefined"
          :mac="prefStore.macStyleShortcuts"
          :index="index"
          :selected="selected"
          :matches="matches"
          :pressed="pressed"
          :pulse="pulse"
          :name-of="nameOf"
          :free-text="tk.free()"
          @select="(code) => (selected = selected === code ? undefined : code)"
          @toggle-modifier="(mod) => (layer[mod] = !layer[mod])"
          @hover="(code) => (hovered = code)"
        />
        <div class="kb-readout" aria-live="polite">
          <Transition name="kb-fade" mode="out-in">
            <span :key="readout.key" class="kb-readout-text">
              <template v-if="readout.parts">
                <kbd v-for="part in readout.parts" :key="part">{{ part }}</kbd>
                <span class="kb-readout-arrow" aria-hidden="true">→</span>
              </template>
              <span :data-cat="readout.cat" class="kb-readout-name">{{ readout.text }}</span>
            </span>
          </Transition>
        </div>
        <div class="kb-legend">
          <span
            v-for="group in SHORTCUT_GROUPS"
            :key="group.title"
            class="kb-legend-item"
            :data-cat="group.title"
          >
            <i :class="CATEGORY_ICONS[group.title]" aria-hidden="true" />
            {{ t.hotkey.groupTitles[group.title]() }}
          </span>
          <span class="kb-legend-hint">{{ tk.hint() }}</span>
        </div>
      </div>
      <Transition name="kb-slide">
        <KeyDetails
          v-if="selected"
          :key="selected"
          :code="selected"
          :layer="layer"
          :layout="layoutName"
          :detected-map="layoutChoice === 'auto' ? detected?.map : undefined"
          :mac="prefStore.macStyleShortcuts"
          :index="index"
          @close="selected = undefined"
        />
      </Transition>
    </div>

    <div v-else class="kb-list">
      <section
        v-for="group in listGroups"
        :key="group.title"
        class="kb-list-group"
        :data-cat="group.title"
      >
        <h3>
          <i :class="CATEGORY_ICONS[group.title]" aria-hidden="true" />
          {{ t.hotkey.groupTitles[group.title]() }}
        </h3>
        <div class="kb-list-grid">
          <template v-for="command in group.commands" :key="command">
            <label :for="`hk-${command}`" :class="{ conflict: conflicted.has(command) }">
              {{ t.hotkey.commands[command]() }}
              <i
                v-if="conflicted.has(command)"
                class="mdi mdi-alert-outline"
                v-tooltip="tk.conflictShort()"
              />
            </label>
            <HotKeyGroupInput
              :id="`hk-${command}`"
              v-model="prefStore.hotkeyMap[command]"
              :placeholder="t.hotkey.notBinded()"
              @click="(e: MouseEvent) => openListEditor(e, command)"
            />
          </template>
        </div>
      </section>
      <p v-if="!listGroups.length" class="kb-empty">{{ tk.noResults() }}</p>
      <Popover ref="listEditor">
        <HotKeyPopup v-if="listEditing" :command="listEditing" />
      </Popover>
    </div>
  </Dialog>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { useLocalStorage } from '@vueuse/core'
import { computed, nextTick, reactive, ref, useTemplateRef, watch } from 'vue'

import { getDefaultHotkeyMap } from '@core/hotkey'
import {
  CATEGORY_ICONS,
  SHORTCUT_GROUPS,
  categoryOf,
  comboId,
  indexBindings,
  searchShortcuts,
} from '@core/hotkey/categories'
import {
  type LayoutChoice,
  type LayoutName,
  MODIFIER_OF,
  type Modifier,
  UNBINDABLE,
  detectKeyboardLayout,
  keyLabel,
} from '@core/hotkey/keyboardLayout'
import type { HotKey } from '@core/hotkey/types'

import { usePrefStore } from '@states/stores'

import type { Equal, Expect } from '@utils/types'

import HotKeyGroupInput from '@ui/components/HotKeyGroupInput.vue'
import HotKeyPopup from '@ui/components/HotKeyPopup.vue'
import KeyDetails from '@ui/components/keyboard/KeyDetails.vue'
import Keyboard3D from '@ui/components/keyboard/Keyboard3D.vue'
import {
  Button,
  Dialog,
  IconField,
  InputIcon,
  InputText,
  Popover,
  Select,
  SelectButton,
  ToggleButton,
} from 'primevue'

type _Check = Expect<
  Equal<
    (typeof SHORTCUT_GROUPS)[number]['commands'][number] | HotKey.ReservedCommand,
    HotKey.Command
  >
>

const tk = t.hotkey.keyboard
const prefStore = usePrefStore()
const [visible] = defineModel<boolean>({ required: true })

const view = useLocalStorage<'keyboard' | 'list'>('folk-shortcuts-view', 'keyboard')
const viewOptions = [
  { label: tk.viewKeyboard(), value: 'keyboard' },
  { label: tk.viewList(), value: 'list' },
]
const query = ref('')
const MODS: Modifier[] = ['ctrl', 'alt', 'shift']
const layer = reactive<Record<Modifier, boolean>>({ ctrl: false, alt: false, shift: false })
const modName = (mod: Modifier) =>
  prefStore.macStyleShortcuts
    ? { ctrl: '⌘', alt: '⌥', shift: '⇧' }[mod]
    : { ctrl: 'Ctrl', alt: 'Alt', shift: 'Shift' }[mod]

// Layout: the system's when the browser can tell, otherwise the one picked here
const layoutChoice = useLocalStorage<LayoutChoice>('folk-shortcuts-layout', 'auto')
const detected = ref<Awaited<ReturnType<typeof detectKeyboardLayout>>>()
detectKeyboardLayout().then((d) => (detected.value = d))
const layoutName = computed<LayoutName>(() =>
  layoutChoice.value === 'auto' ? (detected.value?.name ?? 'qwerty') : layoutChoice.value,
)
const LAYOUT_NAMES: Record<LayoutName, string> = {
  qwerty: 'QWERTY',
  azerty: 'AZERTY',
  qwertz: 'QWERTZ',
}
const layoutOptions = computed(() => [
  {
    label: detected.value
      ? tk.layoutAutoDetected({ layout: LAYOUT_NAMES[detected.value.name] })
      : tk.layoutAuto(),
    value: 'auto',
  },
  ...(['qwerty', 'azerty', 'qwertz'] as const).map((v) => ({ label: LAYOUT_NAMES[v], value: v })),
])

const nameOf = (command: HotKey.Command) => t.hotkey.commands[command]()
const index = computed(() => indexBindings(prefStore.hotkeyMap))
const matches = computed(() =>
  query.value.trim()
    ? searchShortcuts(prefStore.hotkeyMap, query.value, nameOf, prefStore.macStyleShortcuts)
    : undefined,
)
const conflicted = computed(() => {
  const out = new Set<HotKey.Command>()
  for (const commands of index.value.values())
    if (commands.length > 1) commands.forEach((c) => out.add(c))
  return out
})

const selected = ref<string>()
const hovered = ref<string>()

// What the bar under the keyboard says: the hovered key, else the selected one, else a tip
const readout = computed(() => {
  const code = hovered.value ?? selected.value
  if (!code) return { key: 'tip', text: tk.pickKey() }
  const mod = MODIFIER_OF[code]
  if (mod) return { key: `mod-${mod}`, text: tk.modifierTip({ key: modName(mod) }) }
  if (UNBINDABLE.has(code)) return { key: 'dead', text: tk.unbindable() }
  const key = { code, ...layer }
  const parts: string[] = []
  if (layer.ctrl) parts.push(modName('ctrl'))
  if (layer.alt) parts.push(modName('alt'))
  if (layer.shift) parts.push(modName('shift'))
  parts.push(
    keyLabel(
      code,
      layoutName.value,
      prefStore.macStyleShortcuts,
      layoutChoice.value === 'auto' ? detected.value?.map : undefined,
    ) || t.hotkey.keyNames.space(),
  )
  const commands = index.value.get(comboId(key)) ?? []
  return {
    key: comboId(key),
    parts,
    text: commands.length ? commands.map(nameOf).join(' · ') : tk.free(),
    cat: commands[0] ? categoryOf(commands[0]) : undefined,
  }
})

// Physical keys: caps press down as you type, and typing a shortcut finds it
const pressed = reactive(new Set<string>())
const pulse = ref<string>()
let pulseTimer: ReturnType<typeof setTimeout> | undefined
const MODIFIER_KEYS = new Set(['Control', 'Shift', 'Alt', 'Meta'])
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  !!target.closest('input, textarea, select, [contenteditable], .p-popover, .p-select-overlay')

function onKeyDown(e: KeyboardEvent) {
  pressed.add(e.code)
  if (isTyping(e.target) || view.value !== 'keyboard') return
  if (e.code === 'Escape' || e.code === 'Tab') return
  const mods = { ctrl: e.ctrlKey || e.metaKey, alt: e.altKey, shift: e.shiftKey }
  Object.assign(layer, mods)
  if (MODIFIER_KEYS.has(e.key)) return
  e.preventDefault()
  selected.value = e.code
  pulse.value = undefined
  clearTimeout(pulseTimer)
  requestAnimationFrame(() => {
    pulse.value = e.code
    pulseTimer = setTimeout(() => (pulse.value = undefined), 650)
  })
}
function onKeyUp(e: KeyboardEvent) {
  pressed.delete(e.code)
  if (isTyping(e.target) || view.value !== 'keyboard') return
  if (MODIFIER_KEYS.has(e.key))
    Object.assign(layer, { ctrl: e.ctrlKey || e.metaKey, alt: e.altKey, shift: e.shiftKey })
}
const clearPressed = () => pressed.clear()

watch(
  visible,
  (open) => {
    if (open) {
      window.addEventListener('keydown', onKeyDown, true)
      window.addEventListener('keyup', onKeyUp, true)
      window.addEventListener('blur', clearPressed)
    } else {
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('keyup', onKeyUp, true)
      window.removeEventListener('blur', clearPressed)
      pressed.clear()
      query.value = ''
      selected.value = undefined
      Object.assign(layer, { ctrl: false, alt: false, shift: false })
    }
  },
  { immediate: true },
)

// Reset needs a second click
const confirmingReset = ref(false)
let resetTimer: ReturnType<typeof setTimeout> | undefined
function resetAll() {
  if (!confirmingReset.value) {
    confirmingReset.value = true
    resetTimer = setTimeout(() => (confirmingReset.value = false), 3000)
    return
  }
  clearTimeout(resetTimer)
  confirmingReset.value = false
  prefStore.hotkeyMap = getDefaultHotkeyMap()
}

// List view
const listGroups = computed(() =>
  SHORTCUT_GROUPS.map((g) => ({
    title: g.title,
    commands: g.commands.filter((c) => !matches.value || matches.value.has(c)),
  })).filter((g) => g.commands.length),
)
const listEditor = useTemplateRef('listEditor')
const listEditing = ref<HotKey.Command | null>(null)
function openListEditor(e: MouseEvent, command: HotKey.Command) {
  const target = e.currentTarget as HTMLElement
  if (listEditing.value !== command) listEditor.value?.hide()
  listEditing.value = command
  nextTick(() => listEditor.value?.show(e, target))
}
</script>

<style lang="scss">
.key-binding-dialog {
  width: min(1240px, 96vw);

  .kb-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
  }
  .kb-search {
    flex: 1 1 14rem;
    max-width: 22rem;
  }
  .kb-layers {
    display: flex;
    gap: 0.25rem;
  }
  .kb-reset {
    margin-left: auto;
  }
  .kb-results {
    margin: 0.4rem 0 0;
    font-size: 0.8rem;
    color: var(--p-text-muted-color);
  }

  .kb-main {
    display: grid;
    grid-template-columns: 1fr;
    gap: 1rem;
    align-items: start;
    margin-top: 0.4rem;
    &.has-details {
      grid-template-columns: minmax(0, 1fr) 19rem;
      @media (max-width: 1000px) {
        grid-template-columns: 1fr;
      }
    }
  }
  .kb-left {
    min-width: 0;
  }

  .kb-readout {
    display: flex;
    justify-content: center;
    min-height: 2.2rem;
    margin-top: -0.4rem;
  }
  .kb-readout-text {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.3rem 0.8rem;
    border-radius: 999px;
    background: var(--p-content-hover-background);
    font-size: 0.9rem;
    kbd {
      font: inherit;
      font-size: 0.78rem;
      font-weight: 600;
      padding: 0.05rem 0.4rem;
      border-radius: 5px;
      background: var(--p-content-background);
      border: 1px solid var(--p-content-border-color);
      border-bottom-width: 3px;
    }
  }
  .kb-readout-arrow {
    opacity: 0.5;
  }
  .kb-readout-name[data-cat] {
    color: color-mix(in srgb, var(--cat) 70%, var(--p-text-color));
    font-weight: 600;
  }

  .kb-legend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem 1rem;
    margin-top: 0.6rem;
    font-size: 0.82rem;
  }
  .kb-legend-item i {
    color: var(--cat);
    margin-right: 0.15rem;
  }
  .kb-legend-hint {
    flex-basis: 100%;
    color: var(--p-text-muted-color);
  }

  .kb-list {
    margin-top: 0.6rem;
    max-height: 70vh;
    overflow: auto;
  }
  .kb-list-group + .kb-list-group {
    margin-top: 1rem;
  }
  .kb-list-group h3 {
    margin: 0 0 0.5rem;
    font-size: 0.9rem;
    i {
      color: var(--cat);
    }
  }
  .kb-list-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr) minmax(8rem, 10rem));
    gap: 0.5rem 0.8rem;
    align-items: center;
    label {
      justify-self: end;
      text-align: right;
      &.conflict {
        color: #ef4444;
      }
    }
  }
  .kb-empty {
    color: var(--p-text-muted-color);
  }
}

.kb-fade-enter-active,
.kb-fade-leave-active {
  transition:
    opacity 0.12s,
    transform 0.12s;
}
.kb-fade-enter-from {
  opacity: 0;
  transform: translateY(4px);
}
.kb-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
.kb-slide-enter-active,
.kb-slide-leave-active {
  transition:
    opacity 0.2s,
    transform 0.2s;
}
.kb-slide-enter-from,
.kb-slide-leave-to {
  opacity: 0;
  transform: translateX(12px);
}
</style>
