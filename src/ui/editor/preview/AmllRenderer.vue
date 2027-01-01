<template>
  <div
    class="amll-preview"
    :class="[
      `bg-${pref.amllBackground}`,
      {
        light: onPageBackground && !isDark,
        'roman-on': pref.amllShowRomanization,
        'no-blur': !pref.amllBlur || docked,
      },
    ]"
    :style="{
      '--amll-scale': pref.amllFontScale / 100,
      '--amll-weight': pref.amllFontWeight,
    }"
    @wheel.self="passToPlayer"
    @touchstart.self="passToPlayer"
    @touchmove.self="passToPlayer"
    @touchend.self="passToPlayer"
  >
    <AmllBackground
      v-if="pref.amllBackground === 'mesh' || pref.amllBackground === 'pixi'"
      :kind="pref.amllBackground"
      :album="cover"
      :fps="docked ? Math.min(pref.amllBgFps, 24) : pref.amllBgFps"
      :flow-speed="pref.amllBgFlowSpeed"
      :playing="playingComputed"
      :has-lyric="lines.length > 0"
      :render-scale="docked ? 0.35 : 0.5"
    />
    <LyricPlayer
      ref="playerRef"
      class="amll-lyric-player"
      :lyric-lines="lines"
      :current-time="Math.max(0, Math.round(amendedProgressComputed))"
      :playing="playingComputed"
      :align-anchor="pref.amllAlignAnchor"
      :align-position="pref.amllAlignPosition"
      :enable-spring="pref.amllSpring"
      :enable-blur="pref.amllBlur && !docked"
      :enable-scale="pref.amllScale"
      :hide-passed-lines="pref.amllHidePassed"
      :word-fade-width="Math.max(0.01, pref.amllWordFade)"
      @line-click="jumpSeek"
    />
  </div>
</template>

<script setup lang="ts">
import type { LyricLine as AmllLine, DomLyricPlayer } from '@applemusic-like-lyrics/core'
import { LyricPlayer } from '@applemusic-like-lyrics/vue'
import { usePreferredDark } from '@vueuse/core'
import { debounce } from 'lodash-es'
import { computed, onMounted, onUnmounted, ref, shallowRef, useTemplateRef, watch } from 'vue'

import { audioEngine } from '@core/audio'
import { convertToAMLL } from '@core/convert/amll'

import { lyricsVersion } from '@states/services/lyricsVersion'
import { collectPersist } from '@states/services/port'
import { useCoreStore, usePrefStore, useRuntimeStore, useStaticStore } from '@states/stores'

import { tryRaf } from '@utils/tryRaf'

import AmllBackground from './AmllBackground.vue'

import '@applemusic-like-lyrics/core/style.css'

import { accentCover, amllCover } from './cover'

const props = defineProps<{ docked?: boolean }>()
const pref = usePrefStore()
const coreStore = useCoreStore()
const runtimeStore = useRuntimeStore()
const staticStore = useStaticStore()
const { progressComputed, playingComputed, amendedProgressComputed, seek } = audioEngine

const systemDark = usePreferredDark()
const isDark = computed(() =>
  pref.themeMode === 'system' ? systemDark.value : pref.themeMode === 'dark',
)
const onPageBackground = computed(() => pref.amllBackground === 'none')

// AMLL wants lines it may keep: they are rebuilt, a little after a burst of edits
function build(): AmllLine[] {
  const lines = convertToAMLL(collectPersist())
  return lines
    .filter((l) => l.words.some((w) => w.word.trim()))
    .map((l) => ({
      ...l,
      translatedLyric: pref.amllShowTranslation ? l.translatedLyric : '',
      romanLyric: pref.amllShowRomanization ? l.romanLyric : '',
      // AMLL refuses lines that end before they start
      endTime: Math.max(l.endTime, l.startTime),
      words: l.words.map((w) => ({ ...w, endTime: Math.max(w.endTime, w.startTime) })),
    }))
}
const lines = shallowRef<AmllLine[]>(build())
const rebuild = debounce(() => (lines.value = build()), 80)
watch(() => lyricsVersion.value, rebuild)
watch(() => [pref.amllShowTranslation, pref.amllShowRomanization], rebuild)
onUnmounted(() => rebuild.cancel())

