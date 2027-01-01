<template>
  <!-- Liquid Glass: the Spicy Lyrics renderer's moving background, behind the whole app -->
  <div class="glass-bg" aria-hidden="true">
    <div
      v-if="backdropImage"
      class="glass-bg-picture"
      :style="{ backgroundImage: `url(${backdropImage})` }"
    ></div>
    <div class="glass-bg-blobs one"></div>
    <div class="glass-bg-blobs two"></div>
    <div class="glass-bg-shade"></div>
  </div>
</template>

<script setup lang="ts">
import { backdropImage } from '@core/theme/backdrop'
</script>

<style lang="scss">
// Colours follow the accent (the same blend the Spicy renderer falls back to without a cover);
// a background picture, when set, is drawn underneath, heavily blurred like Spicy's cover art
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
.glass-bg-blobs {
  position: absolute;
  inset: -35%;
  filter: blur(70px) saturate(1.35);
  will-change: transform;
  &.one {
    background:
      radial-gradient(
        circle at 20% 22%,
        color-mix(in srgb, var(--p-primary-400) 75%, transparent),
        transparent 40%
      ),
      radial-gradient(
        circle at 78% 68%,
        color-mix(in srgb, var(--p-primary-600) 55%, #6b1b58),
        transparent 46%
      );
    animation: glass-drift 18s ease-in-out infinite alternate;
  }
  &.two {
    background:
      radial-gradient(
        circle at 70% 20%,
        color-mix(in srgb, var(--p-primary-300) 45%, #4338ca),
        transparent 36%
      ),
      radial-gradient(
        circle at 25% 80%,
        color-mix(in srgb, var(--p-primary-500) 50%, #0e7490),
        transparent 40%
      );
    opacity: 0.7;
    animation: glass-drift-back 24s ease-in-out infinite alternate;
  }
}
// Keeps text readable: lighter in the light theme, darker in the dark one
.glass-bg-shade {
  position: absolute;
  inset: 0;
  background: light-dark(rgb(255 255 255 / 0.28), rgb(0 0 0 / 0.2));
}
@keyframes glass-drift {
  from {
    transform: translate3d(-5%, -4%, 0) scale(1);
  }
  to {
    transform: translate3d(6%, 5%, 0) scale(1.12);
  }
}
@keyframes glass-drift-back {
  from {
    transform: translate3d(5%, 3%, 0) rotate(0deg) scale(1.08);
  }
  to {
    transform: translate3d(-6%, -5%, 0) rotate(12deg) scale(1);
  }
}
@media (prefers-reduced-motion: reduce) {
  .glass-bg-blobs {
    animation: none !important;
  }
}
</style>
