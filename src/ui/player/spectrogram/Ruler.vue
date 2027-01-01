<template>
  <canvas class="spectrogram-ruler" ref="canvasEl"></canvas>
</template>

<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, useTemplateRef, watch } from 'vue'

import { useEffectiveDark } from '@core/theme'

import { ms2strShort } from '@utils/formatTime'

const props = defineProps<{
  zoom: number
  scrollLeft: number
  duration: number
  width: number
  /** Hang the ticks from the top edge instead of standing on the bottom edge */
  flip?: boolean
}>()

const RULER_HEIGHT = 30
const TICK_INTERVALS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600]

function getTickInterval(zoom: number) {
  const minPxPerTick = 50
  const minSecondsPerTick = minPxPerTick / zoom
  const majorInterval =
    TICK_INTERVALS.find((i) => i >= minSecondsPerTick) || TICK_INTERVALS[TICK_INTERVALS.length - 1]!
  const ratio = majorInterval > 2 ? 5 : 2
  return {
    major: majorInterval,
    ratio,
    minor: majorInterval / ratio,
  }
}

const canvasEl = useTemplateRef('canvasEl')

const isDark = useEffectiveDark()
const textOpacity = 0.5
const markOpacity = 0.3
const markFontSize = 12
const textOffsetY = 13
const flippedTextY = 22
const majorMarkHeight = 8
const minorMarkHeight = 5
const strokeWidth = 1
const giveColor = (opacity: number) => {
  return isDark.value ? `rgba(255, 255, 255, ${opacity})` : `rgba(0, 0, 0, ${opacity})`
}

let canvasReady = false
let fontFamily = ''
let revokeListeners: (() => void) | null = null

onMounted(async () => {
  await document.fonts.ready
  if (!canvasEl.value) return
  fontFamily = getComputedStyle(canvasEl.value).fontFamily
  canvasReady = true
  nextTick(() => drawRuler())

  const mq = matchMedia(`(resolution: ${devicePixelRatio}dppx)`)
  mq.addEventListener('change', drawRuler)
  revokeListeners = () => {
    mq.removeEventListener('change', drawRuler)
  }
})
onUnmounted(() => revokeListeners?.())
// Drawn once per frame at most, however many scroll steps arrive in it
let frame = 0
onUnmounted(() => cancelAnimationFrame(frame))
watch(
  [() => props.scrollLeft, () => props.zoom, () => props.duration, () => props.width, isDark],
  () => {
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      drawRuler()
    })
  },
)

let cachedDPR = -1
let cachedWidth = -1
let cachedDark: boolean | null = null
let offscreen: OffscreenCanvas | null = null
function drawRuler() {
  if (!canvasReady) return
  const canvas = canvasEl.value
  // Before the panel has a size there is nothing to draw, and copying an empty canvas throws
  if (!canvas || props.width <= 0) return
  const dpr = window.devicePixelRatio || 1
  const width = props.width * dpr
  const height = RULER_HEIGHT * dpr
  const lineWidth = Math.ceil(strokeWidth * dpr)

  const target = canvas.getContext('2d')
  if (!target) return
  const dark = isDark.value
  if (!offscreen || cachedDPR !== dpr || cachedWidth !== props.width || cachedDark !== dark) {
    canvas.style.width = `${props.width}px`
    canvas.style.height = `${RULER_HEIGHT}px`
    canvas.width = width
    canvas.height = height
    // Text is drawn on a canvas outside the page, then copied over: drawing text on a canvas
    // in the page makes the browser bring the page's styles up to date first, which stuttered
    // while new spectrogram tiles were being added
    offscreen = new OffscreenCanvas(width, height)
    cachedDPR = dpr
    cachedWidth = props.width
    cachedDark = dark
    const ctx = offscreen.getContext('2d')!
    // Resizing resets the drawing state. Setting the font makes the browser work out the
    // page's styles, so it is only set here, not on every frame.
    ctx.fillStyle = giveColor(textOpacity)
    ctx.strokeStyle = giveColor(markOpacity)
    ctx.textAlign = 'center'
    // The default ('inherit') makes every label look up the page's styles
    ctx.direction = 'ltr'
    ctx.font = `${markFontSize * dpr}px ${fontFamily}`
    ctx.lineWidth = lineWidth
  }

  const ctx = offscreen.getContext('2d')!
  ctx.clearRect(0, 0, width, height)

  const { major, minor, ratio } = getTickInterval(props.zoom)

  const startTime = props.scrollLeft / props.zoom
  const endTime = (props.scrollLeft + props.width) / props.zoom
  const firstMajorTick = Math.floor(startTime / major) * major
  const minorTimes: number[] = []
  const majorTimes: number[] = []
  for (let t = firstMajorTick; t <= endTime + major; t += major) {
    majorTimes.push(t)
    for (let i = 1; i < ratio; i++) minorTimes.push(t + i * minor)
  }

  ctx.beginPath()
  for (const time of majorTimes) {
    if (time < 0 || time > props.duration) continue
    const x = (time * props.zoom - props.scrollLeft) * dpr
    ctx.moveTo(x, props.flip ? 0 : height - majorMarkHeight * dpr)
    ctx.lineTo(x, props.flip ? majorMarkHeight * dpr : height)
    const label = ms2strShort(Math.round(time * 1000))
    ctx.fillText(label, x, props.flip ? flippedTextY * dpr : height - textOffsetY * dpr)
  }
  ctx.stroke()
  ctx.beginPath()
  for (const time of minorTimes) {
    const x = (time * props.zoom - props.scrollLeft) * dpr
    ctx.moveTo(x, props.flip ? 0 : height - minorMarkHeight * dpr)
    ctx.lineTo(x, props.flip ? minorMarkHeight * dpr : height)
  }
  ctx.stroke()
  target.clearRect(0, 0, width, height)
  target.drawImage(offscreen, 0, 0)
}
</script>
