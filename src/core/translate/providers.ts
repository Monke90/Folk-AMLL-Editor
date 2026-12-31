// Translation providers. Each takes a batch of lyric lines and returns one translation per
// line, in order. Keys are the user's own and go straight to the provider from the browser,
// except DeepL, which doesn't answer browsers and goes through Folk's own proxy.
import { DEFAULT_CORS_PROXY } from '@core/spotmatch/engine'

import { usePrefStore } from '@states/stores'

import { deeplSource, languageByCode } from './languages'

export type ProviderId =
  | 'google'
  | 'googleCloud'
  | 'deepl'
  | 'microsoft'
  | 'libre'
  | 'claude'
  | 'openai'
  | 'gemini'

export interface TranslateJob {
  lines: string[]
  /** 'auto' or a language code from LANGUAGES */
  from: string
  to: string
  key: string
  /** Model name (AI providers), region (Microsoft) or server address (LibreTranslate) */
  option: string
  song: { title: string; artist: string }
  signal?: AbortSignal
}

export interface Provider {
  id: ProviderId
  name: string
  key: 'none' | 'required' | 'optional'
  /** Where to get a key */
  keyUrl?: string
  /** What the extra option field is for, and its default */
  option?: { label: 'model' | 'region' | 'server'; default: string; choices?: string[] }
  /** Reads whole songs at once, for context */
  ai?: boolean
  /** Lines sent per request */
  batch: number
  translate(job: TranslateJob): Promise<string[]>
}

export class TranslateError extends Error {
  constructor(
    message: string,
    public kind: 'key' | 'network' | 'provider' = 'provider',
  ) {
    super(message)
  }
}

const languageName = (code: string) => languageByCode(code)?.name ?? code

async function readJson(res: Response, provider: string): Promise<unknown> {
  const text = await res.text()
  if (res.status === 401 || res.status === 403)
    throw new TranslateError(`${provider} didn't accept the key (${res.status})`, 'key')
  if (!res.ok) throw new TranslateError(`${provider} answered ${res.status}: ${text.slice(0, 200)}`)
  try {
    return JSON.parse(text)
  } catch {
    throw new TranslateError(`${provider} sent something that isn't JSON`)
  }
}

/** Tries the address directly, then through the CORS proxy */
async function fetchWithProxy(url: string, signal?: AbortSignal): Promise<Response> {
  try {
    const res = await fetch(url, { signal })
    if (res.ok) return res
  } catch (e) {
    if (signal?.aborted) throw e
  }
  const proxy = usePrefStore().spotMatchProxy.trim() || DEFAULT_CORS_PROXY
  try {
    return await fetch(proxy + encodeURIComponent(url), { signal })
  } catch {
    throw new TranslateError("Couldn't reach Google Translate", 'network')
  }
}

const google: Provider = {
  id: 'google',
  name: 'Google Translate (free)',
  key: 'none',
  batch: 40,
  async translate(job) {
    // Lines go as one text so each is translated with its neighbours; one per line comes back
    const q = job.lines.join('\n')
    const url =
      'https://translate.googleapis.com/translate_a/single?client=gtx&dt=t' +
      `&sl=${job.from === 'auto' ? 'auto' : job.from}&tl=${job.to}&q=${encodeURIComponent(q)}`
    const data = (await readJson(await fetchWithProxy(url, job.signal), 'Google')) as unknown[][]
    const text = (data?.[0] ?? [])
      .map((seg) => (Array.isArray(seg) ? String(seg[0] ?? '') : ''))
      .join('')
    const out = text.split('\n')
    if (out.length === job.lines.length) return out.map((s) => s.trim())
    // The line breaks got lost: one line at a time instead
    const each: string[] = []
    for (const line of job.lines) each.push(...(await google.translate({ ...job, lines: [line] })))
    return each
  },
}

const googleCloud: Provider = {
  id: 'googleCloud',
  name: 'Google Cloud Translation',
  key: 'required',
  keyUrl: 'https://console.cloud.google.com/apis/credentials',
  batch: 100,
  async translate(job) {
    const res = await fetch(
      `https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(job.key)}`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          q: job.lines,
          target: job.to,
          ...(job.from !== 'auto' && { source: job.from }),
          format: 'text',
        }),
        signal: job.signal,
      },
    )
    const data = (await readJson(res, 'Google Cloud')) as {
      data?: { translations?: { translatedText: string }[] }
    }
    return (data.data?.translations ?? []).map((t) => t.translatedText)
  },
}

