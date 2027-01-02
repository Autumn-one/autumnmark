<template>
  <svg
    v-if="glassStatus.surface !== 'solid'"
    aria-hidden="true"
    width="0"
    height="0"
    style="position: absolute"
  >
    <defs>
      <!-- Chromium composites backdrop filters over the original glyphs. Discard the translucent
           window tint below 2/3 alpha, then soften and fill the area around the remaining ink. -->
      <filter
        id="mt-glass-surface"
        color-interpolation-filters="sRGB"
      >
        <feComponentTransfer result="foreground">
          <feFuncA
            type="linear"
            slope="3"
            intercept="-2"
          />
        </feComponentTransfer>
        <feMorphology
          operator="dilate"
          radius="4"
        />
        <feGaussianBlur stdDeviation="10" />
        <feComponentTransfer result="coverage">
          <feFuncA
            type="linear"
            slope="6"
          />
        </feComponentTransfer>
        <feFlood flood-color="var(--glass-backing)" />
        <feComposite
          in2="coverage"
          operator="in"
          result="backing"
        />
        <feComposite
          in="foreground"
          in2="backing"
          operator="over"
        />
      </filter>
    </defs>
  </svg>
</template>

<script setup lang="ts">
import { glassStatus } from '@/util/glass'
</script>
