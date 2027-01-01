/**
 * The title and artist written inside an audio file: ID3v2 (MP3), Vorbis comments (FLAC) and
 * iTunes tags (M4A, AAC). Only the start of the file is read; tags elsewhere, or none, give
 * an empty result.
 */
export interface AudioTags {
  title?: string
  artist?: string
  album?: string
}

const HEAD_BYTES = 1024 * 1024

const latin1 = new TextDecoder('latin1')
const utf8 = new TextDecoder('utf-8')

const clean = (s?: string) => s?.replace(/\0+$/g, '').replace(/\0/g, ', ').trim() || undefined

/** An ID3v2 text frame's value, in whichever of the four encodings it uses */
function id3Text(b: Uint8Array): string {
  const enc = b[0]
  const body = b.subarray(1)
  if (enc === 1 || enc === 2) {
    let le = enc === 1
    let start = 0
    if (enc === 1 && body.length >= 2) {
      if (body[0] === 0xfe && body[1] === 0xff) le = false
      start = 2
    }
    return new TextDecoder(le ? 'utf-16le' : 'utf-16be').decode(body.subarray(start))
  }
  return (enc === 3 ? utf8 : latin1).decode(body)
}

function readId3(b: Uint8Array): AudioTags {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  const major = b[3]!
  const flags = b[5]!
  const syncsafe = (o: number) =>
    ((b[o]! & 0x7f) << 21) |
    ((b[o + 1]! & 0x7f) << 14) |
    ((b[o + 2]! & 0x7f) << 7) |
    (b[o + 3]! & 0x7f)
  const end = Math.min(b.length, 10 + syncsafe(6))
  let o = 10
  if (flags & 0x40) o += major === 4 ? syncsafe(10) : v.getUint32(10) + 4 // extended header
  const tags: AudioTags = {}
  const ids: Record<string, keyof AudioTags> =
    major === 2
      ? { TT2: 'title', TP1: 'artist', TAL: 'album' }
      : { TIT2: 'title', TPE1: 'artist', TALB: 'album' }
  const idLen = major === 2 ? 3 : 4
  const headLen = major === 2 ? 6 : 10
  while (o + headLen <= end) {
    const id = latin1.decode(b.subarray(o, o + idLen))
    if (!/^[A-Z0-9]+$/.test(id)) break // padding
    const size =
      major === 2
        ? (b[o + 3]! << 16) | (b[o + 4]! << 8) | b[o + 5]!
        : major === 4
          ? syncsafe(o + 4)
          : v.getUint32(o + 4)
    const start = o + headLen
    if (size <= 0 || start + size > end) break
    const key = ids[id]
    if (key && !tags[key]) tags[key] = clean(id3Text(b.subarray(start, start + size)))
    o = start + size
  }
  return tags
}

function readFlac(b: Uint8Array): AudioTags {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  let o = 4
  while (o + 4 <= b.length) {
    const last = b[o]! & 0x80
    const type = b[o]! & 0x7f
    const len = (b[o + 1]! << 16) | (b[o + 2]! << 8) | b[o + 3]!
    const start = o + 4
    if (type === 4 && start + len <= b.length) return vorbisComments(b, v, start)
    if (last) break
    o = start + len
  }
  return {}
}

function vorbisComments(b: Uint8Array, v: DataView, o: number): AudioTags {
  const vendor = v.getUint32(o, true)
  o += 4 + vendor
  const count = v.getUint32(o, true)
  o += 4
  const tags: AudioTags = {}
  for (let i = 0; i < count && o + 4 <= b.length; i++) {
    const len = v.getUint32(o, true)
    const text = utf8.decode(b.subarray(o + 4, o + 4 + len))
    o += 4 + len
    const eq = text.indexOf('=')
    const key = text.slice(0, eq).toUpperCase()
    const value = clean(text.slice(eq + 1))
    if (key === 'TITLE') tags.title ??= value
    else if (key === 'ARTIST') tags.artist ??= value
    else if (key === 'ALBUM') tags.album ??= value
  }
  return tags
}

/** iTunes tags: moov → udta → meta → ilst → ©nam / ©ART / ©alb → data */
function readMp4(b: Uint8Array): AudioTags {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  const tags: AudioTags = {}
  const walk = (start: number, end: number, depth: number) => {
    let o = start
    while (o + 8 <= end) {
      const size = v.getUint32(o)
      const type = latin1.decode(b.subarray(o + 4, o + 8))
      if (size < 8 || o + size > end) break
      const inner = o + 8
      if (['moov', 'udta', 'ilst'].includes(type) && depth < 6) walk(inner, o + size, depth + 1)
      else if (type === 'meta')
        walk(inner + 4, o + size, depth + 1) // meta has 4 bytes of flags
      else if (['©nam', '©ART', '©alb'].includes(type)) {
        // The value is in a 'data' box: 8 bytes of header, 8 of type and locale
        if (latin1.decode(b.subarray(inner + 4, inner + 8)) === 'data') {
          const dsize = v.getUint32(inner)
          const value = clean(utf8.decode(b.subarray(inner + 16, inner + dsize)))
          const key = type === '©nam' ? 'title' : type === '©ART' ? 'artist' : 'album'
          tags[key] ??= value
        }
      }
      o += size
    }
  }
  walk(0, b.length, 0)
  return tags
}

export async function readAudioTags(file: Blob): Promise<AudioTags> {
  try {
    const b = new Uint8Array(await file.slice(0, HEAD_BYTES).arrayBuffer())
    const magic = latin1.decode(b.subarray(0, 4))
    if (magic.startsWith('ID3')) return readId3(b)
    if (magic === 'fLaC') return readFlac(b)
    if (latin1.decode(b.subarray(4, 8)) === 'ftyp') return readMp4(b)
  } catch {
    // A file whose tags can't be read just has none here
  }
  return {}
}
