<template>
  <div class="cl-panel">
    <div class="cl-toolbar">
      <div class="seg-group cl-mode" role="tablist">
        <button type="button" class="seg-btn" :aria-pressed="mode === 'all'" @click="mode = 'all'">
          {{ tt.everything() }}
        </button>
        <button
          type="button"
          class="seg-btn"
          :aria-pressed="mode === 'highlights'"
          @click="mode = 'highlights'"
        >
          {{ tt.highlights() }}
        </button>
      </div>
      <a class="cl-github" :href="commitsUrl" target="_blank" rel="noopener">
        <i class="mdi mdi-open-in-new"></i> {{ tt.viewCommits() }}
      </a>
    </div>

    <!-- The desktop app found a newer version -->
    <div
      v-if="isDesktopApp && appUpdate.state === 'available' && !appUpdate.silent"
      class="cl-update"
    >
      <i class="mdi mdi-arrow-up-circle-outline"></i>
      <span>{{ tt.updateReady({ version: appUpdate.version }) }}</span>
      <Button :label="tt.updateRestart()" size="small" @click="installAppUpdate" />
    </div>

    <div class="cl-body">
      <!-- Every version, as a timeline; a click jumps to it -->
      <nav class="cl-rail" :aria-label="tt.versions()">
        <button
          v-for="(e, i) in CHANGELOG"
          :key="e.version"
          type="button"
          class="cl-rail-item"
          :class="{ active: active === e.version, first: i === 0 }"
          @click="jump(e.version)"
        >
          <span class="cl-rail-dot"></span>
          {{ short(e.version) }}
        </button>
      </nav>

      <div ref="listEl" class="cl-list">
        <article
          v-for="(e, i) in CHANGELOG"
          :key="e.version"
          :ref="(el) => el && cards.set(e.version, el as HTMLElement)"
          class="cl-entry"
          :class="{ open: isOpen(e.version) }"
          :data-version="e.version"
        >
          <button type="button" class="cl-entry-head" @click="toggle(e.version)">
            <i class="mdi mdi-chevron-down cl-chevron"></i>
            <b class="cl-entry-version">v{{ e.version }}</b>
            <span v-if="!e.date" class="cl-badge build">{{ tt.thisBuild() }}</span>
            <span v-else-if="i === firstReleased" class="cl-badge latest">{{ tt.latest() }}</span>
            <span class="cl-entry-title">{{ e.title }}</span>
            <span class="cl-entry-date">{{ e.date ? formatDate(e.date) : '' }}</span>
          </button>

          <div v-if="isOpen(e.version)" class="cl-entry-body">
            <section v-if="e.highlights?.length" class="cl-highlights">
              <div class="cl-highlights-head">
                <i class="mdi mdi-creation-outline"></i> {{ tt.highlights() }}
              </div>
              <p v-for="(h, k) in e.highlights" :key="k" class="cl-item">
                <b>{{ h.lead }}</b> {{ h.detail }}
              </p>
            </section>
            <template v-if="mode === 'all'">
              <section v-for="group in groupsOf(e)" :key="group.key" class="cl-group">
                <div class="cl-group-head">{{ group.label }}</div>
                <ul>
                  <li v-for="(c, k) in group.items" :key="k">
                    <b>{{ c.lead }}</b> {{ c.detail }}
                  </li>
                </ul>
              </section>
            </template>
          </div>
        </article>
        <p class="cl-foot">{{ tt.earlyNote() }}</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { useLocalStorage } from '@vueuse/core'
import { nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'

import { CHANGELOG, type ChangelogEntry } from '@core/changelog/entries'
import { appUpdate, installAppUpdate } from '@core/updater'

import { Button } from 'primevue'

const tt = t.sidebar.changelog
const isDesktopApp = '__TAURI_INTERNALS__' in window
const commitsUrl = `${__REPO_URL__.replace(/\/$/, '')}/commits/main`

const mode = useLocalStorage<'all' | 'highlights'>('folk-changelog-mode', 'all')
const firstReleased = CHANGELOG.findIndex((e) => e.date)

// The newest version starts open; in Highlights every version is open
const opened = reactive(new Set<string>([CHANGELOG[0]!.version]))
const isOpen = (v: string) => mode.value === 'highlights' || opened.has(v)
const toggle = (v: string) => {
  if (mode.value === 'highlights') return
  if (opened.has(v)) opened.delete(v)
  else opened.add(v)
}

// "1.0.0" reads as 1.0 on the rail
const short = (v: string) => v.replace(/^(\d+\.\d+)\.0$/, '$1')

const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })
const formatDate = (iso: string) => dateFmt.format(new Date(`${iso}T12:00:00`))

const groupsOf = (e: ChangelogEntry) =>
  (
    [
      ['added', tt.added()],
      ['changed', tt.changed()],
      ['fixed', tt.fixed()],
      ['removed', tt.removed()],
    ] as const
  )
    .map(([key, label]) => ({ key, label, items: e[key] ?? [] }))
    .filter((g) => g.items.length)

// ---- The rail follows the version in view ----
const listEl = ref<HTMLElement>()
const cards = new Map<string, HTMLElement>()
const active = ref(CHANGELOG[0]!.version)
let observer: IntersectionObserver | undefined

async function jump(v: string) {
  opened.add(v)
  active.value = v
  await nextTick()
  cards.get(v)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

onMounted(() => {
  // The side panel itself scrolls; the card nearest its top is the active one
  const root = listEl.value?.closest('.sidebar-inner') ?? null
  // The browser only reports cards whose visibility changed, so keep the full set in view
  // and pick the earliest one in the list
  const inView = new Set<string>()
  observer = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        const v = (en.target as HTMLElement).dataset.version
        if (!v) continue
        if (en.isIntersecting) inView.add(v)
        else inView.delete(v)
      }
      const top = CHANGELOG.find((e) => inView.has(e.version))
      if (top) active.value = top.version
    },
    { root, rootMargin: '0px 0px -70% 0px' },
  )
  for (const el of cards.values()) observer.observe(el)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<style lang="scss">
