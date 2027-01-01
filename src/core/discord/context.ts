import { computed, ref, watch } from 'vue'

import { audioEngine } from '@core/audio'
import { type AudioTags, readAudioTags } from '@core/audio/tags'
import { checklist } from '@core/checklist/store'
import type { CoverClues, SongGuess } from '@core/cover/find'
import { fileState } from '@core/file'
import { View } from '@core/types'

import { useCoreStore, useRuntimeStore } from '@states/stores'

import type { RpcContext, RpcMode } from './activity'

const norm = (s?: string) => (s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
/** A title without "(feat. …)", "[Remastered]" or " - Radio Edit" */
const bareTitle = (s?: string) => norm((s ?? '').replace(/\s*[([].*?[)\]]|\s+-\s+.*$/g, ''))
/** Each artist on its own: "A, B & C feat. D" is four artists */
const artistsOf = (names: (string | undefined)[]) =>
  new Set(
    names
      .flatMap((n) => (n ?? '').split(/\s*(?:[,;&、/×]|\bfeat\.?|\bft\.?|\bx\b|\band\b)\s*/i))
      .map(norm)
      .filter(Boolean),
  )

/**
 * Spotify's image address in its classic form: the same picture, on the host that other
 * Discord presence apps use for covers (Discord fetches it itself)
 */
export const discordCover = (url?: string) =>
  url?.replace(/^https:\/\/image-cdn-[a-z]+\.spotifycdn\.com\/image\//, 'https://i.scdn.co/image/')

/**
 * A song guessed from a file name: "Artist - Title (Official Audio).mp3" or "03. Title.ttml".
 * Undefined when nothing like a title is left.
 */
export function songFromFileName(name?: string): { title: string; artist?: string } | undefined {
  let s = (name ?? '').replace(/\.[a-z0-9]{2,5}$/i, '')
  s = s
    .replace(/[_]+/g, ' ')
    // "(Official Video)", "[Lyrics]", "320kbps" and the like
    .replace(
      /\s*[([][^)\]]*(official|audio|video|lyric|visuali[sz]er|hq|hd|mv|explicit)[^)\]]*[)\]]/gi,
      '',
    )
    .replace(/\b\d{3}\s*kbps\b/gi, '')
    // A leading track number: "03 - ", "03. "
    .replace(/^\s*\d{1,3}\s*[-.)]\s*/, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
  if (!s || /^(untitled|new|lyrics?|audio|track\s*\d*)$/i.test(s)) return undefined
  const parts = s.split(/\s+[-–—]\s+/)
  if (parts.length >= 2)
    return { artist: parts[0]!.trim(), title: parts.slice(1).join(' - ').trim() }
  return { title: s }
}

/** A Spotify track ID inside a file name, such as Spicy Lyrics' "4uLU6hMCjMI75M1A2tKUQC.ttml" */
const spotifyIdIn = (name?: string) =>
  (name ?? '').match(/(?:^|[^A-Za-z0-9])([A-Za-z0-9]{22})(?=[^A-Za-z0-9]|$)/)?.[1]

const findCover = (clues: CoverClues, stale: () => boolean) =>
  import('@core/cover/find').then((m) => m.findCover(clues, stale))

/**
 * What is happening in the editor, for Discord Rich Presence and its preview in Settings.
 * `now` ticks every second so a preview's timer moves.
 */
