<template>
  <div class="ab">
    <section class="ab-hero">
      <img :src="logoUrl" class="ab-logo" alt="" draggable="false" />
      <div class="ab-hero-text">
        <div class="ab-name">{{ appName }}</div>
        <div class="ab-tagline">{{ ta.tagline() }}</div>
        <div class="ab-links">
          <a :href="repoUrl" target="_blank" rel="noopener noreferrer">
            <i class="pi pi-github" aria-hidden="true" />
            {{ ta.github() }}
          </a>
          <a :href="`${repoUrl}/issues/new`" target="_blank" rel="noopener noreferrer">
            <i class="mdi mdi-bug-outline" aria-hidden="true" />
            {{ ta.reportIssue() }}
          </a>
          <button type="button" @click="runtimeStore.dialogShown.about = true">
            <i class="mdi mdi-heart-outline" aria-hidden="true" />
            {{ ta.credits() }}
          </button>
        </div>
      </div>
    </section>

    <section class="ab-card ab-update" :class="update.state">
      <span class="ab-update-icon">
        <i :class="updateIcon" aria-hidden="true" />
      </span>
      <div class="ab-update-text">
        <div class="ab-update-title">{{ updateTitle }}</div>
        <div class="ab-update-sub">{{ updateSub }}</div>
      </div>
      <Button
        v-if="update.state === 'available'"
        size="small"
        :label="isDesktopApp ? ta.updateRestart() : ta.reload()"
        :icon="isDesktopApp ? 'mdi mdi-restart' : 'mdi mdi-refresh'"
        :loading="desktopWorking"
        @click="applyUpdate"
      />
      <Button
        v-else
        size="small"
        severity="secondary"
        :label="ta.check()"
        icon="mdi mdi-refresh"
        :loading="update.state === 'checking'"
        @click="checkForUpdates"
      />
    </section>

    <section class="ab-card ab-build">
      <div class="ab-card-title">
        <i class="mdi mdi-wrench-outline" aria-hidden="true" />
        {{ ta.buildInfo() }}
      </div>
      <dl class="ab-rows">
        <div class="ab-row">
          <dt>{{ ta.version() }}</dt>
          <dd>
            {{ appVersion }} <span class="ab-chip">{{ channel }}</span>
          </dd>
        </div>
        <div class="ab-row">
          <dt>{{ ta.buildDate() }}</dt>
          <dd>{{ buildDate }}</dd>
        </div>
        <div class="ab-row">
          <dt>{{ ta.commit() }}</dt>
          <dd>
            <a
              v-if="commitKnown"
              class="ab-mono"
              :href="`${repoUrl}/commit/${commit}`"
              target="_blank"
              rel="noopener noreferrer"
              >{{ commit.slice(0, 7) }}</a
            >
            <span v-else class="ab-mono">{{ commit }}</span>
          </dd>
        </div>
        <div class="ab-row">
          <dt>{{ ta.platform() }}</dt>
          <dd>{{ isDesktopApp ? ta.desktop() : ta.web() }}</dd>
        </div>
        <div class="ab-row">
          <dt>{{ ta.renderer() }}</dt>
          <dd class="ab-mono">AMLL core {{ amllCore }}</dd>
        </div>
      </dl>
      <div class="ab-debug">
        <div class="ab-debug-text">
          <div class="ab-debug-title">{{ ta.debugInfo() }}</div>
          <div class="ab-debug-sub">{{ ta.debugInfoDesc() }}</div>
        </div>
        <Button
          size="small"
          severity="secondary"
          :label="copied ? ta.copied() : ta.copy()"
          :icon="copied ? 'mdi mdi-check' : 'mdi mdi-content-copy'"
          @click="copyDebugInfo"
        />
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed, reactive, ref, watch } from 'vue'

import { appUpdate, checkAppUpdate, installAppUpdate } from '@core/updater'

import { usePrefStore, useRuntimeStore } from '@states/stores'

import { Button } from 'primevue'

const ta = t.sidebar.preference.about
const runtimeStore = useRuntimeStore()
const prefStore = usePrefStore()

const appName = __APP_DISPLAY_NAME__
const appVersion = __APP_VERSION__
const commit = __APP_COMMIT_HASH__
const commitKnown = /^[0-9a-f]{40}$/.test(commit)
const channel = __APP_BUILD_CHANNEL__ || 'Stable'
const repoUrl = __REPO_URL__
const amllCore = __AMLL_CORE_VERSION__
const buildDate = new Date(__APP_BUILD_TIMESTAMP__).toLocaleString(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
})
const isDesktopApp = '__TAURI_INTERNALS__' in window
const logoUrl = '/favicons/brand.svg'

