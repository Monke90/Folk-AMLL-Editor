import chalk from 'chalk'
import { join } from 'node:path'
import { Plugin, normalizePath } from 'vite'
import { viteStaticCopy } from 'vite-plugin-static-copy'

import { injectToHead } from '../shared'

const INJECT_HEAD = /* html */ `
  <script src="coi-serviceworker.min.js" defer></script>
`

// credentialless, not require-corp: it still isolates the page for the spectrogram's threads
// on Chromium and Firefox, but lets covers and other images from sites that send no
// Cross-Origin-Resource-Policy load (they are fetched without cookies). Safari ignores it;
// the spectrogram then draws without threads.
const COI_HEADERS = `
/*
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: credentialless
`

export function coiPlugin() {
  if (!process.env.VITE_COI_WORKAROUND) return [coiHeaderPlugin(), coiBuildHeaderPlugin()]
  return coiServiceWorkerPlugin()
}

function coiHeaderPlugin(): Plugin {
  return {
    name: 'vite-plugin-coi-dev-headers',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((_req, res, next) => {
        res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
        res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless')
        next()
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((_req, res, next) => {
        res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
        res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless')
        next()
      })
    },
  }
}

function coiBuildHeaderPlugin(): Plugin {
  return {
    name: 'vite-plugin-coi-build-headers',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: '_headers',
        source: COI_HEADERS.trim(),
      })
    },
  }
}

function coiServiceWorkerPlugin() {
  console.log(chalk.yellow('Using COI Service Worker workaround\n'))
  const injectHeadPlugin = {
    name: 'vite-plugin-coi-serviceworker-inject-head',
    transformIndexHtml(html: string) {
      return injectToHead(html, INJECT_HEAD)
    },
  }
  const staticCopyPlugins = viteStaticCopy({
    targets: [
      {
        src: [normalizePath(join(__dirname, 'coi-serviceworker.min.js'))],
        dest: '.',
      },
    ],
  })
  return [injectHeadPlugin, staticCopyPlugins]
}