const DEEPL_PROXY = DEFAULT_CORS_PROXY.replace('/api/spotmatch?url=', '/api/translate?url=')
const deepl: Provider = {
  id: 'deepl',
  name: 'DeepL',
  key: 'required',
  keyUrl: 'https://www.deepl.com/your-account/keys',
  batch: 50,
  async translate(job) {
    const target = languageByCode(job.to)?.deepl
    if (!target) throw new TranslateError(`DeepL can't translate into ${languageName(job.to)}`)
    const host = job.key.trim().endsWith(':fx') ? 'api-free.deepl.com' : 'api.deepl.com'
    const res = await fetch(DEEPL_PROXY + encodeURIComponent(`https://${host}/v2/translate`), {
      method: 'POST',
      headers: {
        authorization: `DeepL-Auth-Key ${job.key.trim()}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        text: job.lines,
        target_lang: target,
        ...(job.from !== 'auto' && { source_lang: deeplSource(job.from) }),
        preserve_formatting: true,
      }),
      signal: job.signal,
    }).catch(() => {
      throw new TranslateError("Couldn't reach DeepL", 'network')
    })
    const data = (await readJson(res, 'DeepL')) as { translations?: { text: string }[] }
    return (data.translations ?? []).map((t) => t.text)
  },
}

const microsoft: Provider = {
  id: 'microsoft',
  name: 'Microsoft Translator',
  key: 'required',
  keyUrl: 'https://portal.azure.com/#create/Microsoft.CognitiveServicesTextTranslation',
  option: { label: 'region', default: 'global' },
  batch: 100,
  async translate(job) {
    const code = (c: string) => languageByCode(c)?.microsoft ?? c
    const params = new URLSearchParams({ 'api-version': '3.0', to: code(job.to) })
    if (job.from !== 'auto') params.set('from', code(job.from))
    const headers: Record<string, string> = {
      'Ocp-Apim-Subscription-Key': job.key.trim(),
      'content-type': 'application/json',
    }
    if (job.option.trim() && job.option.trim() !== 'global')
      headers['Ocp-Apim-Subscription-Region'] = job.option.trim()
    const res = await fetch(`https://api.cognitive.microsofttranslator.com/translate?${params}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(job.lines.map((Text) => ({ Text }))),
      signal: job.signal,
    })
    const data = (await readJson(res, 'Microsoft')) as { translations: { text: string }[] }[]
    return data.map((d) => d.translations[0]?.text ?? '')
  },
}

const libre: Provider = {
  id: 'libre',
  name: 'LibreTranslate',
  key: 'optional',
  keyUrl: 'https://portal.libretranslate.com',
  option: { label: 'server', default: 'https://libretranslate.com' },
  batch: 50,
  async translate(job) {
    const code = (c: string) => languageByCode(c)?.libre ?? c.split('-')[0]!
    const server = (job.option.trim() || 'https://libretranslate.com').replace(/\/+$/, '')
    const res = await fetch(`${server}/translate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        q: job.lines,
        source: job.from === 'auto' ? 'auto' : code(job.from),
        target: code(job.to),
        format: 'text',
        ...(job.key.trim() && { api_key: job.key.trim() }),
      }),
      signal: job.signal,
    }).catch(() => {
      throw new TranslateError(`Couldn't reach ${server}`, 'network')
    })
    const data = (await readJson(res, 'LibreTranslate')) as { translatedText: string | string[] }
    return Array.isArray(data.translatedText) ? data.translatedText : [data.translatedText]
  },
}

// --- AI translators: the whole song at once, so repeated lines and context stay consistent ---

const lyricPrompt = (job: TranslateJob) => {
  const song = [job.song.title, job.song.artist].filter(Boolean).join(' by ')
  return [
    `Translate these song lyrics${song ? ` (${song})` : ''} ` +
      `${job.from === 'auto' ? '' : `from ${languageName(job.from)} `}into ${languageName(job.to)}.`,
    'Translate line by line: give exactly one translation for each numbered line, in the same order, ' +
      'and never merge or split lines. Keep the meaning, tone and imagery, in natural wording a fan ' +
      'would write. Translate repeated lines the same way each time. Keep names as they are, leave ' +
      'words already in the target language unchanged, and keep parentheses around background ' +
      'vocals. Give only the translations, with no notes.',
    '',
    job.lines.map((l, i) => `${i + 1}. ${l}`).join('\n'),
  ].join('\n')
}

const LINES_SCHEMA = {
  type: 'object',
  properties: { lines: { type: 'array', items: { type: 'string' } } },
  required: ['lines'],
  additionalProperties: false,
} as const

