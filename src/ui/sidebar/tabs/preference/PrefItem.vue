<template>
  <div class="pref-item" :class="{ wide: props.wide, stacked: props.stacked }">
    <label class="text" :class="{ disabled }" :for="props.for">
      <div class="label">
        {{ props.label }}
      </div>
      <div v-if="props.desc" class="description" :title="props.desc">{{ props.desc }}</div>
    </label>
    <div class="field">
      <slot></slot>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  label: string
  desc?: string
  disabled?: boolean
  for?: string
  /** Take the whole row instead of one column */
  wide?: boolean
  /** Put the control under the text instead of beside it */
  stacked?: boolean
}>()
</script>

<style lang="scss">
// One setting as a small card; the Settings panel lays them out two to a row
.pref-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  min-width: 0;
  padding: 0.55rem 0.7rem;
  border-radius: 8px;
  border: 1px solid var(--p-content-border-color);
  background: color-mix(in srgb, var(--p-text-color) 2.5%, transparent);
  transition: border-color 0.15s;
  &:hover {
    border-color: color-mix(in srgb, var(--p-primary-color) 45%, var(--p-content-border-color));
  }
  &.wide {
    grid-column: 1 / -1;
  }
  &.stacked {
    flex-direction: column;
    align-items: stretch;
    gap: 0.45rem;
    .field {
      width: 100%;
    }
  }
  .text {
    min-width: 0;
    transition:
      color 0.2s,
      opacity 0.2s;
    &.disabled {
      color: var(--p-inputtext-disabled-color);
      opacity: 0.7;
    }
  }
  .label {
    font-size: 0.9rem;
    font-weight: 500;
    line-height: 1.3;
  }
  .description {
    margin-top: 0.1rem;
    font-size: 0.75rem;
    line-height: 1.35;
    opacity: 0.6;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .field {
    flex-shrink: 0;
  }
}
</style>
