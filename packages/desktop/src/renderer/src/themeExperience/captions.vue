<template>
  <teleport to="body">
    <div
      v-if="caption"
      class="theme-caption"
      role="status"
    >
      {{ caption }}
    </div>
  </teleport>
</template>

<script setup lang="ts">
import { caption } from '../themeAudio/mixer'
</script>

<style scoped>
.theme-caption {
  position: fixed;
  z-index: 5000;
  inset: calc(var(--titleBarHeight, 32px) + 48px) auto auto 50%;
  transform: translateX(-50%);
  pointer-events: none;
  color: var(--editorColor);
  background: color-mix(in srgb, var(--editorBgColor) 95%, transparent);
  border: 1px solid var(--themeColor20);
  box-shadow: 0 6px 26px #0002;
  border-radius: 12px;
  padding: 10px 20px;
  max-width: min(72vw, 560px);
  width: max-content;
  text-align: center;
  line-height: 1.65;
  font-size: 15px;
  letter-spacing: 0.04em;
  user-select: none;
  overflow-wrap: anywhere;
}
@media print { .theme-caption { display: none; } }
</style>
