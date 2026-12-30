import { t } from '@i18n'

const tt = t.sidebar.metadata.templates.amll

/** A platform ID field: its icon, a link to open it and a check of its format */
export interface IdField {
  key: string
  label: string
  icon: string
  url?: (value: string) => string
  check?: (value: string) => boolean
  hint?: string
}

const numeric = (v: string) => /^\d+$/.test(v)
const alphanumeric = (v: string) => /^[a-zA-Z0-9]+$/.test(v)

// Icons, links and checks after bob's TTML-Editor metadata editor (AGPL-3.0)
export const idFields: IdField[] = [
  {
    key: 'spotifyId',
    label: tt.spotifyId(),
    icon: 'mdi mdi-spotify',
    url: (v) => `https://open.spotify.com/track/${v}`,
    check: (v) => /^[a-zA-Z0-9]{22}$/.test(v),
    hint: t.sidebar.metadata.checks.spotify(),
  },
  {
    key: 'appleMusicId',
    label: tt.appleMusicId(),
    icon: 'mdi mdi-apple',
    url: (v) => `https://music.apple.com/song/${v}`,
    check: numeric,
    hint: t.sidebar.metadata.checks.numeric(),
  },
  {
    key: 'isrc',
    label: tt.isrc(),
    icon: 'mdi mdi-barcode',
    url: (v) => `https://isrcsearch.ifpi.org/?tab=%22code%22&isrcCode=%22${v}%22`,
    check: (v) => /^[A-Z]{2}-?[A-Z0-9]{3}-?\d{2}-?\d{5}$/.test(v),
    hint: t.sidebar.metadata.checks.isrc(),
  },
  {
    key: 'ncmMusicId',
    label: tt.ncmMusicId(),
    icon: 'mdi mdi-music-circle-outline',
    url: (v) => `https://music.163.com/#/song?id=${v}`,
    check: numeric,
    hint: t.sidebar.metadata.checks.numeric(),
  },
  {
    key: 'qqMusicId',
    label: tt.qqMusicId(),
    icon: 'mdi mdi-music-box-outline',
    url: (v) => `https://y.qq.com/n/ryqq/songDetail/${v}`,
    check: alphanumeric,
    hint: t.sidebar.metadata.checks.alphanumeric(),
  },
  {
    key: 'ttmlAuthorGithubLogin',
    label: tt.ttmlAuthorGithubLogin(),
    icon: 'mdi mdi-github',
    url: (v) => `https://github.com/${v}`,
    check: (v) => /^(?!.*--)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(v),
    hint: t.sidebar.metadata.checks.github(),
  },
  {
    key: 'ttmlAuthorGithub',
    label: tt.ttmlAuthorGithub(),
    icon: 'mdi mdi-identifier',
    check: numeric,
    hint: t.sidebar.metadata.checks.numeric(),
  },
]

/** Fields with their own place in the panel; everything else is listed under Other fields */
export const mainFieldKeys = new Set([
  'musicName',
  'artists',
  'album',
  'songwriters',
  ...idFields.map((f) => f.key),
])
