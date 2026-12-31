<template>
  <Ruler
    :zoom="ctx.zoom.value"
    :scroll-left="ctx.scrollLeft.value"
    :duration="audioEngine.lengthComputed.value / 1000"
    :width="props.width"
    flip
  />
</template>

<script setup lang="ts">
// The time ruler under the spectrogram. Its own component so that scrolling redraws only the
// ruler, not the whole spectrogram panel and its toolbar.
import { audioEngine } from '@core/audio'
import { useSpectrogramContext } from '@core/spectrogram/SpectrogramContext'

import Ruler from './Ruler.vue'

const props = defineProps<{ width: number }>()
const ctx = useSpectrogramContext()
</script>
