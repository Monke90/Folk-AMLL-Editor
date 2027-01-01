<template>
  <div class="cl-panel">
    <!-- This copy and whether a newer one is out -->
    <section class="cl-hero">
      <img class="cl-logo" :src="logoUrl" alt="" />
      <div class="cl-hero-text">
        <div class="cl-hero-title">
          {{ appName }} <span class="cl-version">v{{ appVersion }}</span>
        </div>
        <div class="cl-hero-sub">
          <template v-if="status === 'checking'">{{ tt.checking() }}</template>
          <template v-else-if="status === 'available' && isDesktopApp">
            {{ tt.desktopAvailable({ version: appUpdate.version }) }}
          </template>
          <template v-else-if="status === 'available'">
            {{ tt.webAvailable({ count: newCommits.length }) }}
          </template>
          <template v-else-if="status === 'error'">{{ tt.checkFailed() }}</template>
          <template v-else>{{ tt.upToDate() }}</template>
        </div>
      </div>
      <Button
        v-if="status === 'available' && isDesktopApp"
        :label="tt.updateRestart()"
        icon="mdi mdi-download"
        size="small"
        :loading="appUpdate.state === 'downloading' || appUpdate.state === 'installing'"
        @click="installAppUpdate"
      />
      <Button
        v-else-if="status === 'available'"
        :label="tt.reload()"
        icon="mdi mdi-refresh"
        size="small"
        @click="reload"
      />
      <Button
        v-else
        icon="mdi mdi-refresh"
        size="small"
        severity="secondary"
        text
        :loading="status === 'checking'"
        :aria-label="tt.checkAgain()"
        v-tooltip="tt.checkAgain()"
        @click="load(true)"
      />
    </section>

    <div class="seg-group cl-switch" role="tablist">
      <button
        type="button"
        class="seg-btn"
        :aria-pressed="view === 'releases'"
        @click="view = 'releases'"
      >
        <i class="mdi mdi-tag-outline"></i> {{ tt.releases() }}
      </button>
      <button
        type="button"
        class="seg-btn"
        :aria-pressed="view === 'commits'"
        @click="view = 'commits'"
      >
        <i class="mdi mdi-source-commit"></i> {{ tt.recent() }}
        <span v-if="newCommits.length" class="cl-count">{{ newCommits.length }}</span>
      </button>
    </div>

    <p v-if="error" class="cl-empty">
      <i class="mdi mdi-cloud-off-outline"></i> {{ tt.loadFailed() }}
    </p>

    <!-- Releases, newest first -->
    <template v-if="view === 'releases'">
      <p v-if="!loading && !error && !releases.length" class="cl-empty">{{ tt.noReleases() }}</p>
      <template v-if="loading && !releases.length">
        <div v-for="i in 3" :key="i" class="cl-skeleton"></div>
      </template>
      <article
        v-for="(r, i) in releases"
        :key="r.id"
        class="cl-release"
        :class="{ open: openIds.has(r.id) }"
      >
        <button type="button" class="cl-release-head" @click="toggle(r.id)">
          <span class="cl-dot" :class="{ latest: i === 0 }"></span>
          <span class="cl-release-title">
            <b>{{ r.name || r.tag_name }}</b>
            <span class="cl-date">{{ formatDate(r.published_at) }}</span>
          </span>
          <span v-if="i === 0" class="cl-badge latest">{{ tt.latest() }}</span>
          <span v-if="isInstalled(r.tag_name)" class="cl-badge mine">{{ tt.yours() }}</span>
          <i class="mdi mdi-chevron-down cl-chevron"></i>
        </button>
        <div v-if="openIds.has(r.id)" class="cl-notes">
          <div v-if="r.body?.trim()" class="cl-md" v-html="renderMarkdown(r.body)"></div>
          <p v-else class="cl-muted">{{ tt.noNotes() }}</p>
          <a class="cl-link" :href="r.html_url" target="_blank" rel="noopener">
            <i class="mdi mdi-open-in-new"></i> {{ tt.onGithub() }}
          </a>
        </div>
      </article>
    </template>

    <!-- The newest changes on the main branch, which the website runs -->
    <template v-else>
      <p class="cl-muted cl-intro">{{ tt.recentIntro() }}</p>
      <template v-if="loading && !commits.length">
        <div v-for="i in 4" :key="i" class="cl-skeleton"></div>
      </template>
      <section v-for="day in commitDays" :key="day.label" class="cl-day">
        <div class="cl-day-label">{{ day.label }}</div>
        <a
          v-for="c in day.items"
          :key="c.sha"
          class="cl-commit"
          :class="{ new: newShas.has(c.sha) }"
          :href="c.html_url"
          target="_blank"
          rel="noopener"
        >
          <span class="cl-commit-msg">{{ c.title }}</span>
          <span class="cl-commit-meta">
            <span v-if="newShas.has(c.sha)" class="cl-badge new">{{ tt.new() }}</span>
            <code>{{ c.sha.slice(0, 7) }}</code>
          </span>
        </a>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed, onMounted, reactive, ref } from 'vue'

