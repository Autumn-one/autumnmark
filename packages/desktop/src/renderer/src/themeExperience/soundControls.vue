<template>
  <div
    v-if="available && theme"
    class="sound-controls"
  >
    <button
      v-tooltip
      type="button"
      class="sound-toggle"
      :aria-label="t('experience.sound')"
      :aria-pressed="options.sound"
      @mousedown.prevent
      @click="toggle"
    >
      <Headset v-if="options.sound || preview" />
      <svg
        v-else
        viewBox="0 0 20 20"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linejoin="round"
      >
        <path d="M2 7h3l5-4v14l-5-4H2zM13 8l5 5m0-5-5 5" />
      </svg>
    </button>
    <button
      v-tooltip
      type="button"
      class="mix-toggle"
      :aria-label="t('experience.title')"
      :popovertarget="uid"
      @mousedown.prevent
    >
      <ArrowUp />
    </button>
    <div
      :id="uid"
      class="mix-popover"
      popover="auto"
      @keydown.stop
    >
      <experience-panel
        :theme="theme"
        compact
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { inject, useId } from 'vue'
import { ArrowUp, Headset } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'
import { displayedExperience, useSession } from './controller'
import { audioError } from '../themeAudio/mixer'
import ExperiencePanel from './panel.vue'

const uid = useId()
const theme = inject(displayedExperience)
if (!theme) throw new Error('Missing displayed theme')
const { t } = useI18n()
const { options, available, patch, preview, endPreview } = useSession()
function toggle() {
  if (preview.value) endPreview()
  else void patch({ sound: !options.value.sound }).catch(() => { audioError.value = true })
}
</script>

<style scoped>
.sound-controls { display: inline-flex; align-items: center; color: var(--editorColor); }
.sound-controls > button {
  border: 0;
  padding: 3px;
  background: transparent;
  color: inherit;
  border-radius: 5px;
  cursor: pointer;
  opacity: 0.74;
  display: grid;
  place-items: center;
}
.sound-controls > button:hover, .sound-controls > button[aria-pressed=true] { color: var(--themeColor); opacity: 1; background: var(--themeColor10); }
.sound-toggle svg { width: 15px; height: 15px; }
.mix-toggle svg { width: 11px; height: 11px; }
.mix-popover {
  position: fixed;
  inset: auto 12px 48px auto;
  margin: 0;
  z-index: 99;
  background: var(--editorBgColor);
  border: 1px solid var(--themeColor20);
  padding: 16px;
  color: var(--editorColor);
  width: min(342px, calc(100vw - 58px));
  max-height: calc(100vh - 132px);
  box-shadow: 0 12px 48px #0003;
  border-radius: 14px;
  white-space: normal;
  overflow: auto;
  font-size: 13px;
  text-align: start;
}
</style>
