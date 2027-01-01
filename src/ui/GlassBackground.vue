<template>
  <!-- Liquid Glass: the Spicy Lyrics renderer's moving background, behind the whole app -->
  <div class="glass-bg" aria-hidden="true">
    <div
      v-if="backdropImage"
      class="glass-bg-picture"
      :style="{ backgroundImage: `url(${JSON.stringify(backdropImage)})` }"
    ></div>
    <span v-for="n in 5" :key="n" class="glass-blob" :class="`b${n}`"></span>
    <div class="glass-bg-shade"></div>
  </div>
</template>

<script setup lang="ts">
import { backdropImage } from '@core/theme/backdrop'
</script>

<style lang="scss">
// Colours follow the accent, like the Spicy renderer without a cover; a background picture,
// when set, is drawn underneath, heavily blurred like Spicy's cover art.
//
// Five soft blobs each follow their own closed loop at their own speed, so the colours keep
// flowing into each other and never stop or turn back. The blobs are soft gradients rather
// than blurred shapes: only their position changes, which the graphics card moves for free.
.glass-bg {
  position: fixed;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  pointer-events: none;
  background: light-dark(
    color-mix(in srgb, var(--p-primary-100) 70%, #f4f1fb),
    color-mix(in srgb, var(--p-primary-900) 45%, #0d0b18)
  );
  isolation: isolate;
}
.glass-bg-picture {
  position: absolute;
  inset: -10%;
  background-position: center;
  background-size: cover;
  filter: blur(60px) saturate(1.6);
  opacity: 0.85;
}
.glass-blob {
  position: absolute;
  left: 50%;
  top: 50%;
  width: var(--size);
  height: var(--size);
  margin: calc(var(--size) / -2) 0 0 calc(var(--size) / -2);
  border-radius: 50%;
  background: radial-gradient(
    circle at center,
    var(--color) 0%,
    color-mix(in srgb, var(--color) 55%, transparent) 30%,
    transparent 68%
  );
  opacity: var(--alpha, 0.9);
  will-change: transform;
  animation: var(--path) var(--time) linear infinite;
  &.b1 {
    --size: 95vmax;
    --color: color-mix(in srgb, var(--p-primary-400) 80%, transparent);
    --path: glass-loop-1;
    --time: 26s;
  }
  &.b2 {
    --size: 85vmax;
    --color: color-mix(in srgb, var(--p-primary-600) 60%, #7a1f63);
    --path: glass-loop-2;
    --time: 33s;
  }
  &.b3 {
    --size: 70vmax;
    --color: color-mix(in srgb, var(--p-primary-300) 50%, #4f46e5);
    --path: glass-loop-3;
    --time: 29s;
    --alpha: 0.7;
  }
  &.b4 {
    --size: 75vmax;
    --color: color-mix(in srgb, var(--p-primary-500) 55%, #0e7490);
    --path: glass-loop-4;
    --time: 37s;
    --alpha: 0.65;
  }
  &.b5 {
    --size: 55vmax;
    --color: color-mix(in srgb, var(--p-primary-200) 60%, #f472b6);
    --path: glass-loop-5;
    --time: 21s;
    --alpha: 0.55;
  }
}
// Keeps text readable: lighter in the light theme, darker in the dark one
.glass-bg-shade {
  position: absolute;
  inset: 0;
  background: light-dark(rgb(255 255 255 / 0.28), rgb(0 0 0 / 0.2));
}

// Closed loops (the last point is the first), eased between points, so each blob glides
// round and round. Sizes wobble a little, like a drop changing shape.
@keyframes glass-loop-1 {
  0%,
  100% {
    transform: translate3d(-30vw, -25vh, 0) scale(1);
  }
  25% {
    transform: translate3d(5vw, -35vh, 0) scale(1.1);
  }
  50% {
    transform: translate3d(25vw, -5vh, 0) scale(0.95);
  }
  75% {
    transform: translate3d(-10vw, 10vh, 0) scale(1.05);
  }
}
@keyframes glass-loop-2 {
  0%,
  100% {
    transform: translate3d(30vw, 25vh, 0) scale(1);
  }
  33% {
    transform: translate3d(-5vw, 35vh, 0) scale(0.9);
  }
  66% {
    transform: translate3d(-25vw, 5vh, 0) scale(1.1);
  }
}
@keyframes glass-loop-3 {
  0%,
  100% {
    transform: translate3d(25vw, -30vh, 0) scale(1.05);
  }
  25% {
    transform: translate3d(35vw, 10vh, 0) scale(0.9);
  }
  50% {
    transform: translate3d(0vw, 30vh, 0) scale(1.1);
  }
  75% {
    transform: translate3d(-20vw, -10vh, 0) scale(1);
  }
}
@keyframes glass-loop-4 {
  0%,
  100% {
    transform: translate3d(-35vw, 30vh, 0) scale(0.95);
  }
  33% {
    transform: translate3d(-10vw, -20vh, 0) scale(1.1);
  }
  66% {
    transform: translate3d(20vw, 20vh, 0) scale(1);
  }
}
@keyframes glass-loop-5 {
  0%,
  100% {
    transform: translate3d(0vw, 0vh, 0) scale(1);
  }
  25% {
    transform: translate3d(-25vw, 20vh, 0) scale(1.15);
  }
  50% {
    transform: translate3d(10vw, 30vh, 0) scale(0.9);
  }
  75% {
    transform: translate3d(30vw, -15vh, 0) scale(1.1);
  }
}
.glass-blob {
  animation-timing-function: cubic-bezier(0.45, 0.05, 0.55, 0.95);
}
@media (prefers-reduced-motion: reduce) {
  .glass-blob {
    animation: none !important;
  }
}
</style>
