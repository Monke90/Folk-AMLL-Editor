// The translate tool's choices and the user's keys, kept in this browser only
import { useLocalStorage } from '@vueuse/core'

import type { ProviderId } from './providers'

export const translateKeys = useLocalStorage<Partial<Record<ProviderId, string>>>(
  'folk-translate-keys',
  {},
)
export const translateOptions = useLocalStorage<Partial<Record<ProviderId, string>>>(
  'folk-translate-options',
  {},
)
export const translateChoice = useLocalStorage('folk-translate-choice', {
  provider: 'google' as ProviderId,
  from: 'auto',
  to: 'en',
  scope: 'all' as 'all' | 'selected' | 'empty',
})