.cl-panel {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}
.cl-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
}
.cl-mode .seg-btn {
  padding-inline: 0.8rem;
}
.cl-github {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.3rem 0.65rem;
  border-radius: 8px;
  border: 1px solid var(--p-content-border-color);
  font-size: 0.8rem;
  color: var(--p-primary-color);
  text-decoration: none;
  transition: background 0.15s;
  &:hover {
    background: color-mix(in srgb, var(--p-primary-color) 10%, transparent);
  }
}
.cl-update {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.55rem 0.7rem;
  border-radius: 10px;
  font-size: 0.85rem;
  border: 1px solid color-mix(in srgb, var(--p-primary-color) 40%, transparent);
  background: color-mix(in srgb, var(--p-primary-color) 10%, transparent);
  > span {
    flex: 1;
  }
  > i {
    font-size: 1.2rem;
    color: var(--p-primary-color);
  }
}

.cl-body {
  display: flex;
  gap: 0.7rem;
  align-items: flex-start;
}

// ---- The version timeline ----
.cl-rail {
  position: sticky;
  top: 0;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  padding: 0.15rem 0;
  &::before {
    // The line that joins the dots
    content: '';
    position: absolute;
    left: 0.33rem;
    top: 0.9rem;
    bottom: 0.9rem;
    width: 1px;
    background: var(--p-content-border-color);
  }
}
.cl-rail-item {
  all: unset;
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.22rem 0.4rem 0.22rem 0;
  font-size: 0.82rem;
  font-variant-numeric: tabular-nums;
  color: var(--p-text-muted-color);
  cursor: pointer;
  transition: color 0.15s;
  &:hover {
    color: var(--p-text-color);
  }
  &:focus-visible {
    outline: 2px solid var(--p-primary-color);
    border-radius: 4px;
  }
  &.active {
    color: var(--p-text-color);
    font-weight: 700;
  }
}
.cl-rail-dot {
  position: relative;
  width: 0.5rem;
  height: 0.5rem;
  margin-left: 0.08rem;
  border-radius: 50%;
  box-sizing: border-box;
  border: 1.5px solid var(--p-text-muted-color);
  background: var(--app-base, var(--global-background));
  transition:
    transform 0.2s var(--global-ease),
    background 0.2s;
  .first & {
    border-color: var(--p-primary-color);
  }
  .active & {
    transform: scale(1.35);
    border-color: var(--p-primary-color);
    background: var(--p-primary-color);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--p-primary-color) 22%, transparent);
  }
}

// ---- Version cards ----
.cl-list {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}
.cl-entry {
  scroll-margin-top: 0.5rem;
  border-radius: 12px;
  border: 1px solid var(--p-content-border-color);
  background: color-mix(in srgb, var(--p-text-color) 2.5%, transparent);
  transition: border-color 0.2s;
  &.open {
    border-color: color-mix(in srgb, var(--p-text-color) 16%, var(--p-content-border-color));
  }
}
.cl-entry-head {
  all: unset;
  box-sizing: border-box;
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.6rem 0.75rem;
  cursor: pointer;
  border-radius: 12px;
  &:hover {
    background: color-mix(in srgb, var(--p-text-color) 3.5%, transparent);
  }
  &:focus-visible {
    outline: 2px solid var(--p-primary-color);
    outline-offset: -2px;
  }
}
.cl-chevron {
  color: var(--p-text-muted-color);
  transform: rotate(-90deg);
  transition: transform 0.25s var(--global-ease);
  .open & {
    transform: none;
  }
}
.cl-entry-version {
  font-size: 0.98rem;
  font-variant-numeric: tabular-nums;
}
.cl-badge {
  flex-shrink: 0;
  padding: 0.05rem 0.45rem;
  border-radius: 6px;
  font-size: 0.7rem;
  font-weight: 700;
  &.latest {
    background: color-mix(in srgb, var(--p-green-500) 18%, transparent);
    color: light-dark(var(--p-green-700), var(--p-green-400));
  }
  &.build {
    background: color-mix(in srgb, var(--p-primary-color) 18%, transparent);
    color: var(--p-primary-color);
  }
}
.cl-entry-title {
  flex: 1;
  min-width: 0;
  font-size: 0.85rem;
  color: var(--p-text-muted-color);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cl-entry-date {
  flex-shrink: 0;
  font-size: 0.78rem;
  color: var(--p-text-muted-color);
}
.cl-entry-body {
  padding: 0 0.85rem 0.85rem 2rem;
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  animation: cl-open 0.28s var(--global-ease);
}
@keyframes cl-open {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
}
.cl-highlights {
  padding: 0.7rem 0.85rem;
  border-radius: 10px;
  background: color-mix(in srgb, var(--p-text-color) 6%, transparent);
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.cl-highlights-head {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.82rem;
  font-weight: 700;
  i {
    color: var(--p-primary-color);
  }
}
.cl-item,
.cl-group li {
  margin: 0;
  font-size: 0.85rem;
  line-height: 1.5;
  color: var(--p-text-muted-color);
  b {
    color: var(--p-text-color);
    font-weight: 700;
  }
}
.cl-group {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  ul {
    margin: 0;
    padding-left: 1.15rem;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }
}
.cl-group-head {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--p-text-muted-color);
}
.cl-foot {
  margin: 0.2rem 0 0;
  font-size: 0.75rem;
  color: var(--p-text-muted-color);
  text-align: center;
}
</style>
