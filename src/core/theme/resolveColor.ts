import { type Ref, ref, watch } from 'vue'

import { usePrefStore } from '@states/stores'

import { useEffectiveDark } from '.'

export type Rgb = [number, number, number]

let probe: HTMLElement | null = null
let pixel: CanvasRenderingContext2D | null = null

/**
 * The colour a CSS value ends up as, in RGB. Styles write colours in many ways (light-dark(),
 * var(), color-mix(), oklch() in system24), and the browser may report them in a form that
 * is not rgb(); painting one pixel with it turns any of them into plain red, green and blue.
 */
export function resolveColor(cssColor: string, fallback: Rgb = [128, 128, 128]): Rgb {
  if (!probe) {
    probe = document.createElement('span')
    probe.style.display = 'none'
    document.body.append(probe)
  }
  probe.style.color = ''
  probe.style.color = cssColor
  const computed = getComputedStyle(probe).color
  pixel ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!pixel || !computed) return fallback
  pixel.clearRect(0, 0, 1, 1)
  pixel.fillStyle = '#000'
  pixel.fillStyle = computed
  pixel.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = pixel.getImageData(0, 0, 1, 1).data
  return a ? [r!, g!, b!] : fallback
}

export const rgbCss = (c: Rgb) => `rgb(${c[0]},${c[1]},${c[2]})`

/**
 * Goes up by one after the page's colours change (style, accent, custom accent, light or
 * dark), once the new colours are in the page. Canvases watch it to repaint.
 */
export function useThemeColorVersion(): Ref<number> {
  const prefStore = usePrefStore()
  const isDark = useEffectiveDark()
  const version = ref(0)
  watch(
    [
      () => prefStore.themeAccent,
      () => prefStore.themeCustomAccent,
      () => prefStore.themeStyle,
      isDark,
    ],
    // The theme writes its variables in a watcher too; wait for the page to draw them
    () => requestAnimationFrame(() => requestAnimationFrame(() => version.value++)),
  )
  return version
}
