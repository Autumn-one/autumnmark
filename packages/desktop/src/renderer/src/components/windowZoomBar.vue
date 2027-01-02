<template>
  <Transition name="zoom-bar">
    <div
      v-if="visible"
      ref="bar"
      class="window-zoom-bar"
      :class="{ 'no-footer': preferences.editorBottomBarStyle === 'hidden' }"
      :style="{ zoom: 1 / zoom, '--zoom-center': center + '%' }"
      role="group"
      :aria-label="t('preferences.general.window.zoom')"
      @mousedown.prevent
      @mouseleave="scheduleHide"
      @focusout="scheduleHide"
    >
      <button
        type="button"
        class="plain-button"
        :aria-label="t('menu.window.zoomOut')"
        :disabled="zoom <= windowZoom.minimum"
        @click="requestZoom(stepWindowZoom(zoom, -1))"
      >
        <Minus aria-hidden="true" />
      </button>
      <output
        aria-live="polite"
        aria-atomic="true"
      >{{ Math.round(zoom * 1000) / 10 }}<small>%</small></output>
      <button
        type="button"
        class="plain-button"
        :aria-label="t('menu.window.zoomIn')"
        :disabled="zoom >= windowZoom.maximum"
        @click="requestZoom(stepWindowZoom(zoom, 1))"
      >
        <Plus aria-hidden="true" />
      </button>
      <span
        class="separator"
        aria-hidden="true"
      />
      <button
        type="button"
        class="plain-button reset"
        :aria-label="t('menu.window.resetZoom')"
        :disabled="zoom === windowZoom.default"
        @click="requestZoom(windowZoom.default)"
      >
        <RefreshLeft aria-hidden="true" />
        {{ t('common.reset') }}
      </button>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { Minus, Plus, RefreshLeft } from '@element-plus/icons-vue'
import { stepWindowZoom, windowZoom } from '@shared/windowZoom'
import bus from '@/bus'
import { useLayoutStore } from '@/store/layout'
import { usePreferencesStore } from '@/store/preferences'

const { t } = useI18n()
const preferences = usePreferencesStore()
const { zoom } = storeToRefs(preferences)
const layout = useLayoutStore()
const visible = ref(false)
const bar = ref<HTMLElement>()
const center = ref(50)
let timer: ReturnType<typeof setTimeout> | undefined

function scheduleHide() {
  clearTimeout(timer)
  timer = setTimeout(() => {
    if (bar.value?.matches(':hover, :focus-within')) return
    visible.value = false
  }, 1400)
}

function requestZoom(factor: unknown) {
  if (typeof factor !== 'number' || !Number.isFinite(factor)) return
  if (!visible.value) {
    // Keep the buttons under the pointer even if zooming collapses a sidebar.
    const left = layout.effectiveLeftVisible ? layout.effectiveLeftWidth : 0
    const right = layout.effectiveRightVisible ? layout.effectiveRightWidth : 0
    center.value = 50 + (left - right) * 50 / window.innerWidth
  }
  const value = Number(factor.toFixed(3))
  if (zoom.value !== value) preferences.SET_SINGLE_PREFERENCE({ type: 'zoom', value })
  visible.value = true
  scheduleHide()
}

const offZoom = window.electron.ipcRenderer.on('mt::window-zoom', (_, factor) => requestZoom(factor))
bus.on('mt::window-zoom', requestZoom)
onUnmounted(() => {
  offZoom()
  bus.off('mt::window-zoom', requestZoom)
  clearTimeout(timer)
})
</script>

<style scoped>
.window-zoom-bar {
  position: absolute;
  z-index: 20;
  /* Reserve the bottom controls' height at the maximum window zoom. */
  bottom: 72px;
  left: clamp(156px, var(--zoom-center), 100% - 156px);
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 2px;
  width: max-content;
  padding: 6px 9px;
  border-radius: 24px;
  background: light-dark(#203630, #e3efe6);
  color: light-dark(#fbfff9, #19352b);
  color-scheme: light;
  box-shadow: 0 9px 24px -6px #0c261952, 0 3px 8px -3px #07191345, inset 0 1px 0 #ffffff20;
  user-select: none;
  -webkit-app-region: no-drag;
}
body.dark .window-zoom-bar { color-scheme: dark; }
.window-zoom-bar.no-footer { bottom: 26px; }
.window-zoom-bar output {
  display: flex;
  justify-content: center;
  align-items: baseline;
  width: 75px;
  font: 600 19px/1 system-ui, sans-serif;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.025em;
}
.window-zoom-bar small { margin-left: 1px; font-size: 0.82em; font-weight: 500; }
.window-zoom-bar button { width: 34px; height: 34px; border-radius: 18px; }
.window-zoom-bar button:disabled { opacity: 0.42; cursor: default; }
.window-zoom-bar button:enabled:hover { background: light-dark(#f6fff51f, #1b432d16); }
.window-zoom-bar button:enabled:active { background: light-dark(#e5fff934, #19352b33); }
.window-zoom-bar button:focus-visible { outline-color: currentColor; }
.window-zoom-bar svg { width: 19px; height: 19px; }
.separator { width: 1px; height: 18px; margin: 0 6px; background: currentColor; opacity: 0.2; }
.window-zoom-bar .reset {
  width: auto;
  gap: 5px;
  padding: 0 10px 0 7px;
  color: light-dark(#c2e4d2, #346248);
  font-size: 13px;
  font-weight: 500;
}
.reset svg { width: 16px; height: 16px; }
.zoom-bar-leave-active {
  pointer-events: none;
  transition: opacity 140ms, transform 180ms ease;
}
.zoom-bar-leave-to { opacity: 0; transform: translate(-50%, 5px); }
@media (prefers-reduced-motion: reduce) {
  .zoom-bar-leave-active { transition: none; }
}
@media print {
  .window-zoom-bar { display: none; }
}
</style>
