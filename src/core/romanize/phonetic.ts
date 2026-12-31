// Romanization of Japanese, Chinese, Cantonese and Korean lyrics.
// Ported from spicylyrics/ttml-tool (AGPL-3.0), src/utils/phonetic.ts. Google's transliteration
// service is tried first and the same three local libraries are the fallback. The libraries are
// loaded from a CDN the first time they are needed instead of being npm dependencies.

// Same libraries as ttml-tool
const WANAKANA_URL = 'https://cdn.jsdelivr.net/npm/wanakana@5.3.1/+esm'
const PINYIN_PRO_URL = 'https://cdn.jsdelivr.net/npm/pinyin-pro@3.26.0/+esm'
const HANGUL_ROMANIZE_URL = 'https://cdn.jsdelivr.net/npm/hangul-romanize@0.3.2/+esm'

interface PinyinOptions {
  nonZh?: 'spaced' | 'consecutive' | 'removed'
  toneType?: 'symbol' | 'none'
  type?: 'array'
  traditional?: boolean
}
interface PhoneticLibs {
  toRomaji(text: string): string
  pinyin(text: string, options: PinyinOptions): string & string[]
  romanizeHangul(text: string): string
}

const libJobs: { [K in keyof PhoneticLibs]?: Promise<PhoneticLibs[K] | null> } = {}
function loadLib<K extends keyof PhoneticLibs>(
  key: K,
  load: () => Promise<PhoneticLibs[K]>,
): Promise<PhoneticLibs[K] | null> {
  libJobs[key] ??= load().catch((e) => {
    console.warn(`Could not load the ${key} library`, e)
    return null
  }) as never
  return libJobs[key] as Promise<PhoneticLibs[K] | null>
}
const loadToRomaji = () =>
  loadLib('toRomaji', async () => {
    const mod = await import(/* @vite-ignore */ WANAKANA_URL)
    return mod.toRomaji ?? mod.default.toRomaji
  })
export const loadPinyin = () =>
  loadLib('pinyin', async () => {
    const mod = await import(/* @vite-ignore */ PINYIN_PRO_URL)
    return mod.pinyin ?? mod.default.pinyin
  })
const loadHangul = () =>
  loadLib('romanizeHangul', async () => {
    const mod = await import(/* @vite-ignore */ HANGUL_ROMANIZE_URL)
    const Romanize = mod.Romanize ?? mod.default?.Romanize ?? mod.default
    return (text: string) => Romanize.from(text)
  })

export type PhoneticLanguage = 'ja' | 'zh' | 'ko' | 'yue' | 'ru' | 'el' | 'auto'

const GOOGLE_TIMEOUT_MS = 3000
const MAX_CONCURRENT_GOOGLE_REQUESTS = 4
const MAX_PHONETIC_CACHE_SIZE = 2048
interface PhoneticConversion {
  value: string
  cacheable: boolean
}

const phoneticCache = new Map<string, Promise<PhoneticConversion>>()
const googleRequestQueue: Array<() => void> = []
let activeGoogleRequests = 0

const withGoogleRequestSlot = async <T>(request: () => Promise<T>) => {
  if (activeGoogleRequests >= MAX_CONCURRENT_GOOGLE_REQUESTS) {
    await new Promise<void>((resolve) => googleRequestQueue.push(resolve))
  }
  activeGoogleRequests++
  try {
    return await request()
  } finally {
    activeGoogleRequests--
    googleRequestQueue.shift()?.()
  }
}

const normalizePhoneticForMatching = (text: string) =>
  text
    .toLowerCase()
    .replace(/ā/g, 'aa')
    .replace(/ī/g, 'ii')
    .replace(/ū/g, 'uu')
    .replace(/ē/g, 'ee')
    .replace(/ō/g, 'ou')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/\s+/g, '')
    .replace(/[^a-z]/g, '')

export const formatPhoneticForDisplay = (text: string) =>
  text.toLocaleLowerCase().replace(/\s+/g, '')

export const buildLineRomanization = (capsules: string[], romanizations: string[]) =>
  capsules
    .map((capsule, index) => romanizations[index] || capsule)
    .join('')
    .toLocaleLowerCase()

const hasSourceScript = (text: string, language: PhoneticLanguage) => {
  switch (language) {
    case 'ja':
      return /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text)
    case 'zh':
    case 'yue':
      return /\p{Script=Han}/u.test(text)
    case 'ko':
      return /\p{Script=Hangul}/u.test(text)
    default:
      return false
  }
}

const normalizeCapsulePhonetic = (text: string, language: PhoneticLanguage) => {
  const normalized = text.trim().replace(/\s+/g, ' ')
  return language === 'zh' || language === 'yue'
    ? formatPhoneticForDisplay(normalized)
    : normalizePhoneticForMatching(normalized)
}

