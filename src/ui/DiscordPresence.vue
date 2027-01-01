<script setup lang="ts">
import { t } from '@i18n'
import { computed, onUnmounted, ref, watch } from 'vue'

import { type RpcActivity, buildActivity } from '@core/discord/activity'
import { useRpcContext } from '@core/discord/context'

import { lyricsVersion, startLyricsVersion } from '@states/services/lyricsVersion'
import { usePrefStore } from '@states/stores'

// Publishes what the user is working on to the Discord desktop app, as set in Settings →
// Discord. Only mounted in the desktop app (see App.vue); src-tauri/src/discord.rs talks to
// Discord.
const invoke = (
  window as unknown as {
    __TAURI_INTERNALS__: { invoke: (cmd: string, args?: object) => Promise<unknown> }
  }
).__TAURI_INTERNALS__.invoke

const prefStore = usePrefStore()
const modes = t.sidebar.preference.discord.modes
const { context, stop } = useRpcContext({
  idle: modes.idle(),
  edit: modes.edit(),
  time: modes.time(),
  preview: modes.preview(),
  playing: modes.playing(),
})

// Idle: no edits and no playback for a while hides the activity
startLyricsVersion()
const lastActive = ref(Date.now())
watch(lyricsVersion, () => (lastActive.value = Date.now()))
const idle = computed(() => {
  const mins = prefStore.discordRpc.idleMinutes
  if (!mins || context.value.mode === 'playing') return false
  return context.value.now - lastActive.value > mins * 60_000
})
watch(
  () => context.value.mode,
  () => (lastActive.value = Date.now()),
)

const activity = computed(() => buildActivity(prefStore.discordRpc, context.value))

let lastSig = ''
let lastStart: number | undefined
let shown = false

async function publish(a: RpcActivity) {
  try {
    await invoke('set_discord_activity', { payload: a })
    shown = true
  } catch (e) {
    console.warn('Discord Rich Presence:', e)
  }
}
async function clear() {
  lastSig = ''
  if (!shown) return
  shown = false
  try {
    await invoke('clear_discord_activity')
  } catch (e) {
    console.warn('Discord Rich Presence:', e)
  }
}

// Sent again when anything shown changes, or when the song jumps (a seek), so the time in
// Discord stays right; not on every tick of the clock
watch(
  [activity, () => prefStore.discordRichPresenceEnabled, idle],
  ([a, enabled, isIdle]) => {
    if (!enabled || isIdle) return void clear()
    const { startTimestamp, endTimestamp, ...rest } = a
    const sig = JSON.stringify(rest) + (endTimestamp ? 'e' : '')
    const jumped =
      startTimestamp !== undefined &&
      lastStart !== undefined &&
      Math.abs(startTimestamp - lastStart) > 2000
    if (sig === lastSig && !jumped) return
    lastSig = sig
    lastStart = startTimestamp
    void publish(a)
  },
  { immediate: true },
)

onUnmounted(() => {
  stop()
  void clear()
})
</script>