// ---- Update check ----
// Asks GitHub for the newest release; with no releases yet, for the newest commit on the main
// branch, which is what the website runs.
const repoPath = repoUrl.replace(/^https:\/\/github\.com\//, '').replace(/\/$/, '')
const update = reactive<{
  state: 'idle' | 'checking' | 'latest' | 'available' | 'error'
  /** The newest release's version, or '' when comparing commits */
  latest: string
  /** Commits on main that this build lacks */
  aheadBy: number
  url: string
}>({ state: 'idle', latest: '', aheadBy: 0, url: '' })

const newer = (a: string, b: string) => {
  const pa = a
    .replace(/^v/, '')
    .split(/[.-]/)
    .map((x) => parseInt(x) || 0)
  const pb = b
    .replace(/^v/, '')
    .split(/[.-]/)
    .map((x) => parseInt(x) || 0)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++)
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0)
  return false
}

async function checkForUpdates() {
  update.state = 'checking'
  if (isDesktopApp) {
    // The desktop app asks Tauri's updater, which can also install what it finds
    const found = await checkAppUpdate()
    update.latest = appUpdate.version
    update.state = found ? 'available' : appUpdate.state === 'error' ? 'error' : 'latest'
    return
  }
  try {
    const api = `https://api.github.com/repos/${repoPath}`
    const rel = await fetch(`${api}/releases/latest`)
    if (rel.ok) {
      const data = (await rel.json()) as { tag_name: string; html_url: string }
      update.latest = data.tag_name.replace(/^v/, '')
      update.url = data.html_url
      update.state = newer(data.tag_name, appVersion) ? 'available' : 'latest'
      return
    }
    if (rel.status !== 404) throw new Error(String(rel.status))
    // No releases: newer only if main has commits this build lacks. A build from another
    // branch (a preview) has its own commits, so it counts as up to date.
    update.latest = ''
    update.url = repoUrl
    if (!commitKnown) {
      update.state = 'latest'
      return
    }
    const cmp = await fetch(`${api}/compare/${commit}...main`)
    if (cmp.status === 404) {
      update.state = 'latest'
      return
    }
    if (!cmp.ok) throw new Error(String(cmp.status))
    const data = (await cmp.json()) as { status: string; ahead_by: number }
    update.aheadBy = data.ahead_by
    update.state = data.status === 'ahead' && data.ahead_by > 0 ? 'available' : 'latest'
  } catch {
    update.state = 'error'
  }
}
function applyUpdate() {
  if (isDesktopApp) installAppUpdate()
  else location.reload()
}
const desktopWorking = computed(() => ['downloading', 'installing'].includes(appUpdate.state))
// The startup check or the update prompt may find (or fail) an update while this tab is open
watch(
  () => appUpdate.state,
  (s) => {
    if (!isDesktopApp) return
    if (s === 'available') {
      update.latest = appUpdate.version
      update.state = 'available'
    } else if (s === 'error' && update.state === 'available') update.state = 'error'
  },
  { immediate: true },
)
const updateIcon = computed(
  () =>
    ({
      idle: 'mdi mdi-update',
      checking: 'mdi mdi-update',
      latest: 'mdi mdi-check-circle-outline',
      available: 'mdi mdi-arrow-up-circle-outline',
      error: 'mdi mdi-alert-circle-outline',
    })[update.state],
)
const updateTitle = computed(() =>
  update.state === 'available'
    ? update.latest
      ? ta.available({ v: update.latest })
      : ta.availableBuild()
    : update.state === 'error'
      ? ta.checkFailed()
      : update.state === 'latest'
        ? ta.latest()
        : ta.updates(),
)
const updateSub = computed(() =>
  isDesktopApp && appUpdate.state === 'downloading'
    ? appUpdate.total
      ? t.updater.downloading({
          p: Math.min(100, Math.round((appUpdate.downloaded / appUpdate.total) * 100)),
        })
      : t.updater.downloadingUnknown()
    : isDesktopApp && appUpdate.state === 'installing'
      ? t.updater.installing()
      : update.state === 'available' && !update.latest
        ? ta.changes({ n: update.aheadBy })
        : ta.current({ v: appVersion }),
)

