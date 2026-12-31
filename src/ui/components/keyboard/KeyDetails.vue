<template>
  <section class="kb-details" :aria-label="tk.details({ key: keyName })">
    <header class="kb-details-head">
      <span class="kb-details-cap">{{ keyName }}</span>
      <span class="kb-details-title">{{ tk.details({ key: keyName }) }}</span>
      <Button
        icon="mdi mdi-close"
        size="small"
        text
        rounded
        severity="secondary"
        :aria-label="tk.close()"
        @click="emit('close')"
      />
    </header>

    <TransitionGroup name="kb-row" tag="ul" class="kb-details-list">
      <li
        v-for="row in rows"
        :key="row.id"
        class="kb-details-row"
        :class="{ current: row.current, conflict: row.commands.length > 1 }"
      >
        <div class="kb-combo">
          <kbd v-for="part in row.parts" :key="part">{{ part }}</kbd>
        </div>
        <div v-if="row.commands.length" class="kb-commands">
          <div
            v-for="command in row.commands"
            :key="command"
            class="kb-command"
            :data-cat="categoryOf(command)"
          >
            <i
              :class="CATEGORY_ICONS[categoryOf(command)]"
              class="kb-command-icon"
              aria-hidden="true"
            />
            <span class="kb-command-name">{{ t.hotkey.commands[command]() }}</span>
            <span v-if="isBuiltIn(command)" class="kb-tag">
              <i class="mdi mdi-lock-outline" aria-hidden="true" /> {{ tk.builtIn() }}
            </span>
            <template v-else>
              <Button
                icon="mdi mdi-keyboard-settings-outline"
                size="small"
                text
                severity="secondary"
                :aria-label="tk.editKeys({ command: t.hotkey.commands[command]() })"
                v-tooltip.top="tk.editKeysShort()"
                @click="(e: MouseEvent) => openEditor(e, command)"
              />
              <Button
                icon="mdi mdi-close"
                size="small"
                text
                severity="danger"
                :aria-label="tk.remove({ command: t.hotkey.commands[command]() })"
                v-tooltip.top="tk.removeShort()"
                @click="remove(command, row.key)"
              />
            </template>
          </div>
          <p v-if="row.commands.length > 1" class="kb-conflict">
            <i class="mdi mdi-alert-outline" aria-hidden="true" />
            {{ tk.conflict({ command: t.hotkey.commands[row.commands[0]!]() }) }}
          </p>
        </div>
        <div v-else class="kb-commands">
          <Select
            :options="assignOptions"
            option-group-label="label"
            option-group-children="items"
            option-label="label"
            option-value="value"
            filter
            size="small"
            :placeholder="tk.assign()"
            :aria-label="tk.assignFor({ keys: row.parts.join(' + ') })"
            class="kb-assign"
            @update:model-value="(cmd: HK.Command) => assign(cmd, row.key)"
          />
        </div>
      </li>
    </TransitionGroup>

    <Popover ref="editor">
      <HotKeyPopup v-if="editing" :command="editing" />
    </Popover>
  </section>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed, nextTick, ref, useTemplateRef } from 'vue'

import {
  CATEGORY_ICONS,
  SHORTCUT_GROUPS,
  categoryOf,
  comboId,
  isBuiltIn,
} from '@core/hotkey/categories'
import { type LayoutName, type Modifier, keyLabel } from '@core/hotkey/keyboardLayout'
import type { HotKey as HK } from '@core/hotkey/types'

import { usePrefStore } from '@states/stores'

import HotKeyPopup from '@ui/components/HotKeyPopup.vue'
import { Button, Popover, Select } from 'primevue'

const props = defineProps<{
  code: string
  layer: Record<Modifier, boolean>
  layout: LayoutName
  detectedMap?: Map<string, string>
  mac: boolean
  index: Map<string, HK.Command[]>
}>()
const emit = defineEmits<{ close: [] }>()

const tk = t.hotkey.keyboard
const prefStore = usePrefStore()

const keyName = computed(
  () =>
    keyLabel(props.code, props.layout, props.mac, props.detectedMap) || t.hotkey.keyNames.space(),
)

const LAYERS: Record<Modifier, boolean>[] = []
for (const ctrl of [false, true])
  for (const alt of [false, true])
    for (const shift of [false, true]) LAYERS.push({ ctrl, alt, shift })