const mapContextualChinesePhonetic = (capsules: string[], linePhonetic: string) => {
  const syllables = linePhonetic.trim().split(/\s+/).filter(Boolean)
  const hanCounts = capsules.map((capsule) => capsule.match(/\p{Script=Han}/gu)?.length ?? 0)
  if (
    syllables.length === 0 ||
    hanCounts.reduce((sum, count) => sum + count, 0) !== syllables.length
  ) {
    return undefined
  }

  let syllableIndex = 0
  return hanCounts.map((count) => {
    if (count === 0) return ''
    const result = syllables.slice(syllableIndex, syllableIndex + count).join(' ')
    syllableIndex += count
    return formatPhoneticForDisplay(result)
  })
}

const mapMandarinCapsules = async (capsules: string[]) => {
  const hanText = capsules.flatMap((capsule) => capsule.match(/\p{Script=Han}/gu) ?? []).join('')
  if (!hanText) return capsules.map(() => '')

  const getPinyin = await loadPinyin()
  if (!getPinyin) return undefined
  const readings = getPinyin(hanText, {
    toneType: 'symbol',
    type: 'array',
    traditional: true,
  })
  let readingIndex = 0
  return capsules.map((capsule) => {
    if (!/\p{Script=Han}/u.test(capsule)) return ''
    return Array.from(capsule)
      .map((character) =>
        /\p{Script=Han}/u.test(character) ? (readings[readingIndex++] ?? '') : character,
      )
      .join('')
      .toLocaleLowerCase()
  })
}

export async function getPhonetic(
  text: string,
  lang: PhoneticLanguage = 'auto',
  preserveFormatting = false,
): Promise<string> {
  if (!text.trim()) return ''

  let detectedLang = lang
  if (lang === 'auto') {
    detectedLang = detectLanguage(text)
  }

  if (detectedLang === 'auto') return ''
  if (!hasSourceScript(text, detectedLang)) return ''

  const cacheKey = `${detectedLang}\u0000${text}`
  const cached = phoneticCache.get(cacheKey)
  if (cached) {
    phoneticCache.delete(cacheKey)
    phoneticCache.set(cacheKey, cached)
    const value = (await cached).value
    return preserveFormatting ? value : formatPhoneticForDisplay(value)
  }

  const request = convertPhonetic(text, detectedLang)
  phoneticCache.set(cacheKey, request)
  while (phoneticCache.size > MAX_PHONETIC_CACHE_SIZE) {
    const oldestKey = phoneticCache.keys().next().value
    if (oldestKey === undefined) break
    phoneticCache.delete(oldestKey)
  }

  try {
    const result = await request
    if (!result.cacheable) phoneticCache.delete(cacheKey)
    return preserveFormatting ? result.value : formatPhoneticForDisplay(result.value)
  } catch (e) {
    phoneticCache.delete(cacheKey)
    console.error('Phonetic conversion failed', e)
    return ''
  }
}

