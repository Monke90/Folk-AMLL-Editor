<template>
  <div ref="hostRef" class="amll-bg" />
</template>

<script setup lang="ts">
import { BackgroundRender, MeshGradientRenderer, PixiRenderer } from '@applemusic-like-lyrics/core'
import { onMounted, onUnmounted, useTemplateRef, watch } from 'vue'

// AMLL's own Vue wrapper renders with `display: contents` and cannot take a renderer class
// without a warning, so the background is driven here directly
const props = defineProps<{
  kind: 'mesh' | 'pixi'
  album: string
  fps: number
  flowSpeed: number
  playing: boolean
  hasLyric: boolean
  renderScale: number
}>()

const hostRef = useTemplateRef('hostRef')
let bg: BackgroundRender<MeshGradientRenderer> | BackgroundRender<PixiRenderer> | null = null

function create() {
  bg?.dispose()
  bg =
    props.kind === 'pixi'
      ? BackgroundRender.new(PixiRenderer)
      : BackgroundRender.new(MeshGradientRenderer)
  const canvas = bg.getElement()
  canvas.style.width = canvas.style.height = '100%'
  hostRef.value?.replaceChildren(canvas)
  bg.setFPS(props.fps)
  bg.setFlowSpeed(props.flowSpeed)
  bg.setRenderScale(props.renderScale)
  bg.setHasLyric(props.hasLyric)
  void bg.setAlbum(props.album)
  bg.setStaticMode(!props.playing)
}

onMounted(create)
onUnmounted(() => {
  bg?.dispose()
  bg = null
})
watch(() => props.kind, create)
watch(
  () => props.album,
  (a) => bg?.setAlbum(a),
)
watch(
  () => props.fps,
  (v) => bg?.setFPS(v),
)
watch(
  () => props.flowSpeed,
  (v) => bg?.setFlowSpeed(v),
)
watch(
  () => props.renderScale,
  (v) => bg?.setRenderScale(v),
)
watch(
  () => props.hasLyric,
  (v) => bg?.setHasLyric(v),
)
// Paused, the picture is drawn once and then held: AMLL's own pause() would draw nothing at all
watch(
  () => props.playing,
  (v) => bg?.setStaticMode(!v),
)
</script>

<style lang="scss">
.amll-bg {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
</style>
