// Languages offered for translation, with each provider's own code where it differs

export interface TranslateLanguage {
  code: string
  name: string
  /** DeepL's code, if DeepL can translate into it */
  deepl?: string
  microsoft?: string
  libre?: string
}

export const LANGUAGES: TranslateLanguage[] = [
  { code: 'en', name: 'English', deepl: 'EN-US' },
  { code: 'es', name: 'Spanish', deepl: 'ES' },
  { code: 'pt', name: 'Portuguese (Brazil)', deepl: 'PT-BR' },
  { code: 'fr', name: 'French', deepl: 'FR' },
  { code: 'de', name: 'German', deepl: 'DE' },
  { code: 'it', name: 'Italian', deepl: 'IT' },
  { code: 'nl', name: 'Dutch', deepl: 'NL' },
  { code: 'ja', name: 'Japanese', deepl: 'JA' },
  { code: 'ko', name: 'Korean', deepl: 'KO' },
  {
    code: 'zh-CN',
    name: 'Chinese (Simplified)',
    deepl: 'ZH-HANS',
    microsoft: 'zh-Hans',
    libre: 'zh',
  },
  {
    code: 'zh-TW',
    name: 'Chinese (Traditional)',
    deepl: 'ZH-HANT',
    microsoft: 'zh-Hant',
    libre: 'zt',
  },
  { code: 'ru', name: 'Russian', deepl: 'RU' },
  { code: 'uk', name: 'Ukrainian', deepl: 'UK' },
  { code: 'pl', name: 'Polish', deepl: 'PL' },
  { code: 'tr', name: 'Turkish', deepl: 'TR' },
  { code: 'ar', name: 'Arabic', deepl: 'AR' },
  { code: 'he', name: 'Hebrew', deepl: 'HE' },
  { code: 'hi', name: 'Hindi' },
  { code: 'id', name: 'Indonesian', deepl: 'ID' },
  { code: 'ms', name: 'Malay' },
  { code: 'tl', name: 'Filipino', microsoft: 'fil' },
  { code: 'vi', name: 'Vietnamese', deepl: 'VI' },
  { code: 'th', name: 'Thai', deepl: 'TH' },
  { code: 'el', name: 'Greek', deepl: 'EL' },
  { code: 'sv', name: 'Swedish', deepl: 'SV' },
  { code: 'no', name: 'Norwegian', deepl: 'NB', microsoft: 'nb', libre: 'nb' },
  { code: 'da', name: 'Danish', deepl: 'DA' },
  { code: 'fi', name: 'Finnish', deepl: 'FI' },
  { code: 'cs', name: 'Czech', deepl: 'CS' },
  { code: 'hu', name: 'Hungarian', deepl: 'HU' },
  { code: 'ro', name: 'Romanian', deepl: 'RO' },
]

export const languageByCode = (code: string) => LANGUAGES.find((l) => l.code === code)

/** DeepL's source codes are the bare language (EN, PT, ZH) */
export const deeplSource = (code: string) =>
  languageByCode(code)?.deepl?.split('-')[0] ?? code.split('-')[0]!.toUpperCase()