function partsOf(key: HK.Key) {
  const parts: string[] = []
  if (key.ctrl) parts.push(props.mac ? '⌘' : 'Ctrl')
  if (key.alt) parts.push(props.mac ? '⌥' : 'Alt')
  if (key.shift) parts.push(props.mac ? '⇧' : 'Shift')
  parts.push(keyName.value)
  return parts
}

// The combo in the current layer first, then every other combo on this key that does something
const rows = computed(() => {
  const current: HK.Key = { code: props.code, ...props.layer }
  const list = [current, ...LAYERS.map((l) => ({ code: props.code, ...l }))]
  const seen = new Set<string>()
  const out = []
  for (const key of list) {
    const id = comboId(key)
    if (seen.has(id)) continue
    seen.add(id)
    const commands = props.index.get(id) ?? []
    const isCurrent = key === current
    if (!isCurrent && !commands.length) continue
    out.push({ id, key, parts: partsOf(key), commands, current: isCurrent })
  }
  return out
})

const assignOptions = computed(() =>
  SHORTCUT_GROUPS.map((group) => ({
    label: t.hotkey.groupTitles[group.title](),
    items: group.commands.map((command) => ({
      label: t.hotkey.commands[command](),
      value: command,
    })),
  })),
)

const same = (a: HK.Key, b: HK.Key) =>
  a.code === b.code && a.ctrl === b.ctrl && a.alt === b.alt && a.shift === b.shift

function assign(command: HK.Command, key: HK.Key) {
  if (!command) return
  const list = prefStore.hotkeyMap[command]
  if (!list.some((k) => same(k, key))) list.push({ ...key })
}
function remove(command: HK.Command, key: HK.Key) {
  prefStore.hotkeyMap[command] = prefStore.hotkeyMap[command].filter((k) => !same(k, key))
}

const editor = useTemplateRef('editor')
const editing = ref<HK.Command | null>(null)
function openEditor(e: MouseEvent, command: HK.Command) {
  const target = e.currentTarget
  if (editing.value !== command) editor.value?.hide()
  editing.value = command
  nextTick(() => editor.value?.show(e, target as HTMLElement))
}
</script>

<style lang="scss">
.kb-details {
  position: relative;
  z-index: 1;
  border: 1px solid var(--p-content-border-color);
  border-radius: 12px;
  padding: 0.75rem;
  background: var(--p-content-background);
  animation: kb-details-in 0.25s cubic-bezier(0.2, 0.9, 0.3, 1.2);
}
.kb-details-head {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-bottom: 0.6rem;
}
.kb-details-cap {
  min-width: 2.2rem;
  height: 2.2rem;
  padding: 0 0.5rem;
  display: grid;
  place-items: center;
  border-radius: 8px;
  font-weight: 700;
  background: var(--p-content-hover-background);
  box-shadow: 0 3px 0 var(--p-content-border-color);
}
.kb-details-title {
  flex: 1;
  font-weight: 600;
}
.kb-details-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.kb-details-row {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding: 0.45rem 0.5rem;
  border-radius: 8px;
  background: var(--p-content-hover-background);
  &.current {
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--p-primary-color) 50%, transparent);
  }
  &.conflict {
    box-shadow: inset 0 0 0 1px #ef4444;
  }
}
.kb-combo {
  display: flex;
  flex-wrap: wrap;
  gap: 0.2rem;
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
.kb-commands {
  min-width: 0;
}
.kb-command {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 2rem;
}
.kb-command-icon {
  color: var(--cat);
}
.kb-command-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.kb-tag {
  font-size: 0.75rem;
  color: var(--p-text-muted-color);
}
.kb-conflict {
  margin: 0.2rem 0 0;
  font-size: 0.8rem;
  color: #ef4444;
}
.kb-assign {
  width: 100%;
}
.kb-row-enter-active,
.kb-row-leave-active {
  transition: all 0.2s ease;
}
.kb-row-enter-from,
.kb-row-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
@keyframes kb-details-in {
  from {
    opacity: 0;
    transform: translateX(10px) scale(0.98);
  }
}
@media (prefers-reduced-motion: reduce) {
  .kb-details {
    animation: none;
  }
}
</style>