import { appUpdate, checkAppUpdate, installAppUpdate } from '@core/updater'

import { Button } from 'primevue'

import { renderMarkdown } from './markdown'

const tt = t.sidebar.changelog
const appName = __APP_DISPLAY_NAME__
const appVersion = __APP_VERSION__
const buildCommit = __APP_COMMIT_HASH__
const repoPath = __REPO_URL__.replace(/^https:\/\/github\.com\//, '').replace(/\/$/, '')
const api = `https://api.github.com/repos/${repoPath}`
const isDesktopApp = '__TAURI_INTERNALS__' in window
const logoUrl = '/favicons/brand.svg'

interface Release {
  id: number
  tag_name: string
  name: string
  body: string
  html_url: string
  published_at: string
  draft: boolean
}
interface Commit {
  sha: string
  title: string
  date: string
  html_url: string
}

const view = ref<'releases' | 'commits'>('releases')
const releases = ref<Release[]>([])
const commits = ref<Commit[]>([])
const loading = ref(false)
const error = ref(false)
const openIds = reactive(new Set<number>())
const desktopState = ref<'idle' | 'checking' | 'available' | 'latest' | 'error'>('idle')

// Answers are kept for ten minutes, so opening the panel again doesn't hit GitHub's limits
const CACHE_KEY = 'folk-changelog-cache'
const CACHE_MS = 10 * 60 * 1000
function cached(): { at: number; releases: Release[]; commits: Commit[] } | null {
  try {
    const c = JSON.parse(sessionStorage.getItem(CACHE_KEY) ?? 'null')
    return c && Date.now() - c.at < CACHE_MS ? c : null
  } catch {
    return null
  }
}

async function load(force = false) {
  const c = force ? null : cached()
  if (c) {
    releases.value = c.releases
    commits.value = c.commits
  } else {
    loading.value = true
    error.value = false
    try {
      const [rel, com] = await Promise.all([
        fetch(`${api}/releases?per_page=20`),
        fetch(`${api}/commits?sha=main&per_page=40`),
      ])
      if (!rel.ok || !com.ok) throw new Error(`${rel.status} ${com.status}`)
      releases.value = ((await rel.json()) as Release[]).filter((r) => !r.draft)
      commits.value = (
        (await com.json()) as {
          sha: string
          html_url: string
          commit: { message: string; committer: { date: string } }
        }[]
      ).map((x) => ({
        sha: x.sha,
        title: x.commit.message.split('\n')[0]!,
        date: x.commit.committer.date,
        html_url: x.html_url,
      }))
      sessionStorage.setItem(
        CACHE_KEY,
        JSON.stringify({ at: Date.now(), releases: releases.value, commits: commits.value }),
      )
    } catch (e) {
      console.warn('Could not load the changelog', e)
      error.value = true
    } finally {
      loading.value = false
    }
  }
  if (releases.value[0] && !openIds.size) openIds.add(releases.value[0].id)
  if (isDesktopApp && (force || desktopState.value === 'idle')) {
    desktopState.value = 'checking'
    const found = await checkAppUpdate()
    desktopState.value = found ? 'available' : appUpdate.state === 'error' ? 'error' : 'latest'
  }
}
onMounted(() => void load())

// Website: changes on main that this copy doesn't have yet. Known only when this build's
// commit is among the newest ones; a preview build from another branch never matches.
const newCommits = computed(() => {
  if (isDesktopApp) return []
  const i = commits.value.findIndex((c) => c.sha === buildCommit)
  return i > 0 ? commits.value.slice(0, i) : []
})
const newShas = computed(() => new Set(newCommits.value.map((c) => c.sha)))

const status = computed(() => {
  if (isDesktopApp) return desktopState.value
  if (loading.value) return 'checking'
  if (error.value) return 'error'
  return newCommits.value.length ? 'available' : 'latest'
})

const isInstalled = (tag: string) => tag.replace(/^v/, '') === appVersion
const toggle = (id: number) => (openIds.has(id) ? openIds.delete(id) : openIds.add(id))
const reload = () => location.reload()

const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })
const formatDate = (iso: string) => (iso ? dateFmt.format(new Date(iso)) : '')
const dayKey = (iso: string) => new Date(iso).toDateString()
// Merge commits only repeat the changes below them
const shownCommits = computed(() =>
  commits.value.filter((c) => !/^Merge (pull request|branch)/.test(c.title)),
)
const commitDays = computed(() => {
  const today = new Date().toDateString()
  const yesterday = new Date(Date.now() - 86400000).toDateString()
  const days: { label: string; items: Commit[] }[] = []
  for (const c of shownCommits.value) {
    const key = dayKey(c.date)
    const label =
      key === today ? tt.today() : key === yesterday ? tt.yesterday() : formatDate(c.date)
    const last = days[days.length - 1]
    if (last?.label === label) last.items.push(c)
    else days.push({ label, items: [c] })
  }
  return days
})
</script>

