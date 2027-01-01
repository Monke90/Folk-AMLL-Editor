import { computed, ref, watch } from 'vue'

import { audioEngine } from '@core/audio'
import { checklist } from '@core/checklist/store'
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

/** Covers found by searching Spotify for a title and artist, kept for the session */
const searchedCovers = new Map<string, Promise<string | undefined>>()
function searchedCover(title: string, artist?: string) {
  const key = `${norm(artist)}|${norm(title)}`
  let cover = searchedCovers.get(key)
  if (!cover) {
    cover = import('@core/spotmatch/engine')
      .then(({ findSpotifyCover }) => findSpotifyCover(title, artist))
      .catch(() => undefined)
    searchedCovers.set(key, cover)
  }
  return cover
}

/** Covers looked up by Spotify track ID, kept for the session; undefined while looking */
const spotifyCovers = new Map<string, Promise<string | undefined>>()
function spotifyCover(id: string) {
  let cover = spotifyCovers.get(id)
  if (!cover) {
    cover = import('@core/spotmatch/engine')
      .then(({ resolveSourceTrack }) => resolveSourceTrack(id))
      .then((track) => track.cover)
      .catch(() => undefined)
    spotifyCovers.set(id, cover)
  }
  return cover
}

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

  // The song's own Spotify ID, from the lyrics' metadata
  const spotifyId = computed(() => {
    const id = first('spotifyId')
    return id && /^[A-Za-z0-9]{22}$/.test(id) ? id : undefined
  })
  const ownCover = ref<string>()
  watch(
    spotifyId,
    async (id) => {
      ownCover.value = undefined
      if (!id) return
      const found = await spotifyCover(id)
      if (spotifyId.value === id) ownCover.value = found
    },
    { immediate: true },
  )

  // Which song this is when the lyrics have no Spotify ID: their title and artist, or else a
  // guess from the lyrics' file name, or else from the song's file name
  const guess = computed(() => {
    if (spotifyId.value) return undefined
    if (title.value) return { title: title.value, artist: artist.value }
    const lyricsFile = fileState.displayFilenameComputed.value
    return (
      (fileState.openedAtComputed.value ? songFromFileName(lyricsFile) : undefined) ??
      songFromFileName(audioEngine.filenameComputed.value)
    )
  })
  const searched = ref<string>()
  watch(
    () => (guess.value ? `${guess.value.artist ?? ''}|${guess.value.title}` : ''),
    async (key) => {
      searched.value = undefined
      const g = guess.value
      if (!key || !g) return
      const found = await searchedCover(g.title, g.artist)
      if (guess.value && `${guess.value.artist ?? ''}|${guess.value.title}` === key)
        searched.value = found
    },
    { immediate: true },
  )

  // The song's cover from its Spotify ID, or else from a checklist entry: the same Spotify ID,
  // or the same title with an artist in common. A song added from a Spotify link keeps all its
  // artists in one field ("A, B") while lyrics list them one by one, so artists are compared
  // one at a time, and titles without "(feat. …)" and the like.
  const cover = computed(() => {
    if (ownCover.value) return discordCover(ownCover.value)
    const id = spotifyId.value
    const withCover = checklist.value.filter((e) => e.cover)
    const byId = id && withCover.find((e) => e.spotifyId === id)
    if (byId) return discordCover(byId.cover)
    const t = bareTitle(title.value ?? guess.value?.title)
    if (!t) return discordCover(searched.value)
    const ours = artistsOf([
      ...(coreStore.metadata.artists ?? []),
      ...(coreStore.metadata.ar ?? []),
    ])
    const sameTitle = withCover.filter((e) => bareTitle(e.song) === t)
    const match =
      sameTitle.find((e) => {
        const theirs = artistsOf([e.artist])
        return !ours.size || !theirs.size || [...theirs].some((a) => ours.has(a))
      }) ?? (sameTitle.length === 1 ? sameTitle[0] : undefined)
    // Last, a Spotify search for the song (see `guess`)
    return discordCover(match?.cover ?? searched.value)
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

  return { context, stop: () => clearInterval(timer) }
}