// ---- Debug info ----
const copied = ref(false)
async function copyDebugInfo() {
  const lines = [
    `${appName} ${appVersion} (${channel})`,
    `Commit: ${commit}`,
    `Built: ${new Date(__APP_BUILD_TIMESTAMP__).toISOString()}`,
    `Platform: ${isDesktopApp ? 'Desktop app' : 'Web'}`,
    `Browser: ${navigator.userAgent}`,
    `Screen: ${screen.width}x${screen.height} @${devicePixelRatio}x, window ${innerWidth}x${innerHeight}`,
    `Language: ${navigator.language}`,
    `Theme: ${prefStore.themeMode}, accent ${prefStore.themeAccent}`,
    `AMLL core: ${amllCore}`,
  ]
  try {
    await navigator.clipboard.writeText(lines.join('\n'))
    copied.value = true
    setTimeout(() => (copied.value = false), 1800)
  } catch {
    // Clipboard blocked: nothing to do
  }
}
</script>

<style lang="scss">
.ab {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  animation: fade 0.2s;
}
.ab-hero {
  display: flex;
  align-items: center;
  gap: 1.1rem;
  padding: 1.1rem 1.2rem;
  border-radius: 12px;
  border: 1px solid var(--p-content-border-color);
  background:
    radial-gradient(
      100% 130% at 0% 0%,
      color-mix(in srgb, var(--p-primary-color) 20%, transparent),
      transparent 65%
    ),
    color-mix(in srgb, var(--p-text-color) 2.5%, transparent);
}
.ab-logo {
  width: 4.2rem;
  height: 4.2rem;
  flex: none;
  filter: drop-shadow(0 6px 14px #0004);
}
.ab-hero-text {
  min-width: 0;
}
.ab-name {
  font-size: 1.35rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}
.ab-tagline {
  margin-top: 0.15rem;
  font-size: 0.85rem;
  color: var(--p-text-muted-color);
}
.ab-links {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-top: 0.6rem;
  a,
  button {
    all: unset;
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.2rem 0.55rem;
    border-radius: 99px;
    font-size: 0.78rem;
    cursor: pointer;
    color: var(--p-text-color);
    background: color-mix(in srgb, var(--p-text-color) 6%, transparent);
    transition:
      background-color 0.15s,
      color 0.15s;
    &:hover {
      color: var(--p-primary-color);
      background: color-mix(in srgb, var(--p-primary-color) 14%, transparent);
    }
    &:focus-visible {
      outline: 2px solid var(--p-primary-color);
    }
  }
}
.ab-card {
  padding: 0.75rem 0.85rem;
  border-radius: 10px;
  border: 1px solid var(--p-content-border-color);
  background: color-mix(in srgb, var(--p-text-color) 2.5%, transparent);
}
.ab-update {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  --ab-tone: var(--p-text-muted-color);
  &.latest {
    --ab-tone: var(--p-green-500);
  }
  &.available {
    --ab-tone: var(--p-primary-color);
    border-color: color-mix(in srgb, var(--p-primary-color) 55%, transparent);
  }
  &.error {
    --ab-tone: var(--p-red-400);
  }
}
.ab-update-icon {
  display: grid;
  place-items: center;
  width: 2.3rem;
  height: 2.3rem;
  flex: none;
  border-radius: 50%;
  font-size: 1.3rem;
  color: var(--ab-tone);
  background: color-mix(in srgb, var(--ab-tone) 14%, transparent);
  .checking & i {
    animation: ab-spin 1s linear infinite;
  }
}
@keyframes ab-spin {
  to {
    transform: rotate(360deg);
  }
}
.ab-update-text {
  flex: 1;
  min-width: 0;
}
.ab-update-title {
  font-weight: 600;
  font-size: 0.9rem;
}
.ab-update-sub {
  font-size: 0.78rem;
  color: var(--p-text-muted-color);
  margin-top: 0.1rem;
}
.ab-card-title {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--p-text-muted-color);
  margin-bottom: 0.4rem;
}
.ab-rows {
  margin: 0;
}
.ab-row {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.42rem 0.1rem;
  font-size: 0.85rem;
  border-bottom: 1px solid color-mix(in srgb, var(--p-content-border-color), transparent 40%);
  dt {
    color: var(--p-text-muted-color);
  }
  dd {
    margin: 0;
    text-align: right;
    a {
      color: var(--p-primary-color);
      text-decoration: none;
      &:hover {
        text-decoration: underline;
      }
    }
  }
}
.ab-mono {
  font-family: var(--font-monospace);
  font-size: 0.8rem;
}
.ab-chip {
  margin-left: 0.3rem;
  padding: 0.05rem 0.4rem;
  border-radius: 99px;
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--p-primary-color);
  background: color-mix(in srgb, var(--p-primary-color) 14%, transparent);
}
.ab-debug {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding-top: 0.6rem;
}
.ab-debug-text {
  flex: 1;
  min-width: 0;
}
.ab-debug-title {
  font-size: 0.85rem;
  font-weight: 500;
}
.ab-debug-sub {
  font-size: 0.75rem;
  color: var(--p-text-muted-color);
}
</style>