<style lang="scss">
.cl-panel {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}
.cl-hero {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.8rem 0.9rem;
  border-radius: 12px;
  border: 1px solid color-mix(in srgb, var(--p-primary-color) 35%, var(--p-content-border-color));
  background:
    radial-gradient(
      120% 160% at 0% 0%,
      color-mix(in srgb, var(--p-primary-color) 16%, transparent),
      transparent 60%
    ),
    color-mix(in srgb, var(--p-text-color) 2.5%, transparent);
}
.cl-logo {
  width: 2.4rem;
  height: 2.4rem;
  border-radius: 10px;
  flex-shrink: 0;
}
.cl-hero-text {
  flex: 1;
  min-width: 0;
}
.cl-hero-title {
  font-weight: 700;
  font-size: 1rem;
}
.cl-version {
  margin-left: 0.25rem;
  font-family: var(--font-monospace);
  font-size: 0.8rem;
  font-weight: 500;
  color: var(--p-primary-color);
}
.cl-hero-sub {
  margin-top: 0.15rem;
  font-size: 0.8rem;
  color: var(--p-text-muted-color);
}
.cl-switch {
  align-self: stretch;
  display: flex;
  .seg-btn {
    flex: 1;
    gap: 0.35rem;
  }
}
.cl-count {
  min-width: 1.2rem;
  padding: 0 0.3rem;
  border-radius: 99px;
  font-size: 0.7rem;
  line-height: 1.2rem;
  background: var(--p-primary-color);
  color: var(--p-primary-contrast-color);
}
.cl-empty,
.cl-muted {
  margin: 0;
  font-size: 0.8rem;
  color: var(--p-text-muted-color);
}
.cl-empty {
  padding: 1.5rem 0;
  text-align: center;
}
.cl-intro {
  line-height: 1.4;
}
.cl-skeleton {
  height: 3rem;
  border-radius: 10px;
  background: linear-gradient(
    90deg,
    color-mix(in srgb, var(--p-text-color) 4%, transparent),
    color-mix(in srgb, var(--p-text-color) 9%, transparent),
    color-mix(in srgb, var(--p-text-color) 4%, transparent)
  );
  background-size: 200% 100%;
  animation: cl-shimmer 1.2s linear infinite;
}
@keyframes cl-shimmer {
  to {
    background-position: -200% 0;
  }
}

