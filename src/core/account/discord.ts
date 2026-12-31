// Discord sign-in, used to keep the TTML checklist in sync between devices.
//
// Discord's "implicit grant": a pop-up asks Discord for a short-lived token with the `identify`
// scope (name and avatar only), and public/discord-callback.html sends it back on a
// BroadcastChannel. The site's Cross-Origin-Opener-Policy cuts window.opener, so a same-origin
// channel is the way back. The token stays in this browser and only goes to Folk's own
// /api/checklist, which checks it with Discord.
import { useStorage } from '@vueuse/core'
import { computed, reactive } from 'vue'

/** The Discord application's client ID, set at build time */
export const DISCORD_CLIENT_ID: string = import.meta.env.VITE_DISCORD_CLIENT_ID ?? ''
export const isDesktopApp = '__TAURI_INTERNALS__' in window
/** Sign-in needs the client ID, and the website (the desktop app has no web address to return to) */
export const discordSignInAvailable = !!DISCORD_CLIENT_ID && !isDesktopApp

export const AUTH_CHANNEL = 'folk-discord-auth'
const STATE_KEY = 'folk:discord-auth-state'
export const CALLBACK_PATH = '/discord-callback.html'

export interface DiscordUser {
  id: string
  name: string
  username: string
  avatarUrl: string
}
interface StoredSession {
  token: string
  expiresAt: number
  user: DiscordUser | null
}

const stored = useStorage<StoredSession | null>('folk:discord-session', null, localStorage, {
  serializer: { read: (v) => (v ? JSON.parse(v) : null), write: (v) => JSON.stringify(v) },
})

export type AccountError = '' | 'popupBlocked' | 'cancelled' | 'failed' | 'expired'
export const account = reactive({
  signingIn: false,
  error: '' as AccountError,
})

export const session = computed(() => {
  const s = stored.value
  return s && s.expiresAt > Date.now() ? s : null
})
export const signedIn = computed(() => !!session.value)
export const currentUser = computed(() => session.value?.user ?? null)

export function setUser(user: DiscordUser) {
  if (stored.value) stored.value = { ...stored.value, user }
}

/** Signs out: forgets the token. The checklist stays in this browser. */
export function signOut(reason: '' | 'expired' = '') {
  stored.value = null
  account.error = reason
}

function randomState() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function authorizeUrl(state: string) {
  const params = new URLSearchParams({
    client_id: DISCORD_CLIENT_ID,
    response_type: 'token',
    redirect_uri: `${location.origin}${CALLBACK_PATH}`,
    scope: 'identify',
    state,
    prompt: 'none',
  })
  return `https://discord.com/oauth2/authorize?${params}`
}

interface AuthResult {
  state?: string
  access_token?: string
  expires_in?: string
  error?: string
}

/** Opens Discord's sign-in pop-up and waits for it. Resolves true when signed in. */
export function signIn(): Promise<boolean> {
  if (!discordSignInAvailable || account.signingIn) return Promise.resolve(false)
  const state = randomState()
  localStorage.setItem(STATE_KEY, state)
  account.error = ''
  const w = 520
  const h = 760
  const popup = window.open(
    authorizeUrl(state),
    'folk-discord-sign-in',
    `popup,width=${w},height=${h},left=${Math.round(screenX + (outerWidth - w) / 2)},top=${Math.round(screenY + (outerHeight - h) / 2)}`,
  )
  if (!popup) {
    account.error = 'popupBlocked'
    return Promise.resolve(false)
  }
  account.signingIn = true
  return new Promise((resolve) => {
    const channel = new BroadcastChannel(AUTH_CHANNEL)
    const finish = (ok: boolean, error: AccountError = '') => {
      channel.close()
      clearInterval(closedTimer)
      account.signingIn = false
      account.error = error
      resolve(ok)
    }
    channel.onmessage = (e: MessageEvent<AuthResult>) => {
      const data = e.data
      if (!data || data.state !== localStorage.getItem(STATE_KEY)) return
      localStorage.removeItem(STATE_KEY)
      if (!data.access_token)
        return finish(false, data.error === 'access_denied' ? 'cancelled' : 'failed')
      const seconds = Number(data.expires_in) || 7 * 24 * 3600
      // Renew a minute early so a request never goes out with a token about to expire
      stored.value = {
        token: data.access_token,
        expiresAt: Date.now() + (seconds - 60) * 1000,
        user: null,
      }
      finish(true)
    }
    // popup.closed can't be read across the opener cut, so give up after ten minutes instead
    const started = Date.now()
    const closedTimer = setInterval(() => {
      if (Date.now() - started > 10 * 60 * 1000) finish(false, 'cancelled')
    }, 2000)
  })
}

/** Stops waiting for a sign-in pop-up the user closed */
export function cancelSignIn() {
  new BroadcastChannel(AUTH_CHANNEL).postMessage({
    state: localStorage.getItem(STATE_KEY),
    error: 'access_denied',
  })
}