export function useRpcContext(modeNames: Record<RpcMode, string>) {
  const coreStore = useCoreStore()
  const runtimeStore = useRuntimeStore()
  const { playingComputed, progressComputed, lengthComputed, activatedRef } = audioEngine
  const now = ref(Date.now())
  const timer = setInterval(() => (now.value = Date.now()), 1000)

  const first = (key: string) => coreStore.metadata[key]?.[0]?.trim() || undefined
  const title = computed(() => first('musicName') ?? first('ti'))
  const artist = computed(() => first('artists') ?? first('ar'))

  const mode = computed<RpcMode>(() => {
    if (activatedRef.value && playingComputed.value) return 'playing'
    if (!coreStore.lyricLines.length) return 'idle'
    if (runtimeStore.currentView === View.Timing) return 'time'
    if (runtimeStore.currentView === View.Preview) return 'preview'
    return 'edit'
  })

  const progress = computed(() => {
    let done = 0
    let total = 0
    for (const line of coreStore.lyricLines) {
      if (line.ignoreInTiming) continue
      for (const s of line.syllables) {
        if (!s.text.trim()) continue
        total++
        if (s.endTime > s.startTime && (s.startTime > 0 || s.endTime > 0)) done++
      }
    }
    return total ? (done / total) * 100 : 0
  })

  // The tags inside the song's audio file, read when a song is loaded
  const audioTags = ref<AudioTags>({})
  watch(
    audioEngine.rawFileComputed,
    async (file) => {
      audioTags.value = {}
      if (!file) return
      const tags = await readAudioTags(file)
      if (audioEngine.rawFileComputed.value === file) audioTags.value = tags
    },
    { immediate: true },
  )

  const lyricsFile = computed(() =>
    fileState.openedAtComputed.value ? fileState.displayFilenameComputed.value : undefined,
  )
  const audioFile = computed(() => audioEngine.filenameComputed.value)

  /** A couple of the lyrics' lines with a few words each, to look the song up on Genius */
  const lyricsSample = computed(() => {
    const lines = coreStore.lyricLines
      .map((l) =>
        l.syllables
          .map((s) => s.text)
          .join('')
          .replace(/\s+/g, ' ')
          .trim(),
      )
      .filter((t) => t.split(' ').length >= 3 || t.length >= 8)
    if (lines.length < 2) return undefined
    const at = Math.min(2, lines.length - 2)
    return lines
      .slice(at, at + 2)
      .join(' ')
      .slice(0, 160)
  })

  // Everything known about which song this is (see core/cover/find.ts for the order)
  const clues = computed<CoverClues>(() => {
    const songs: SongGuess[] = []
    const add = (g?: SongGuess) => {
      if (
        g?.title &&
        !songs.some((s) => norm(s.title) === norm(g.title) && norm(s.artist) === norm(g.artist))
      )
        songs.push(g)
    }
    if (title.value) add({ title: title.value, artist: artist.value })
    if (audioTags.value.title) add({ title: audioTags.value.title, artist: audioTags.value.artist })
    add(songFromFileName(audioFile.value))
    add(songFromFileName(lyricsFile.value))
    // A title without its artist, in case the artist was written differently
    if (title.value && artist.value) add({ title: title.value })
    return {
      spotifyIds: [first('spotifyId'), spotifyIdIn(lyricsFile.value), spotifyIdIn(audioFile.value)]
        .filter((id): id is string => !!id && /^[A-Za-z0-9]{22}$/.test(id))
        .filter((id, i, all) => all.indexOf(id) === i),
      isrc: first('isrc'),
      appleMusicId: first('appleMusicId'),
      songs,
      lyricsSample: lyricsSample.value,
    }
  })

  // The lookup runs a moment after the clues settle, so typing lyrics doesn't search each key
  const found = ref<string>()
  let lookup = 0
  let timer2: ReturnType<typeof setTimeout> | undefined
  watch(
    () => JSON.stringify(clues.value),
    () => {
      clearTimeout(timer2)
      const id = ++lookup
      timer2 = setTimeout(async () => {
        const cover = await findCover(clues.value, () => id !== lookup)
        if (id === lookup) found.value = cover
      }, 800)
    },
    { immediate: true },
  )

  // The checklist answers at once: the same Spotify ID, or the same title with an artist in
  // common. A song added from a Spotify link keeps all its artists in one field ("A, B") while
  // lyrics list them one by one, so artists are compared one at a time, and titles without
  // "(feat. …)" and the like. Otherwise whatever the lookup found.
  const cover = computed(() => {
    const withCover = checklist.value.filter((e) => e.cover)
    const ids = clues.value.spotifyIds
    const byId = withCover.find((e) => e.spotifyId && ids.includes(e.spotifyId))
    if (byId) return discordCover(byId.cover)
    for (const song of clues.value.songs) {
      const t = bareTitle(song.title)
      const ours = artistsOf([song.artist, ...(coreStore.metadata.artists ?? [])])
      const sameTitle = withCover.filter((e) => bareTitle(e.song) === t)
      const match =
        sameTitle.find((e) => {
          const theirs = artistsOf([e.artist])
          return !ours.size || !theirs.size || [...theirs].some((a) => ours.has(a))
        }) ?? (sameTitle.length === 1 ? sameTitle[0] : undefined)
      if (match) return discordCover(match.cover)
    }
    return discordCover(found.value)
  })

  const context = computed<RpcContext>(() => ({
    mode: mode.value,
    modeLabel: modeNames[mode.value],
    title: title.value,
    artist: artist.value,
    file: fileState.displayFilenameComputed.value,
    lines: coreStore.lyricLines.length,
    progress: progress.value,
    sessionStart: fileState.openedAtComputed.value,
    positionMs: progressComputed.value,
    lengthMs: lengthComputed.value,
    cover: cover.value,
    now: now.value,
  }))

  return {
    context,
    stop: () => {
      clearInterval(timer)
      clearTimeout(timer2)
      lookup++
    },
  }
}