.cl-release {
  border-radius: 10px;
  border: 1px solid var(--p-content-border-color);
  background: color-mix(in srgb, var(--p-text-color) 2.5%, transparent);
  overflow: hidden;
  transition: border-color 0.2s;
  &.open {
    border-color: color-mix(in srgb, var(--p-primary-color) 30%, var(--p-content-border-color));
  }
}
.cl-release-head {
  all: unset;
  box-sizing: border-box;
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.6rem 0.75rem;
  cursor: pointer;
  &:hover {
    background: color-mix(in srgb, var(--p-text-color) 4%, transparent);
  }
  &:focus-visible {
    outline: 2px solid var(--p-primary-color);
    outline-offset: -2px;
  }
}
.cl-dot {
  width: 0.55rem;
  height: 0.55rem;
  border-radius: 50%;
  flex-shrink: 0;
  background: var(--p-text-muted-color);
  &.latest {
    background: var(--p-primary-color);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--p-primary-color) 25%, transparent);
  }
}
.cl-release-title {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  b {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
.cl-date {
  font-size: 0.75rem;
  color: var(--p-text-muted-color);
}
.cl-badge {
  flex-shrink: 0;
  padding: 0.05rem 0.45rem;
  border-radius: 99px;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  &.latest {
    background: color-mix(in srgb, var(--p-primary-color) 18%, transparent);
    color: var(--p-primary-color);
  }
  &.mine {
    background: color-mix(in srgb, var(--p-green-500) 18%, transparent);
    color: light-dark(var(--p-green-700), var(--p-green-400));
  }
  &.new {
    background: var(--p-primary-color);
    color: var(--p-primary-contrast-color);
  }
}
.cl-chevron {
  color: var(--p-text-muted-color);
  transition: transform 0.25s var(--global-ease);
  .open & {
    transform: rotate(180deg);
  }
}
.cl-notes {
  padding: 0 0.9rem 0.75rem 1.85rem;
  animation: cl-open 0.25s var(--global-ease);
}
@keyframes cl-open {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
}
.cl-md {
  font-size: 0.85rem;
  line-height: 1.5;
  h4 {
    margin: 0.6rem 0 0.2rem;
    font-size: 0.78rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--p-text-muted-color);
  }
  p {
    margin: 0.3rem 0;
  }
  ul {
    margin: 0.2rem 0;
    padding-left: 1.1rem;
  }
  li + li {
    margin-top: 0.15rem;
  }
  code {
    padding: 0 0.25rem;
    border-radius: 4px;
    font-size: 0.8em;
    background: color-mix(in srgb, var(--p-text-color) 8%, transparent);
  }
  a {
    color: var(--p-primary-color);
  }
}
.cl-link {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  margin-top: 0.4rem;
  font-size: 0.78rem;
  color: var(--p-primary-color);
  text-decoration: none;
  &:hover {
    text-decoration: underline;
  }
}

.cl-day {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}
.cl-day-label {
  margin: 0.2rem 0 0.1rem;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--p-text-muted-color);
}
.cl-commit {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.45rem 0.65rem;
  border-radius: 8px;
  color: inherit;
  text-decoration: none;
  border: 1px solid transparent;
  &:hover {
    background: color-mix(in srgb, var(--p-text-color) 4%, transparent);
  }
  &.new {
    border-color: color-mix(in srgb, var(--p-primary-color) 30%, transparent);
    background: color-mix(in srgb, var(--p-primary-color) 7%, transparent);
  }
}
.cl-commit-msg {
  flex: 1;
  min-width: 0;
  font-size: 0.84rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cl-commit-meta {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  code {
    font-size: 0.72rem;
    color: var(--p-text-muted-color);
  }
}
</style>