function readLines(text: string, provider: string): string[] {
  try {
    const parsed = JSON.parse(text) as { lines?: unknown }
    if (Array.isArray(parsed.lines)) return parsed.lines.map(String)
  } catch {
    /* falls through */
  }
  throw new TranslateError(`${provider} didn't send the translations back as asked`)
}

const claude: Provider = {
  id: 'claude',
  name: 'Claude (Anthropic)',
  key: 'required',
  keyUrl: 'https://platform.claude.com/settings/keys',
  option: {
    label: 'model',
    default: 'claude-opus-5-6',
    choices: ['claude-opus-5-6', 'claude-sonnet-5-6', 'claude-haiku-5-5'],
  },
  ai: true,
  batch: 200,
  async translate(job) {
    const { default: Anthropic } = await import('@anthropic-ai/sdk')
    // The key is the user's own and stays in their browser
    const client = new Anthropic({ apiKey: job.key.trim(), dangerouslyAllowBrowser: true })
    const model = job.option.trim() || 'claude-opus-5-6'
    let response
    try {
      response = await client.beta.messages.create(
        {
          model,
          max_tokens: 16000,
          betas: ['server-side-fallback-2026-07-01'],
          // If the model declines, the API retries on a suitable fallback model
          ...(model.startsWith('claude-haiku') ? {} : { fallbacks: 'default' as const }),
          output_config: {
            effort: 'medium',
            format: { type: 'json_schema', schema: LINES_SCHEMA },
          },
          messages: [{ role: 'user', content: lyricPrompt(job) }],
        },
        { signal: job.signal },
      )
    } catch (e) {
      if (
        e instanceof Anthropic.AuthenticationError ||
        e instanceof Anthropic.PermissionDeniedError
      )
        throw new TranslateError("Anthropic didn't accept the key", 'key')
      if (e instanceof Anthropic.RateLimitError)
        throw new TranslateError('Anthropic says too many requests; try again in a minute')
      if (e instanceof Anthropic.APIError)
        throw new TranslateError(`Anthropic answered ${e.status}: ${e.message}`)
      throw e
    }
    if (response.stop_reason === 'refusal')
      throw new TranslateError('Claude declined to translate these lyrics')
    if (response.stop_reason === 'max_tokens')
      throw new TranslateError('The song is too long to translate in one go')
    if (response.stop_reason !== 'end_turn')
      throw new TranslateError(`Claude stopped early (${response.stop_reason})`)
    const text = response.content.map((b) => (b.type === 'text' ? b.text : '')).join('')
    return readLines(text, 'Claude')
  },
}

const openai: Provider = {
  id: 'openai',
  name: 'OpenAI',
  key: 'required',
  keyUrl: 'https://platform.openai.com/api-keys',
  option: { label: 'model', default: 'gpt-4o-mini' },
  ai: true,
  batch: 200,
  async translate(job) {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { authorization: `Bearer ${job.key.trim()}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: job.option.trim() || 'gpt-4o-mini',
        messages: [{ role: 'user', content: lyricPrompt(job) }],
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'translations', strict: true, schema: LINES_SCHEMA },
        },
      }),
      signal: job.signal,
    })
    const data = (await readJson(res, 'OpenAI')) as {
      choices?: { message?: { content?: string; refusal?: string } }[]
    }
    const message = data.choices?.[0]?.message
    if (message?.refusal) throw new TranslateError('OpenAI declined to translate these lyrics')
    return readLines(message?.content ?? '', 'OpenAI')
  },
}

const gemini: Provider = {
  id: 'gemini',
  name: 'Google Gemini',
  key: 'required',
  keyUrl: 'https://aistudio.google.com/apikey',
  option: { label: 'model', default: 'gemini-2.5-flash' },
  ai: true,
  batch: 200,
  async translate(job) {
    const model = encodeURIComponent(job.option.trim() || 'gemini-2.5-flash')
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: { 'x-goog-api-key': job.key.trim(), 'content-type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: lyricPrompt(job) }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'OBJECT',
              properties: { lines: { type: 'ARRAY', items: { type: 'STRING' } } },
              required: ['lines'],
            },
          },
        }),
        signal: job.signal,
      },
    )
    const data = (await readJson(res, 'Gemini')) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[]
    }
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
    return readLines(text, 'Gemini')
  },
}

export const PROVIDERS: Provider[] = [
  google,
  deepl,
  googleCloud,
  microsoft,
  libre,
  claude,
  openai,
  gemini,
]
export const providerById = (id: ProviderId) => PROVIDERS.find((p) => p.id === id) ?? google
