// Japanese split with a dictionary, as the Spicy TTML tool does: by word (君|の|名前|を|呼んで|いた),
// or by sound inside each word, where a sound keeps its long vowel, small っ, ん and the second
// vowel of ai/ei/oi with it (koo|hii, is|sho, kai). The dictionary loads on first use; without
// it the basic character split is used.
import { type JapaneseWord, analyzeJapanese } from '@core/romanize/japanese'
import { kanaToRomaji, splitMorae } from '@core/romanize/kana'

import type { Syllabify as SL } from '../types'
import { japaneseSplit } from './japanese'

/** Whether a sound belongs to the one before it rather than starting a new one */
function leansBack(mora: string, before: string): boolean {
  if (mora === 'ッ' || mora === 'ン' || mora === 'ー') return true
  const vowel = kanaToRomaji(before).match(/[aeiou]$/)?.[0]
  if (!vowel) return false
  const own = kanaToRomaji(mora)
  if (own === 'i') return 'aeio'.includes(vowel) // kai, sei, koi, kii
  if (own === 'u') return vowel === 'o' || vowel === 'u' // tou, kuu
  return own === vowel // kaa, kee, koo
}

const isPunct = (c: string) => /^[^\p{L}\p{N}\s]$/u.test(c)

/** A word's parts, one per sound; characters with no sound of their own join the one before */
function soundsOf(word: JapaneseWord): string[] {
  const parts: string[] = []
  let lastMora = ''
  for (const { char, kana } of word.chars) {
    const morae = splitMorae(kana)
    const first = morae[0]
    const joins =
      parts.length > 0 &&
      (!first || isPunct(char) || (lastMora !== '' && leansBack(first, lastMora)))
    if (joins) parts[parts.length - 1] += char
    else parts.push(char)
    if (morae.length) lastMora = morae.at(-1)!
  }
  return parts
}

/** Joins punctuation onto the part before it, and keeps spaces as parts of their own */
function tidy(parts: string[]): string[] {
  const out: string[] = []
  for (const p of parts) {
    if (out.length && /^[^\p{L}\p{N}\s]+$/u.test(p) && !/^\s+$/.test(out.at(-1)!))
      out[out.length - 1] += p
    else out.push(p)
  }
  return out
}

/** Applies the user's rules: a matching word is split exactly where the rule says */
function applyRules(line: string, parts: string[], rules: readonly Readonly<SL.Rewrite>[]) {
  if (!rules.length) return parts
  const cuts = new Set<number>()
  let at = 0
  for (const p of parts) cuts.add((at += p.length))
  for (const rule of rules) {
    if (!rule.target) continue
    for (let s = line.indexOf(rule.target); s >= 0; s = line.indexOf(rule.target, s + 1)) {
      const e = s + rule.target.length
      for (let i = s + 1; i < e; i++) cuts.delete(i)
      cuts.add(s)
      cuts.add(e)
      for (const i of rule.indices) if (i > 0 && i < rule.target.length) cuts.add(s + i)
    }
  }
  const sorted = [...cuts].filter((c) => c > 0).sort((a, b) => a - b)
  const out: string[] = []
  let from = 0
  for (const c of sorted) {
    if (c > from) out.push(line.slice(from, c))
    from = c
  }
  if (from < line.length) out.push(line.slice(from))
  return out
}

async function splitWith(
  strs: string[],
  rules: readonly Readonly<SL.Rewrite>[],
  bySound: boolean,
): Promise<SL.SplittedSyl[][]> {
  const out: SL.SplittedSyl[][] = []
  for (const raw of strs) {
    const line = raw.trim()
    const words = line ? await analyzeJapanese(line) : []
    if (words === null) return japaneseSplit(strs, [...rules])
    const parts: string[] = []
    for (const w of words) {
      const own = w.plain || !bySound ? [w.text] : soundsOf(w)
      // ん, っ and ー can't start a sound: one opening a word joins the last sound before it
      const prev = parts.at(-1)
      if (bySound && !w.plain && prev && !/\s$/.test(prev) && /^[んンっッー]/.test(own[0]!))
        parts[parts.length - 1] += own.shift()!
      parts.push(...own)
    }
    out.push(applyRules(line, tidy(parts), rules))
  }
  return out
}

export const japaneseWordSplit: SL.Splitter = (strs, rules) => splitWith(strs, rules, false)
export const japaneseSoundSplit: SL.Splitter = (strs, rules) => splitWith(strs, rules, true)