const playerRef = useTemplateRef('playerRef')
const player = () => playerRef.value?.lyricPlayer as DomLyricPlayer | undefined

// Without a picked cover, a blend of the accent colours stands in; it follows the accent
const cover = ref(amllCover.value || accentCover())
watch(
  () => [pref.themeAccent, amllCover.value],
  () => tryRaf(() => ((cover.value = amllCover.value || accentCover()), true)),
)

function jumpSeek(e: unknown) {
  const line = (e as { line?: { getLine?: () => AmllLine } })?.line
  const time = line?.getLine?.()?.startTime
  if (typeof time !== 'number') return
  seek(time)
  player()?.resetScroll()
}
function passToPlayer(event: Event) {
  const el = player()?.getElement()
  if (!el) return
  el.dispatchEvent(new (event.constructor as typeof Event)(event.type, event))
}

// In the full preview, the editor's selection follows what was playing, as with Spicy
onMounted(() => !props.docked && runtimeStore.clearSelection())
onUnmounted(() => {
  if (props.docked || !coreStore.lyricLines.length) return
  const index = Math.max(
    0,
    coreStore.lyricLines.findIndex((l) => l.endTime > progressComputed.value),
  )
  runtimeStore.selectLine(coreStore.lyricLines[index]!)
  tryRaf(() => {
    if (!staticStore.editorHook) return
    staticStore.editorHook.scrollTo(index, { align: 'center' })
    return true
  })
})
</script>

<style lang="scss">
.amll-preview {
  // With blur off AMLL still sets blur(0px) on every line, which the browser redraws like a
  // real blur on every frame
  &.no-blur .amll-lyric-player > * {
    filter: none !important;
  }
  position: relative;
  height: 100%;
  overflow: hidden;
  container-type: size;
  display: flex;
  justify-content: center;
  --amll-text: white;
  color: var(--amll-text);
  background: #111;
  &.bg-color {
    background:
      radial-gradient(
        120% 80% at 20% 10%,
        color-mix(in srgb, var(--p-primary-500) 55%, transparent),
        transparent 60%
      ),
      radial-gradient(
        100% 80% at 90% 90%,
        color-mix(in srgb, var(--p-primary-700) 60%, transparent),
        transparent 60%
      ),
      #15110d;
  }
  &.bg-none {
    background: var(--global-background);
    &.light {
      --amll-text: var(--p-text-color);
      // AMLL lightens its lyrics onto the background, which hides dark text on a light page
      .amll-lyric-player,
      .amll-lyric-player.dom {
        color: var(--amll-text);
        mix-blend-mode: normal;
      }
    }
  }
  // Romanization in its colour: the readings under each word, and the line's romanization
  // (AMLL puts it after the translation)
  &.light {
    --roman-ink: var(--roman-a);
  }
  [class*='_romanWord_'],
  &.roman-on [class^='_lyricSubLine']:last-child {
    color: var(--roman-ink);
  }
  > .amll-lyric-player {
    position: relative;
    width: 100%;
    max-width: 1200px;
    padding: 0 4cqw;
  }
}
.amll-preview .amll-lyric-player.dom {
  mask-image: linear-gradient(
    to bottom,
    transparent,
    black 2.5rem,
    black calc(100% - 2.5rem),
    transparent
  );
  font-weight: var(--amll-weight);
  --bright-mask-alpha: 1;
  --dark-mask-alpha: 0.35;
  --amll-lp-font-size: calc(min(max(4.5cqh, 3.4cqw, 1.1rem), 3.6rem) * var(--amll-scale));
  --amll-lp-color: var(--amll-text);
  --amll-lp-hover-bg-color: color-mix(in srgb, var(--amll-text), transparent 92%);
  [class^='_lyricMainLine'] {
    font-weight: var(--amll-weight);
    line-height: 1.25;
  }
  [class^='_lyricSubLine'] {
    margin-top: 0.6rem;
    font-weight: 500;
    & + [class^='_lyricSubLine'] {
      margin-top: 0;
    }
  }
  // Letters like 'j' and 'g' get cut off without room around them
  [class^='_emphasizeWrapper'] span {
    padding: 1em;
    margin: -1em;
  }
  [class^='_interludeDots']:not([style]) {
    visibility: hidden;
  }
}
</style>