async function convertPhonetic(
  text: string,
  detectedLang: Exclude<PhoneticLanguage, 'auto'>,
): Promise<PhoneticConversion> {
  try {
    const romanized = await withGoogleRequestSlot(async () => {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), GOOGLE_TIMEOUT_MS)
      try {
        const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${detectedLang}&tl=en&dt=rm&q=${encodeURIComponent(text)}`
        const response = await fetch(url, { signal: controller.signal })
        if (!response.ok) {
          throw new Error(`Google transliteration request failed: ${response.status}`)
        }

        const data: unknown = await response.json()
        const segments = Array.isArray(data) && Array.isArray(data[0]) ? data[0] : null
        if (!segments) {
          throw new Error('Invalid Google transliteration response')
        }

        const result = segments
          .map((segment: unknown) => {
            if (!Array.isArray(segment)) return ''
            const value = segment[3]
            return typeof value === 'string' ? value : ''
          })
          .join('')
        if (!result.trim()) {
          throw new Error('Google transliteration response was empty')
        }
        return result
      } finally {
        clearTimeout(timeoutId)
      }
    })
    return { value: romanized, cacheable: true }
  } catch (e) {
    console.warn(`${detectedLang} API failed, falling back to local libs`, e)
  }

  let fallback = ''
  if (detectedLang === 'ja') fallback = (await loadToRomaji())?.(text) ?? ''
  if (detectedLang === 'zh') {
    fallback = (await loadPinyin())?.(text, { toneType: 'none' }) ?? ''
  }
  if (detectedLang === 'ko') fallback = (await loadHangul())?.(text) ?? ''
  return { value: fallback, cacheable: false }
}

export async function getPhoneticSyllables(
  textOrArray: string | string[],
  lang: PhoneticLanguage = 'auto',
): Promise<string[]> {
  const originalCapsules =
    typeof textOrArray === 'string'
      ? textOrArray.split('').filter((c) => !/^\s*$/.test(c))
      : textOrArray
  if (originalCapsules.length === 0) return []

  const fullLineText = originalCapsules.join('').replace(/\s+/g, '')
  let detectedLang = lang
  if (lang === 'auto') {
    detectedLang = detectLanguage(fullLineText)
  }
  if (detectedLang === 'zh') {
    const mapped = await mapMandarinCapsules(originalCapsules)
    if (mapped) return mapped
  }

  // Prefer full-line context for Chinese because individual Han characters can be
  // polyphonic. Google returns one whitespace-separated reading per character.
  const rawLinePhoneticPromise = getPhonetic(fullLineText, detectedLang, true)
  if (detectedLang === 'yue') {
    const contextual = mapContextualChinesePhonetic(originalCapsules, await rawLinePhoneticPromise)
    if (contextual) return contextual
  }

  // Other languages, and unusual Chinese responses without a one-to-one
  // character mapping, use capsule requests while retaining the line fallback.
  const capResultsPromise = Promise.all(
    originalCapsules.map(async (cap) => {
      const capText = cap.trim().replace(/\s+/g, '')
      if (capText.length === 0) return { phonetic: '', weight: 0 }

      const rawCapPhonetic = await getPhonetic(capText, detectedLang)
      if (!rawCapPhonetic) return { phonetic: '', weight: 0 }
      const capPhonetic = normalizeCapsulePhonetic(rawCapPhonetic, detectedLang)

      const capSyllables = normalizePhoneticForMatching(capPhonetic)
        .replace(/([aeiouy])([aeiouy])/gi, '$1 $2')
        .match(/([^aeiouy ]*[aeiouy]{1}([nm](?![aeiouy]))?|[^aeiouy ]+)/gi) || ['a']
      return { phonetic: capPhonetic, weight: capSyllables.length }
    }),
  )

  // Get ROOT transliteration for FULL line (captures compound readings like 'Jujutsu').
  const rawLinePhonetic = await rawLinePhoneticPromise
  const normalizedLinePhonetic = normalizePhoneticForMatching(rawLinePhonetic)

  // 2. Split master into mora (syllables) — used as fallback for ambiguous chars
  const masterSyllables = normalizedLinePhonetic
    .replace(/([aeiouy])([aeiouy])/gi, '$1 $2')
    .match(/([^aeiouy ]*[aeiouy]{1}([nm](?![aeiouy]))?|[^aeiouy ]+)/gi) || [normalizedLinePhonetic]

  // 3. Fetch individual phonetics per capsule; store them directly for use as results.
  //    Also compute syllable-count weights for the master-distribution fallback.
  const capResults = await capResultsPromise
  const charWeights = capResults.map((result) => result.weight)
  const capPhonetics = capResults.map((result) => result.phonetic)

  const totalWeight = charWeights.reduce((a, b) => a + b, 0)
  const results: string[] = []
  let syllableIndex = 0

  for (let i = 0; i < originalCapsules.length; i++) {
    if (charWeights[i] === 0) {
      results.push('')
      continue
    }

    // Prefer the directly-fetched individual phonetic — it is already correct for
    // simple kana (の → "no") and avoids syllable-distribution rounding errors.
    // Only fall back to master-distribution slicing when the individual fetch was empty.
    if (capPhonetics[i]) {
      // Still advance syllableIndex so the master pointer stays in sync for any
      // subsequent capsules that do need the fallback path.
      let charSyllableCount = Math.round(
        ((charWeights[i] ?? 0) / totalWeight) * masterSyllables.length,
      )
      if (i === originalCapsules.length - 1 || totalWeight === 0) {
        charSyllableCount = masterSyllables.length - syllableIndex
      }
      charSyllableCount = Math.max(1, charSyllableCount)
      if (i < originalCapsules.length - 1) {
        const remainingWeight = charWeights.slice(i + 1).reduce((a, b) => a + b, 0)
        if (remainingWeight > 0) {
          charSyllableCount = Math.min(
            charSyllableCount,
            masterSyllables.length - syllableIndex - 1,
          )
        }
      }
      syllableIndex += charSyllableCount
      results.push(capPhonetics[i] ?? '')
      continue
    }

    // Fallback: distribute from the master line phonetic
    let charSyllableCount = Math.round(
      ((charWeights[i] ?? 0) / totalWeight) * masterSyllables.length,
    )
    if (i === originalCapsules.length - 1 || totalWeight === 0) {
      charSyllableCount = masterSyllables.length - syllableIndex
    }

    charSyllableCount = Math.max(1, charSyllableCount)
    if (i < originalCapsules.length - 1) {
      const remainingWeight = charWeights.slice(i + 1).reduce((a, b) => a + b, 0)
      if (remainingWeight > 0) {
        charSyllableCount = Math.min(charSyllableCount, masterSyllables.length - syllableIndex - 1)
      }
    }

    const charSyllables = masterSyllables.slice(syllableIndex, syllableIndex + charSyllableCount)
    syllableIndex += charSyllableCount
    results.push(charSyllables.join('').trim())
  }

  return results
}

function detectLanguage(text: string): PhoneticLanguage {
  // Japanese: Contains Hiragana or Katakana
  if (/[\u3040-\u309F\u30A0-\u30FF]/.test(text)) return 'ja'

  // Korean: Contains Hangul
  if (/[\uAC00-\uD7AF]/.test(text)) return 'ko'

  // Chinese: Contains Hanzi (and we assume it's Chinese if no Japanese indicators found)
  if (/[\u4E00-\u9FA5]/.test(text)) return 'zh'

  return 'auto'
}
