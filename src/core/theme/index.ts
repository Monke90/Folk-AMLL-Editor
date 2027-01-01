import { usePreferredDark } from '@vueuse/core'
import { computed, watchEffect } from 'vue'

import { usePrefStore } from '@states/stores'

import { backdropImage } from './backdrop'

/** 内置的几种基础配色主题，均取自 PrimeVue Aura 预设自带的调色板 */
export const THEME_ACCENTS = ['emerald', 'blue', 'violet', 'rose', 'amber', 'teal'] as const
export type ThemeAccent = (typeof THEME_ACCENTS)[number]

export const THEME_ACCENT_LABELS: Record<ThemeAccent, string> = {
  emerald: 'Emerald',
  blue: 'Ocean Blue',
  violet: 'Violet',
  rose: 'Rose',
  amber: 'Amber',
  teal: 'Teal',
}

export const HEX_RE = /^#[0-9a-f]{6}$/i

/** The accent's main color as CSS, for previews */
export const accentCss = (accent: ThemeAccent | 'custom', custom: string) =>
  accent === 'custom' ? (HEX_RE.test(custom) ? custom : '#e0884a') : `var(--p-${accent}-500)`

/** Styles with their own dark colours, whatever the light/dark setting */
export const DARK_ONLY_STYLES = ['system24', 'cyberpunk'] as const
/** Styles with their own colours in place of the accent */
export const OWN_ACCENT_STYLES = ['cyberpunk'] as const

export function useEffectiveDark() {
  const prefStore = usePrefStore()
  const prefersDark = usePreferredDark()
  return computed(() =>
    (DARK_ONLY_STYLES as readonly string[]).includes(prefStore.themeStyle)
      ? true
      : prefStore.themeMode === 'system'
        ? prefersDark.value
        : prefStore.themeMode === 'dark',
  )
}

export function applyAppTheme() {
  const prefStore = usePrefStore()
  const isDark = useEffectiveDark()

  watchEffect(() => {
    const root = document.documentElement
    root.classList.toggle('app-dark', isDark.value)
    const darkOnly = (DARK_ONLY_STYLES as readonly string[]).includes(prefStore.themeStyle)
    root.style.colorScheme = darkOnly
      ? 'dark'
      : prefStore.themeMode === 'system'
        ? 'light dark'
        : prefStore.themeMode
    root.dataset.style = prefStore.themeStyle
    root.dataset.accent = prefStore.themeAccent
    // A background picture makes the panels see-through (styles/surfaces.scss)
    root.classList.toggle('has-backdrop', !!backdropImage.value)
    root.classList.toggle('liquid-glass', prefStore.themeStyle === 'glass')
    if (prefStore.themeAccent === 'custom' && HEX_RE.test(prefStore.themeCustomAccent))
      root.style.setProperty('--custom-accent', prefStore.themeCustomAccent)
    else root.style.removeProperty('--custom-accent')

    const primaryVars = [
      '--p-primary-color',
      '--p-primary-contrast-color',
      '--p-primary-hover-color',
      '--p-primary-active-color',
    ]
    // A style with its own colours sets these in its stylesheet
    if ((OWN_ACCENT_STYLES as readonly string[]).includes(prefStore.themeStyle)) {
      primaryVars.forEach((v) => root.style.removeProperty(v))
      return
    }
    root.style.setProperty(
      '--p-primary-color',
      'light-dark(var(--p-primary-500), var(--p-primary-400))',
    )
    root.style.setProperty(
      '--p-primary-contrast-color',
      'light-dark(var(--p-surface-0), var(--p-surface-900))',
    )
    root.style.setProperty(
      '--p-primary-hover-color',
      'light-dark(var(--p-primary-600), var(--p-primary-300))',
    )
    root.style.setProperty(
      '--p-primary-active-color',
      'light-dark(var(--p-primary-700), var(--p-primary-200))',
    )
  })
}
