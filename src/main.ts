import { t } from '@i18n'
import FloatingVue from 'floating-vue'
import { createPinia } from 'pinia'
import { createApp } from 'vue'

import { makePrimeColorSet } from '@utils/makePrimeColorSet'

import { definePreset } from '@primeuix/themes'
import Aura from '@primeuix/themes/aura'
import App from '@ui/App.vue'
import PrimeVue from 'primevue/config'
import ConfirmationService from 'primevue/confirmationservice'
import FocusTrap from 'primevue/focustrap'
import KeyFilter from 'primevue/keyfilter'
import ToastService from 'primevue/toastservice'

import '@assets/fonts/index.scss'
// Fonts of the system24 and Cyberpunk styles; a file downloads only once a style uses it
import '@fontsource/dm-mono/400.css'
import '@fontsource/dm-mono/500.css'
import '@fontsource/rajdhani/500.css'
import '@fontsource/rajdhani/600.css'
import '@fontsource/rajdhani/700.css'
import '@fontsource/share-tech-mono/400.css'
import '@mdi/font/css/materialdesignicons.css'
import '@ui/styles/common.scss'
import '@ui/styles/cyberpunk.scss'
import '@ui/styles/glass.scss'
import '@ui/styles/menus.scss'
import '@ui/styles/redesign.scss'
import '@ui/styles/rewrites.scss'
import '@ui/styles/segmented.scss'
import '@ui/styles/surfaces.scss'
import '@ui/styles/system24.scss'
import '@ui/styles/themes.scss'
import 'floating-vue/dist/style.css'
import 'primeicons/primeicons.css'

console.log(t.consoleArt())

const app = createApp(App)

app.use(createPinia())

const primaryColorToken = __APP_IS_BETA__ ? 'orange' : 'emerald'

app.use(PrimeVue, {
  theme: {
    preset: definePreset(Aura, {
      semantic: {
        primary: makePrimeColorSet(primaryColorToken),
        colorScheme: { light: { content: { background: '{surface.50}' } } },
      },
    }),
    options: {
      darkModeSelector: '.app-dark',
    },
  },
})
app.directive('focustrap', FocusTrap)
app.directive('keyfilter', KeyFilter)
app.use(ToastService)
app.use(ConfirmationService)

app.use(FloatingVue, {
  themes: {
    tooltip: {
      triggers: ['hover', 'focus'],
      delay: {
        show: 750,
        hide: 0,
      },
    },
  },
})

app.mount('#app')

// For the desktop smoke test in CI only (scripts/desktop-smoke.cjs), which sets this flag
if (localStorage.getItem('folk-smoke') === '1')
  void import('@core/audio').then(({ audioEngine }) => {
    ;(window as unknown as { __folkSmoke: object }).__folkSmoke = { audioEngine }
  })
